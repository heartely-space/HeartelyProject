import {
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { createOpaqueToken, hashToken } from './auth.crypto';
import { PublicUser } from './auth.types';

const GENERIC_RECOVERY_MESSAGE =
  'If an eligible account exists, instructions will be sent to its email address.';
const REGISTRATION_MESSAGE =
  'If registration can be completed, check your email for a verification link or request another.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private dummyPasswordHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ message: string }> {
    const email = this.normalizeEmail(input.email);
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });
    if (await this.prisma.user.findUnique({ where: { email } })) {
      return { message: REGISTRATION_MESSAGE };
    }

    const token = createOpaqueToken();
    const expiresAt = new Date(
      Date.now() +
        this.config.get<number>('EMAIL_VERIFICATION_TTL_HOURS', 24) *
          60 *
          60 *
          1000,
    );

    let user: User;
    try {
      user = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.user.create({
          data: {
            name: input.name.trim(),
            email,
            passwordHash,
            role: 'USER',
          },
        });
        await transaction.emailVerificationToken.create({
          data: {
            userId: created.id,
            tokenHash: hashToken(token),
            expiresAt,
          },
        });
        return created;
      });
    } catch (error) {
      if (this.isUniqueConstraintViolation(error)) {
        return { message: REGISTRATION_MESSAGE };
      }
      throw error;
    }

    try {
      await this.email.sendVerification(user.email, token);
    } catch {
      this.logger.error('Verification email delivery failed');
    }

    return { message: REGISTRATION_MESSAGE };
  }

  async verifyEmail(token: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (transaction) => {
      const record = await transaction.emailVerificationToken.findUnique({
        where: { tokenHash: hashToken(token) },
      });
      if (!record || record.usedAt || record.expiresAt <= now) {
        throw new UnauthorizedException('Verification link is invalid or expired');
      }

      const consumed = await transaction.emailVerificationToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException('Verification link is invalid or expired');
      }

      await transaction.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: now },
      });
    });
  }

  async resendVerification(emailInput: string): Promise<{ message: string }> {
    const email = this.normalizeEmail(emailInput);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt || !user.active) {
      return { message: GENERIC_RECOVERY_MESSAGE };
    }

    const token = createOpaqueToken();
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() +
        this.config.get<number>('EMAIL_VERIFICATION_TTL_HOURS', 24) *
          60 *
          60 *
          1000,
    );
    await this.prisma.$transaction(async (transaction) => {
      await transaction.emailVerificationToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });
      await transaction.emailVerificationToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
      });
    });

    try {
      await this.email.sendVerification(user.email, token);
    } catch {
      this.logger.error('Verification email delivery failed');
    }
    return { message: GENERIC_RECOVERY_MESSAGE };
  }

  async login(input: {
    email: string;
    password: string;
  }): Promise<{ user: PublicUser; sessionToken: string; csrfToken: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email: this.normalizeEmail(input.email) },
    });
    const hash = user?.passwordHash ?? (await this.getDummyPasswordHash());
    const passwordMatches = await argon2.verify(hash, input.password);
    if (!user || !user.active || !user.emailVerifiedAt || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const sessionToken = createOpaqueToken();
    const csrfToken = createOpaqueToken();
    const expiresAt = new Date(
      Date.now() + this.config.get<number>('SESSION_TTL_MS', 604_800_000),
    );
    await this.prisma.userSession.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(sessionToken),
        csrfToken,
        expiresAt,
      },
    });

    return {
      user: this.toPublicUser(user),
      sessionToken,
      csrfToken,
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getCsrfToken(sessionId: string): Promise<{ csrfToken: string }> {
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { csrfToken: true },
    });
    if (!session) {
      throw new UnauthorizedException('Authentication required');
    }
    return session;
  }

  async requestPasswordReset(emailInput: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email: this.normalizeEmail(emailInput) },
    });
    if (!user || !user.active || !user.emailVerifiedAt) {
      return { message: GENERIC_RECOVERY_MESSAGE };
    }

    const token = createOpaqueToken();
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() +
        this.config.get<number>('PASSWORD_RESET_TTL_MINUTES', 30) * 60 * 1000,
    );
    await this.prisma.$transaction(async (transaction) => {
      await transaction.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });
      await transaction.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
      });
    });

    try {
      await this.email.sendPasswordReset(user.email, token);
    } catch {
      this.logger.error('Password-reset email delivery failed');
    }
    return { message: GENERIC_RECOVERY_MESSAGE };
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    const now = new Date();

    await this.prisma.$transaction(async (transaction) => {
      const record = await transaction.passwordResetToken.findUnique({
        where: { tokenHash: hashToken(token) },
      });
      if (!record || record.usedAt || record.expiresAt <= now) {
        throw new UnauthorizedException('Reset link is invalid or expired');
      }

      const consumed = await transaction.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) {
        throw new UnauthorizedException('Reset link is invalid or expired');
      }

      await transaction.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });
      await transaction.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private getDummyPasswordHash(): Promise<string> {
    this.dummyPasswordHash ??= argon2.hash(createOpaqueToken(), {
      type: argon2.argon2id,
    });
    return this.dummyPasswordHash;
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }

  private isUniqueConstraintViolation(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuthenticatedRequest,
  PublicUser,
  SESSION_COOKIE,
} from './auth.types';
import { hashToken } from './auth.crypto';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    const token = request.cookies[SESSION_COOKIE];
    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const session = await this.prisma.userSession.findFirst({
      where: {
        tokenHash: hashToken(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { active: true, emailVerifiedAt: { not: null } },
      },
      include: { user: true },
    });
    if (!session) {
      throw new UnauthorizedException('Authentication required');
    }

    const { user } = session;
    const publicUser: PublicUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
    request.auth = {
      user: publicUser,
      session: { id: session.id, csrfToken: session.csrfToken },
    };

    return true;
  }
}

import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { hashToken } from './auth.crypto';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let module: TestingModule;
  let prisma: {
    user: { findUnique: jest.Mock };
    userSession: {
      create: jest.Mock;
      updateMany: jest.Mock;
      findFirst: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let transaction: {
    user: { create: jest.Mock; update: jest.Mock };
    emailVerificationToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      updateMany: jest.Mock;
    };
    passwordResetToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      updateMany: jest.Mock;
    };
    userSession: { updateMany: jest.Mock };
  };
  let email: {
    sendVerification: jest.Mock<Promise<void>, [string, string]>;
    sendPasswordReset: jest.Mock<Promise<void>, [string, string]>;
  };

  const userRecord = {
    id: 'user-1',
    name: 'Heart User',
    email: 'heart@example.com',
    passwordHash: '',
    role: 'USER',
    active: true,
    emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    transaction = {
      user: { create: jest.fn(), update: jest.fn() },
      emailVerificationToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      passwordResetToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      userSession: { updateMany: jest.fn() },
    };
    prisma = {
      user: { findUnique: jest.fn() },
      userSession: {
        create: jest.fn(),
        updateMany: jest.fn(),
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    email = {
      sendVerification: jest.fn<Promise<void>, [string, string]>(),
      sendPasswordReset: jest.fn<Promise<void>, [string, string]>(),
    };
    email.sendVerification.mockResolvedValue();
    email.sendPasswordReset.mockResolvedValue();

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: email },
        {
          provide: ConfigService,
          useValue: { get: (_key: string, fallback: unknown) => fallback },
        },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('registers a user with an Argon2id hash and a hashed verification token', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    transaction.user.create.mockResolvedValue(userRecord);
    transaction.emailVerificationToken.create.mockResolvedValue({});

    await service.register({
      name: ' Heart User ',
      email: 'HEART@example.com',
      password: 'correct horse battery staple',
    });

    const userData = transaction.user.create.mock.calls[0][0].data;
    expect(userData.name).toBe('Heart User');
    expect(userData.email).toBe('heart@example.com');
    expect(userData.passwordHash).toMatch(/^\$argon2id\$/);
    expect(userData.passwordHash).not.toBe('correct horse battery staple');

    const emailToken = email.sendVerification.mock.calls[0][1];
    const verificationData =
      transaction.emailVerificationToken.create.mock.calls[0][0].data;
    expect(verificationData.tokenHash).toBe(hashToken(emailToken));
    expect(verificationData.tokenHash).not.toBe(emailToken);
  });

  it('does not create duplicate accounts and returns the same registration response', async () => {
    prisma.user.findUnique.mockResolvedValue(userRecord);

    const result = await service.register({
      name: 'Another Name',
      email: 'HEART@example.com',
      password: 'correct horse battery staple',
    });

    expect(result.message).toBe(
      'If registration can be completed, check your email for a verification link or request another.',
    );
    expect(transaction.user.create).not.toHaveBeenCalled();
    expect(email.sendVerification).not.toHaveBeenCalled();
  });

  it('keeps registration responses generic when email delivery fails', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    transaction.user.create.mockResolvedValue(userRecord);
    transaction.emailVerificationToken.create.mockResolvedValue({});
    email.sendVerification.mockRejectedValue(new Error('SMTP unavailable'));

    await expect(
      service.register({
        name: userRecord.name,
        email: userRecord.email,
        password: 'correct horse battery staple',
      }),
    ).resolves.toEqual({
      message:
        'If registration can be completed, check your email for a verification link or request another.',
    });
  });

  it('verifies a valid single-use email token transactionally', async () => {
    const token = 'verification-token';
    const tokenRecord = {
      id: 'token-1',
      userId: userRecord.id,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    };
    transaction.emailVerificationToken.findUnique.mockResolvedValue(tokenRecord);
    transaction.emailVerificationToken.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.verifyEmail(token)).resolves.toBeUndefined();
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: userRecord.id },
      data: { emailVerifiedAt: expect.any(Date) },
    });
  });

  it.each([
    ['unknown', null],
    [
      'expired',
      {
        id: 'token-1',
        userId: userRecord.id,
        usedAt: null,
        expiresAt: new Date(Date.now() - 1_000),
      },
    ],
    [
      'reused',
      {
        id: 'token-1',
        userId: userRecord.id,
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      },
    ],
  ])('rejects %s verification tokens', async (_label, tokenRecord) => {
    transaction.emailVerificationToken.findUnique.mockResolvedValue(tokenRecord);

    await expect(service.verifyEmail('bad-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(transaction.user.update).not.toHaveBeenCalled();
  });

  it('creates a server-side session only after valid verified login', async () => {
    const passwordHash = await argon2.hash('correct horse battery staple', {
      type: argon2.argon2id,
    });
    prisma.user.findUnique.mockResolvedValue({
      ...userRecord,
      passwordHash,
    });
    prisma.userSession.create.mockResolvedValue({});

    const result = await service.login({
      email: 'HEART@example.com',
      password: 'correct horse battery staple',
    });

    const sessionData = prisma.userSession.create.mock.calls[0][0].data;
    expect(sessionData.tokenHash).toBe(hashToken(result.sessionToken));
    expect(sessionData.csrfToken).toBe(result.csrfToken);
    expect(sessionData.tokenHash).not.toBe(result.sessionToken);
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects invalid credentials and unverified accounts', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'incorrect' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const passwordHash = await argon2.hash('correct horse battery staple', {
      type: argon2.argon2id,
    });
    prisma.user.findUnique.mockResolvedValue({
      ...userRecord,
      passwordHash,
      emailVerifiedAt: null,
    });
    await expect(
      service.login({
        email: userRecord.email,
        password: 'correct horse battery staple',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('revokes a session on logout', async () => {
    await service.logout('session-1');

    expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'session-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('returns a generic recovery response for unknown accounts', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const result = await service.requestPasswordReset('unknown@example.com');

    expect(result.message).toBe(
      'If an eligible account exists, instructions will be sent to its email address.',
    );
    expect(email.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('stores password reset tokens hashed and sends the raw token only by email', async () => {
    prisma.user.findUnique.mockResolvedValue(userRecord);
    transaction.passwordResetToken.create.mockResolvedValue({});

    await service.requestPasswordReset(userRecord.email);

    const rawToken = email.sendPasswordReset.mock.calls[0][1];
    const resetData =
      transaction.passwordResetToken.create.mock.calls[0][0].data;
    expect(resetData.tokenHash).toBe(hashToken(rawToken));
    expect(resetData.tokenHash).not.toBe(rawToken);
  });

  it('consumes a password reset token, updates the hash, and revokes sessions atomically', async () => {
    const rawToken = 'reset-token';
    transaction.passwordResetToken.findUnique.mockResolvedValue({
      id: 'reset-1',
      userId: userRecord.id,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    transaction.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    transaction.user.update.mockResolvedValue({});
    transaction.userSession.updateMany.mockResolvedValue({ count: 1 });

    await service.resetPassword(rawToken, 'new secure password');

    const updatedHash =
      transaction.user.update.mock.calls[0][0].data.passwordHash;
    expect(updatedHash).toMatch(/^\$argon2id\$/);
    await expect(argon2.verify(updatedHash, 'new secure password')).resolves.toBe(
      true,
    );
    expect(transaction.userSession.updateMany).toHaveBeenCalledWith({
      where: { userId: userRecord.id, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it.each([
    ['unknown', null],
    [
      'expired',
      {
        id: 'reset-1',
        userId: userRecord.id,
        usedAt: null,
        expiresAt: new Date(Date.now() - 1_000),
      },
    ],
    [
      'reused',
      {
        id: 'reset-1',
        userId: userRecord.id,
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      },
    ],
  ])('rejects %s password reset tokens', async (_label, tokenRecord) => {
    transaction.passwordResetToken.findUnique.mockResolvedValue(tokenRecord);

    await expect(
      service.resetPassword('bad-token', 'new secure password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(transaction.user.update).not.toHaveBeenCalled();
  });
});

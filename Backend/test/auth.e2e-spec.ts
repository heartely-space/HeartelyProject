import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request, { Agent } from 'supertest';
import { randomUUID } from 'node:crypto';
import { EmailService } from '../src/modules/email/email.service';
import { PrismaService } from '../src/modules/prisma/prisma.service';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeIfDatabase = testDatabaseUrl ? describe : describe.skip;

describeIfDatabase('Authentication API (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let testingModule: TestingModule;
  let agent: Agent;
  let verificationToken = '';
  let resetToken = '';
  const emailAddress = `auth-it+${randomUUID()}@example.test`;
  const originalPassword = 'correct horse battery staple';
  const newPassword = 'a different secure password';
  const emailMock = {
    sendVerification: jest.fn(
      async (_email: string, token: string): Promise<void> => {
        verificationToken = token;
      },
    ),
    sendPasswordReset: jest.fn(
      async (_email: string, token: string): Promise<void> => {
        resetToken = token;
      },
    ),
  };

  beforeAll(async () => {
    if (!testDatabaseUrl) {
      throw new Error('TEST_DATABASE_URL is required for auth integration tests');
    }
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.NODE_ENV = 'test';
    const { AppModule } = await import('../src/app.module');
    const { HttpExceptionFilter } = await import(
      '../src/common/filters/http-exception.filter'
    );

    testingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailService)
      .useValue(emailMock)
      .compile();

    app = testingModule.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    prisma = app.get(PrismaService);
    agent = request.agent(app.getHttpServer());
  }, 30_000);

  afterAll(async () => {
    await app?.close();
  });

  it('registers, verifies, logs in, authenticates, and revokes a browser session', async () => {
    const registration = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Integration User',
        email: emailAddress,
        password: originalPassword,
      })
      .expect(202);
    expect(registration.body.message).toBe(
      'If registration can be completed, check your email for a verification link or request another.',
    );

    const createdUser = await prisma.user.findUnique({
      where: { email: emailAddress },
    });
    expect(createdUser?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(createdUser?.emailVerifiedAt).toBeNull();
    const storedVerification = await prisma.emailVerificationToken.findFirst({
      where: { userId: createdUser!.id },
    });
    expect(storedVerification?.tokenHash).not.toBe(verificationToken);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: emailAddress, password: originalPassword })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/verification/verify')
      .set('Origin', 'http://localhost:5173')
      .send({ token: verificationToken })
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/auth/verification/verify')
      .set('Origin', 'http://localhost:5173')
      .send({ token: verificationToken })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({
        name: 'Other',
        email: emailAddress.toUpperCase(),
        password: originalPassword,
      })
      .expect(202, registration.body);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'invalid', password: 'short' })
      .expect(400);

    await agent
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: emailAddress, password: 'incorrect password' })
      .expect(401);

    const login = await agent
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: emailAddress, password: originalPassword })
      .expect(200);
    expect(login.body.user.email).toBe(emailAddress);
    expect(login.body.user).not.toHaveProperty('passwordHash');
    expect(login.body.csrfToken).toEqual(expect.any(String));
    expect(login.headers['set-cookie'][0]).toContain('HttpOnly');

    const sessionCookie = login.headers['set-cookie'][0].split(';')[0];
    const storedSession = await prisma.userSession.findFirst({
      where: { userId: createdUser!.id },
    });
    expect(storedSession?.tokenHash).not.toContain(
      sessionCookie.split('=')[1],
    );

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .expect(401);
    await agent.get('/api/v1/auth/me').expect(200, {
      id: createdUser!.id,
      name: 'Integration User',
      email: emailAddress,
      createdAt: createdUser!.createdAt.toISOString(),
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', sessionCookie)
      .expect(403);

    await agent
      .post('/api/v1/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', login.body.csrfToken)
      .expect(204);
    await agent.get('/api/v1/auth/me').expect(401);

    const revokedSession = await prisma.userSession.findFirst({
      where: { userId: createdUser!.id },
    });
    expect(revokedSession?.revokedAt).toBeInstanceOf(Date);
  }, 30_000);

  it('sends generic recovery responses and resets passwords with one-time tokens', async () => {
    await agent
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: emailAddress, password: originalPassword })
      .expect(200);

    const unknown = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'not-registered@example.test' })
      .expect(202);
    const known = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .set('Origin', 'http://localhost:5173')
      .send({ email: emailAddress })
      .expect(202);
    expect(known.body).toEqual(unknown.body);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: emailAddress },
    });
    const storedToken = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id },
    });
    expect(storedToken?.tokenHash).not.toBe(resetToken);

    const reset = await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .set('Origin', 'http://localhost:5173')
      .send({ token: resetToken, password: newPassword })
      .expect(204);
    expect(reset.headers['set-cookie'][0]).toContain(
      'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    );

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .set('Origin', 'http://localhost:5173')
      .send({ token: resetToken, password: 'another secure password' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: emailAddress, password: newPassword })
      .expect(200);
    await agent.get('/api/v1/auth/me').expect(401);

    const duplicateEmail = await prisma.user
      .create({
        data: {
          name: 'Duplicate',
          email: emailAddress,
          passwordHash: 'not-used-in-auth-test',
          role: 'USER',
        },
      })
      .then(
        () => null,
        error => error,
      );
    expect(duplicateEmail).toMatchObject({ code: 'P2002' });
  }, 30_000);
});

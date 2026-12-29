import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CheckInsModule } from './modules/check-ins/check-ins.module';
import { CommunityModule } from './modules/community/community.module';
import { CouplesModule } from './modules/couples/couples.module';
import { EmailModule } from './modules/email/email.module';
import { HealthModule } from './modules/health/health.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PersonalModule } from './modules/personal/personal.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { ReflectionsModule } from './modules/reflections/reflections.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),
        APP_PORT: Joi.number().port().default(8080),
        DATABASE_URL: Joi.string()
          .uri({ scheme: ['postgres', 'postgresql'] })
          .required(),
        FRONTEND_ORIGIN: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().uri().required(),
          otherwise: Joi.string().uri().default('http://localhost:5173'),
        }),
        FRONTEND_URL: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().uri().required(),
          otherwise: Joi.string().uri().default('http://localhost:5173'),
        }),
        SESSION_TTL_MS: Joi.number().integer().min(60000).default(604800000),
        EMAIL_VERIFICATION_TTL_HOURS: Joi.number().integer().min(1).default(24),
        PASSWORD_RESET_TTL_MINUTES: Joi.number().integer().min(1).default(30),
        SMTP_PORT: Joi.number().port().default(1025),
        SMTP_SECURE: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.boolean().required(),
          otherwise: Joi.boolean().default(false),
        }),
        SMTP_USER: Joi.string().allow(''),
        SMTP_PASSWORD: Joi.string().allow(''),
        SMTP_HOST: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().required(),
          otherwise: Joi.string().default('localhost'),
        }),
        EMAIL_FROM: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().email().required(),
          otherwise: Joi.string().email().default('noreply@heartely.local'),
        }),
      }).and('SMTP_USER', 'SMTP_PASSWORD'),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    PrismaModule,
    HealthModule,
    EmailModule,
    AuthModule,
    UsersModule,
    PersonalModule,
    CouplesModule,
    InvitationsModule,
    MessagingModule,
    CheckInsModule,
    ReflectionsModule,
    CommunityModule,
    PrivacyModule,
    NotificationsModule,
    AuditModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

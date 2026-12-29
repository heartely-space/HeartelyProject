import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CsrfGuard } from './csrf.guard';
import { OriginGuard } from './origin.guard';
import { SessionAuthGuard } from './session-auth.guard';

@Module({
  imports: [EmailModule],
  controllers: [AuthController],
  providers: [AuthService, OriginGuard, SessionAuthGuard, CsrfGuard],
})
export class AuthModule {}

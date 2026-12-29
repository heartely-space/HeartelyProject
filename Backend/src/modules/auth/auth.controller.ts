import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { CsrfGuard } from './csrf.guard';
import {
  EmailDto,
  LoginDto,
  PasswordResetDto,
  RegisterDto,
  TokenDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import {
  AuthenticatedRequest,
  PublicUser,
  SESSION_COOKIE,
} from './auth.types';
import { OriginGuard } from './origin.guard';
import { SessionAuthGuard } from './session-auth.guard';

@Controller('auth')
@UseGuards(OriginGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() input: RegisterDto): Promise<{ message: string }> {
    return this.auth.register(input);
  }

  @Post('verification/verify')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async verifyEmail(@Body() input: TokenDto): Promise<void> {
    await this.auth.verifyEmail(input.token);
  }

  @Post('verification/resend')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  resendVerification(@Body() input: EmailDto): Promise<{ message: string }> {
    return this.auth.resendVerification(input.email);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() input: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: PublicUser; csrfToken: string }> {
    const session = await this.auth.login(input);
    response.cookie(
      SESSION_COOKIE,
      session.sessionToken,
      this.sessionCookieOptions(),
    );
    return { user: session.user, csrfToken: session.csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionAuthGuard, CsrfGuard)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(request.auth!.session.id);
    response.clearCookie(
      SESSION_COOKIE,
      this.sessionCookieOptions({ clear: true }),
    );
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@Req() request: AuthenticatedRequest): PublicUser {
    return request.auth!.user;
  }

  @Get('csrf')
  @UseGuards(SessionAuthGuard)
  csrf(
    @Req() request: AuthenticatedRequest,
  ): Promise<{ csrfToken: string }> {
    return this.auth.getCsrfToken(request.auth!.session.id);
  }

  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  forgotPassword(@Body() input: EmailDto): Promise<{ message: string }> {
    return this.auth.requestPasswordReset(input.email);
  }

  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async resetPassword(
    @Body() input: PasswordResetDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.resetPassword(input.token, input.password);
    response.clearCookie(
      SESSION_COOKIE,
      this.sessionCookieOptions({ clear: true }),
    );
  }

  private sessionCookieOptions(options: { clear?: boolean } = {}): {
    httpOnly: true;
    secure: boolean;
    sameSite: 'lax';
    path: string;
    maxAge?: number;
  } {
    const ttl = this.config.get<number>('SESSION_TTL_MS', 604_800_000);
    return {
      httpOnly: true,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      sameSite: 'lax',
      path: '/api/v1',
      ...(options.clear ? {} : { maxAge: ttl }),
    };
  }
}

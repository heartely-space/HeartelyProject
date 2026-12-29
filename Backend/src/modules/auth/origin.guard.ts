import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticatedRequest } from './auth.types';

@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowedOrigin: string;

  constructor(config: ConfigService) {
    this.allowedOrigin = new URL(
      config.getOrThrow<string>('FRONTEND_ORIGIN'),
    ).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      return true;
    }

    const originHeader = request.headers.origin;
    const refererHeader = request.headers.referer;
    const suppliedOrigin =
      typeof originHeader === 'string'
        ? originHeader
        : typeof refererHeader === 'string'
          ? this.originFromReferer(refererHeader)
          : undefined;

    if (suppliedOrigin !== this.allowedOrigin) {
      throw new ForbiddenException('Request origin is not allowed');
    }

    return true;
  }

  private originFromReferer(referer: string): string | undefined {
    try {
      return new URL(referer).origin;
    } catch {
      return undefined;
    }
  }
}

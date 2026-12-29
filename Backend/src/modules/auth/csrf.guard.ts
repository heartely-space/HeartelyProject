import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { AuthenticatedRequest } from './auth.types';

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    const token = request.headers['x-csrf-token'];
    const expected = request.auth?.session.csrfToken;

    if (
      typeof token !== 'string' ||
      !expected ||
      Buffer.byteLength(token) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(token), Buffer.from(expected))
    ) {
      throw new ForbiddenException('CSRF validation failed');
    }

    return true;
  }
}

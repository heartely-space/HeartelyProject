import { UserSession, User } from '@prisma/client';

export const SESSION_COOKIE = 'heartely_session';

export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'createdAt'>;

export interface AuthenticatedRequest {
  cookies: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
  method: string;
  auth?: {
    user: PublicUser;
    session: Pick<UserSession, 'id' | 'csrfToken'>;
  };
}

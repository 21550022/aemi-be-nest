import type { UserStatus } from '../../../../users/domain/enums/user-status.enum.js';
import type { AuthenticateResult } from './authenticate.interface.js';

export const SESSION_USE_CASE = Symbol('SESSION_USE_CASE');

export interface CurrentUserProfile {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  status: UserStatus;
  hasPassword: boolean;
}

export interface SessionUseCase {
  refresh(refreshToken: string): Promise<AuthenticateResult>;
  logout(refreshToken: string): Promise<void>;
  getCurrentUser(userId: string): Promise<CurrentUserProfile>;
}

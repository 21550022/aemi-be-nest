import type { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';
import type { AuthCredentials } from '../outbound/auth-strategy.interface.js';
import type { AuthTokenPair } from '../outbound/token-provider.interface.js';

export const AUTHENTICATE_USE_CASE = Symbol('AUTHENTICATE_USE_CASE');

export interface AuthenticatedUserSummary {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface AuthenticateResult extends AuthTokenPair {
  user: AuthenticatedUserSummary;
}

export interface AuthenticateUseCase {
  authenticate(provider: AuthProvider, credentials: AuthCredentials): Promise<AuthenticateResult>;
}

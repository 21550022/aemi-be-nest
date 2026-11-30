import type { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';

export const AUTH_STRATEGIES = Symbol('AUTH_STRATEGIES');

export interface GoogleAuthCredentials {
  idToken: string;
}

export interface PasswordAuthCredentials {
  email: string;
  password: string;
}

export type AuthCredentials =
  GoogleAuthCredentials | PasswordAuthCredentials | Record<string, unknown>;

export interface VerifiedIdentity {
  provider: AuthProvider;
  providerSubject: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl?: string | null;
}

export interface AuthStrategy {
  readonly provider: AuthProvider;
  authenticate(credentials: AuthCredentials): Promise<VerifiedIdentity>;
}

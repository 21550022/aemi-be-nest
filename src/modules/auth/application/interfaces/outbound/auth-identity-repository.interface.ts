import type { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';
import type { AuthIdentity } from '../../../domain/models/auth-identity.model.js';

export const AUTH_IDENTITY_REPOSITORY = Symbol('AUTH_IDENTITY_REPOSITORY');

export interface AuthIdentityRepository {
  findByProviderAndSubject(
    provider: AuthProvider,
    providerSubject: string,
  ): Promise<AuthIdentity | null>;
  findByUserIdAndProvider(userId: string, provider: AuthProvider): Promise<AuthIdentity | null>;
  findByUserId(userId: string): Promise<AuthIdentity[]>;
  save(identity: AuthIdentity): Promise<AuthIdentity>;
}

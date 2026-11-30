import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import { UnsupportedAuthProviderException } from '../../domain/exceptions/auth.exception.js';
import type {
  AuthCredentials,
  AuthStrategy,
  VerifiedIdentity,
} from '../interfaces/outbound/auth-strategy.interface.js';
import { AuthStrategyRegistry } from './auth-strategy.registry.js';

function createStubStrategy(provider: AuthProvider): AuthStrategy {
  return {
    provider,
    async authenticate(_credentials: AuthCredentials): Promise<VerifiedIdentity> {
      return {
        provider,
        providerSubject: 'stub-subject',
        email: 'stub@aemi.vn',
        emailVerified: true,
        displayName: 'Stub User',
      };
    },
  };
}

describe('AuthStrategyRegistry', () => {
  it('resolves a registered strategy by provider', () => {
    const googleStrategy = createStubStrategy(AuthProvider.GOOGLE);
    const passwordStrategy = createStubStrategy(AuthProvider.PASSWORD);
    const registry = new AuthStrategyRegistry([googleStrategy, passwordStrategy]);

    expect(registry.has(AuthProvider.GOOGLE)).toBe(true);
    expect(registry.has(AuthProvider.PASSWORD)).toBe(true);
    expect(registry.get(AuthProvider.GOOGLE)).toBe(googleStrategy);
    expect(registry.get(AuthProvider.PASSWORD)).toBe(passwordStrategy);
  });

  it('throws UnsupportedAuthProviderException when provider is not registered', () => {
    const registry = new AuthStrategyRegistry([createStubStrategy(AuthProvider.GOOGLE)]);

    expect(registry.has(AuthProvider.PASSWORD)).toBe(false);
    expect(() => registry.get(AuthProvider.PASSWORD)).toThrow(UnsupportedAuthProviderException);
  });

  it('throws an error when duplicate strategies are registered for the same provider', () => {
    const first = createStubStrategy(AuthProvider.GOOGLE);
    const duplicate = createStubStrategy(AuthProvider.GOOGLE);

    expect(() => new AuthStrategyRegistry([first, duplicate])).toThrow();
  });
});

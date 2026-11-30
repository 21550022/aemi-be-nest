import { Inject, Injectable } from '@nestjs/common';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import { UnsupportedAuthProviderException } from '../../domain/exceptions/auth.exception.js';
import {
  AUTH_STRATEGIES,
  type AuthStrategy,
} from '../interfaces/outbound/auth-strategy.interface.js';

@Injectable()
export class AuthStrategyRegistry {
  private readonly strategies = new Map<AuthProvider, AuthStrategy>();

  constructor(
    @Inject(AUTH_STRATEGIES)
    strategies: AuthStrategy[],
  ) {
    for (const strategy of strategies) {
      if (this.strategies.has(strategy.provider)) {
        throw new Error(`Duplicate auth strategy registered for provider ${strategy.provider}`);
      }
      this.strategies.set(strategy.provider, strategy);
    }
  }

  has(provider: AuthProvider): boolean {
    return this.strategies.has(provider);
  }

  get(provider: AuthProvider): AuthStrategy {
    const strategy = this.strategies.get(provider);
    if (!strategy) {
      throw new UnsupportedAuthProviderException(provider);
    }
    return strategy;
  }
}

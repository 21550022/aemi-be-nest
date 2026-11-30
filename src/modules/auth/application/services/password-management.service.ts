import { Inject, Injectable } from '@nestjs/common';
import {
  USER_ACCOUNTS_USE_CASE,
  type UserAccountsUseCase,
} from '../../../users/application/interfaces/inbound/user-accounts.interface.js';
import { AuthProvider } from '../../domain/enums/auth-provider.enum.js';
import {
  CurrentPasswordRequiredException,
  InvalidCredentialsException,
} from '../../domain/exceptions/auth.exception.js';
import { AuthIdentity } from '../../domain/models/auth-identity.model.js';
import type {
  PasswordManagementUseCase,
  SetOrChangePasswordInput,
} from '../interfaces/inbound/password-management.interface.js';
import {
  AUTH_IDENTITY_REPOSITORY,
  type AuthIdentityRepository,
} from '../interfaces/outbound/auth-identity-repository.interface.js';
import {
  AUTH_SESSION_REPOSITORY,
  type AuthSessionRepository,
} from '../interfaces/outbound/auth-session-repository.interface.js';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../interfaces/outbound/password-hasher.interface.js';

@Injectable()
export class PasswordManagementService implements PasswordManagementUseCase {
  constructor(
    @Inject(AUTH_IDENTITY_REPOSITORY)
    private readonly authIdentityRepository: AuthIdentityRepository,
    @Inject(AUTH_SESSION_REPOSITORY)
    private readonly authSessionRepository: AuthSessionRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasherPort,
    @Inject(USER_ACCOUNTS_USE_CASE)
    private readonly userAccountsUseCase: UserAccountsUseCase,
  ) {}

  async setOrChangePassword(userId: string, input: SetOrChangePasswordInput): Promise<void> {
    const user = await this.userAccountsUseCase.findById(userId);
    if (!user) {
      throw new InvalidCredentialsException();
    }

    user.ensureActive();

    const existingIdentity = await this.authIdentityRepository.findByUserIdAndProvider(
      user.id,
      AuthProvider.PASSWORD,
    );

    if (!existingIdentity) {
      const secretHash = await this.passwordHasher.hash(input.newPassword);
      const identity = AuthIdentity.create({
        userId: user.id,
        provider: AuthProvider.PASSWORD,
        providerSubject: user.email,
        secretHash,
      });
      await this.authIdentityRepository.save(identity);
      return;
    }

    if (!input.currentPassword) {
      throw new CurrentPasswordRequiredException();
    }

    const isCurrentPasswordValid = await this.passwordHasher.verify(
      input.currentPassword,
      existingIdentity.secretHash ?? '',
    );
    if (!isCurrentPasswordValid) {
      throw new InvalidCredentialsException('Current password is incorrect');
    }

    const newSecretHash = await this.passwordHasher.hash(input.newPassword);
    await this.authIdentityRepository.save(existingIdentity.updateSecretHash(newSecretHash));
    await this.authSessionRepository.revokeAllActiveByUserId(user.id, input.currentSessionId);
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { User } from '../../domain/models/user.model.js';
import type {
  CreateUserFromVerifiedIdentityInput,
  UserAccountsUseCase,
} from '../interfaces/inbound/user-accounts.interface.js';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../interfaces/outbound/user-repository.interface.js';

@Injectable()
export class UserAccountsService implements UserAccountsUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,
  ) {}

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findById(id);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findByEmail(User.normalizeEmail(email));
  }

  async createFromVerifiedIdentity(input: CreateUserFromVerifiedIdentityInput): Promise<User> {
    const user = User.create({
      email: input.email,
      emailVerified: input.emailVerified,
      displayName: input.displayName,
      avatarUrl: input.avatarUrl ?? null,
    });
    return this.userRepository.save(user);
  }
}

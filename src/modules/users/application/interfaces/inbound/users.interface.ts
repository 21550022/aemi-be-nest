import type { User } from '../../../domain/models/user.model.js';

export const USERS_USE_CASE = Symbol('USERS_USE_CASE');

export interface CreateUserFromVerifiedIdentityInput {
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl?: string | null;
}

export interface UsersUseCase {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  createFromVerifiedIdentity(input: CreateUserFromVerifiedIdentityInput): Promise<User>;
}

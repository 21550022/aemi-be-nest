import { randomUUID } from 'node:crypto';
import { UserStatus } from '../enums/user-status.enum.js';
import { UserSuspendedException } from '../exceptions/user-suspended.exception.js';

export interface UserProps {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserProps {
  id?: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl?: string | null;
  status?: UserStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export class User {
  readonly id: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly status: UserStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: UserProps) {
    this.id = props.id;
    this.email = props.email;
    this.emailVerified = props.emailVerified;
    this.displayName = props.displayName;
    this.avatarUrl = props.avatarUrl;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  static create(props: CreateUserProps): User {
    const now = new Date();
    return new User({
      id: props.id ?? randomUUID(),
      email: User.normalizeEmail(props.email),
      emailVerified: props.emailVerified,
      displayName: props.displayName.trim(),
      avatarUrl: props.avatarUrl ?? null,
      status: props.status ?? UserStatus.ACTIVE,
      createdAt: props.createdAt ?? now,
      updatedAt: props.updatedAt ?? now,
    });
  }

  static reconstitute(props: UserProps): User {
    return new User({
      ...props,
      email: User.normalizeEmail(props.email),
    });
  }

  isActive(): boolean {
    return this.status === UserStatus.ACTIVE;
  }

  ensureActive(): void {
    if (!this.isActive()) {
      throw new UserSuspendedException(this.id);
    }
  }
}

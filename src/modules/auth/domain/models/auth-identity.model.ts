import { randomUUID } from 'node:crypto';
import { AuthProvider } from '../enums/auth-provider.enum.js';
import { InvalidAuthIdentityException } from '../exceptions/auth.exception.js';

export interface AuthIdentityProps {
  id: string;
  userId: string;
  provider: AuthProvider;
  providerSubject: string;
  secretHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAuthIdentityProps {
  id?: string;
  userId: string;
  provider: AuthProvider;
  providerSubject: string;
  secretHash?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class AuthIdentity {
  readonly id: string;
  readonly userId: string;
  readonly provider: AuthProvider;
  readonly providerSubject: string;
  readonly secretHash: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  private constructor(props: AuthIdentityProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.provider = props.provider;
    this.providerSubject = props.providerSubject;
    this.secretHash = props.secretHash;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(props: CreateAuthIdentityProps): AuthIdentity {
    const now = new Date();
    return AuthIdentity.reconstitute({
      id: props.id ?? randomUUID(),
      userId: props.userId,
      provider: props.provider,
      providerSubject: props.providerSubject,
      secretHash: props.secretHash ?? null,
      createdAt: props.createdAt ?? now,
      updatedAt: props.updatedAt ?? now,
    });
  }

  static reconstitute(props: AuthIdentityProps): AuthIdentity {
    const providerSubject = props.providerSubject.trim();
    if (!providerSubject) {
      throw new InvalidAuthIdentityException(
        `Provider ${props.provider} requires a non-empty providerSubject`,
      );
    }

    if (props.provider === AuthProvider.PASSWORD) {
      if (!props.secretHash || !props.secretHash.trim()) {
        throw new InvalidAuthIdentityException('PASSWORD identity requires a non-empty secretHash');
      }
    }

    return new AuthIdentity({
      ...props,
      providerSubject:
        props.provider === AuthProvider.PASSWORD ? providerSubject.toLowerCase() : providerSubject,
      secretHash: props.provider === AuthProvider.GOOGLE ? null : props.secretHash,
    });
  }

  updateSecretHash(secretHash: string, updatedAt: Date = new Date()): AuthIdentity {
    if (this.provider !== AuthProvider.PASSWORD) {
      throw new InvalidAuthIdentityException('Cannot set secretHash on non-PASSWORD identity');
    }

    return AuthIdentity.reconstitute({
      id: this.id,
      userId: this.userId,
      provider: this.provider,
      providerSubject: this.providerSubject,
      secretHash,
      createdAt: this.createdAt,
      updatedAt,
    });
  }
}

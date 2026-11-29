import { randomUUID } from 'node:crypto';

export interface AuthSessionProps {
  id: string;
  userId: string;
  familyId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface CreateAuthSessionProps {
  id?: string;
  userId: string;
  familyId?: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  createdAt?: Date;
}

export class AuthSession {
  readonly id: string;
  readonly userId: string;
  readonly familyId: string;
  readonly refreshTokenHash: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly createdAt: Date;

  private constructor(props: AuthSessionProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.familyId = props.familyId;
    this.refreshTokenHash = props.refreshTokenHash;
    this.expiresAt = props.expiresAt;
    this.revokedAt = props.revokedAt;
    this.createdAt = props.createdAt;
  }

  static create(props: CreateAuthSessionProps): AuthSession {
    return new AuthSession({
      id: props.id ?? randomUUID(),
      userId: props.userId,
      familyId: props.familyId ?? randomUUID(),
      refreshTokenHash: props.refreshTokenHash,
      expiresAt: props.expiresAt,
      revokedAt: props.revokedAt ?? null,
      createdAt: props.createdAt ?? new Date(),
    });
  }

  static reconstitute(props: AuthSessionProps): AuthSession {
    return new AuthSession(props);
  }

  isExpired(now: Date = new Date()): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }

  isRevoked(): boolean {
    return this.revokedAt !== null;
  }

  revoke(revokedAt: Date = new Date()): AuthSession {
    if (this.revokedAt !== null) {
      return this;
    }

    return new AuthSession({
      id: this.id,
      userId: this.userId,
      familyId: this.familyId,
      refreshTokenHash: this.refreshTokenHash,
      expiresAt: this.expiresAt,
      revokedAt,
      createdAt: this.createdAt,
    });
  }
}

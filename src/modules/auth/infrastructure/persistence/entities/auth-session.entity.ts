import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';

@Entity('auth_sessions')
@Index(['userId'])
@Index(['familyId'])
export class AuthSessionEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'family_id', type: 'uuid' })
  familyId: string;

  @Column({ name: 'refresh_token_hash', type: 'varchar', length: 128, unique: true })
  refreshTokenHash: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;
}

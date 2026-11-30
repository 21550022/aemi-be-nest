import { Column, Entity, Index, Unique } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';
import { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';

@Entity('auth_identities')
@Unique(['provider', 'providerSubject'])
@Index(['userId'])
export class AuthIdentityEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 32 })
  provider: AuthProvider;

  @Column({ name: 'provider_subject', type: 'varchar', length: 255 })
  providerSubject: string;

  @Column({ name: 'secret_hash', type: 'varchar', length: 255, nullable: true })
  secretHash: string | null;
}

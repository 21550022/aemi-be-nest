import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';
import { UserStatus } from '../../../domain/enums/user-status.enum.js';

@Entity('users')
export class UserEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ name: 'email_verified', type: 'boolean', default: false })
  emailVerified: boolean;

  @Column({ name: 'display_name', type: 'varchar', length: 255 })
  displayName: string;

  @Column({ name: 'avatar_url', type: 'varchar', length: 1024, nullable: true })
  avatarUrl: string | null;

  @Column({ type: 'varchar', length: 32, default: UserStatus.ACTIVE })
  status: UserStatus;
}

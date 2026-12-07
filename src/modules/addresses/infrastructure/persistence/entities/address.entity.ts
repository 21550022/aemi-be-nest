import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';

@Entity({ name: 'addresses' })
@Index('IDX_addresses_user_id_is_default', ['userId', 'isDefault'])
export class AddressEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'recipient_name', type: 'varchar', length: 150 })
  recipientName: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ name: 'full_address', type: 'varchar', length: 500 })
  fullAddress: string;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault: boolean;
}

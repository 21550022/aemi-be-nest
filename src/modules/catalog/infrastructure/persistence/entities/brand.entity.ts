import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';

@Entity({ name: 'brands' })
@Index('IDX_brands_is_active_name', ['isActive', 'name'])
export class BrandEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  slug: string;

  @Column({ name: 'logo_url', type: 'varchar', length: 500, nullable: true })
  logoUrl: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}

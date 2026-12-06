import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';
import { ProductEntity } from './product.entity.js';

@Entity({ name: 'product_skus' })
@Index('IDX_product_skus_product_id_is_active', ['productId', 'isActive'])
export class ProductSkuEntity extends BaseEntity {
  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @Column({ name: 'sku_code', type: 'varchar', length: 100, unique: true })
  skuCode: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'bigint' })
  price: string;

  @Column({ name: 'compare_at_price', type: 'bigint', nullable: true })
  compareAtPrice: string | null;

  @Column({ name: 'stock_qty', type: 'int', default: 0 })
  stockQty: number;

  @Column({ name: 'min_order_qty', type: 'int', default: 1 })
  minOrderQty: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @ManyToOne(() => ProductEntity, product => product.skus, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: ProductEntity;
}

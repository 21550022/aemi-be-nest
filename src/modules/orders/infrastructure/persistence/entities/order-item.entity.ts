import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { OrderEntity } from './order.entity.js';

@Entity({ name: 'order_items' })
@Unique('UQ_order_items_order_sku', ['orderId', 'skuId'])
@Check('CHK_order_items_quantity_positive', '"quantity" > 0')
@Check('CHK_order_items_unit_price_non_negative', '"unit_price" >= 0')
@Check('CHK_order_items_line_total_non_negative', '"line_total" >= 0')
export class OrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @Column({ name: 'sku_id', type: 'uuid' })
  skuId: string;

  @Column({ name: 'sku_code_snapshot', type: 'varchar', length: 100 })
  skuCodeSnapshot: string;

  @Column({ name: 'sku_name_snapshot', type: 'varchar', length: 255 })
  skuNameSnapshot: string;

  @Column({ name: 'unit_price', type: 'bigint' })
  unitPrice: string;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ name: 'line_total', type: 'bigint' })
  lineTotal: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => OrderEntity, order => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: OrderEntity;
}

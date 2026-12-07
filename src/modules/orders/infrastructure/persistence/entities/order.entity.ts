import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../../../common/entities/base.entity.js';
import { OrderStatus } from '../../../domain/enums/order-status.enum.js';
import type { PaymentMethod } from '../../../domain/enums/payment-method.enum.js';
import { PaymentStatus } from '../../../domain/enums/payment-status.enum.js';
import type { ShippingAddressSnapshot } from '../../../domain/models/order.model.js';
import { OrderItemEntity } from './order-item.entity.js';

@Entity({ name: 'orders' })
@Index('IDX_orders_user_id_created_at', ['userId', 'createdAt'])
@Index('IDX_orders_user_id_status', ['userId', 'status'])
export class OrderEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'order_code', type: 'varchar', length: 40, unique: true })
  orderCode: string;

  @Column({ type: 'varchar', length: 32, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Column({ name: 'payment_method', type: 'varchar', length: 32 })
  paymentMethod: PaymentMethod;

  @Column({ name: 'payment_status', type: 'varchar', length: 32, default: PaymentStatus.UNPAID })
  paymentStatus: PaymentStatus;

  @Column({ name: 'shipping_address_snapshot', type: 'jsonb' })
  shippingAddressSnapshot: ShippingAddressSnapshot;

  @Column({ name: 'subtotal_amount', type: 'bigint' })
  subtotalAmount: string;

  @Column({ name: 'total_amount', type: 'bigint' })
  totalAmount: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 100, nullable: true })
  idempotencyKey: string | null;

  @OneToMany(() => OrderItemEntity, item => item.order)
  items?: OrderItemEntity[];
}

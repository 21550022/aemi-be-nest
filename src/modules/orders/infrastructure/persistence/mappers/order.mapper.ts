import { Order } from '../../../domain/models/order.model.js';
import type { OrderEntity } from '../entities/order.entity.js';

export class OrderMapper {
  static toDomain(entity: OrderEntity): Order {
    return Order.rehydrate({
      id: entity.id,
      userId: entity.userId,
      orderCode: entity.orderCode,
      status: entity.status,
      paymentMethod: entity.paymentMethod,
      paymentStatus: entity.paymentStatus,
      shippingAddressSnapshot: entity.shippingAddressSnapshot,
      subtotalAmount: Number(entity.subtotalAmount),
      totalAmount: Number(entity.totalAmount),
      note: entity.note,
      idempotencyKey: entity.idempotencyKey,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      items: (entity.items ?? []).map(item => ({
        id: item.id,
        skuId: item.skuId,
        skuCodeSnapshot: item.skuCodeSnapshot,
        skuNameSnapshot: item.skuNameSnapshot,
        unitPrice: Number(item.unitPrice),
        quantity: item.quantity,
        lineTotal: Number(item.lineTotal),
      })),
    });
  }
}

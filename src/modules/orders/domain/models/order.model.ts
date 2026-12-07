import { randomBytes, randomUUID } from 'node:crypto';
import { OrderStatus } from '../enums/order-status.enum.js';
import type { PaymentMethod } from '../enums/payment-method.enum.js';
import { PaymentStatus } from '../enums/payment-status.enum.js';
import {
  EmptyCartException,
  OrderCannotBeCancelledException,
  OrderInsufficientStockException,
  OrderMinimumOrderQuantityException,
  OrderSkuUnavailableException,
} from '../exceptions/order.exception.js';

export interface ShippingAddressSnapshot {
  readonly recipientName: string;
  readonly phone: string;
  readonly fullAddress: string;
}

export interface CheckoutLineInput {
  readonly skuId: string;
  readonly skuCode: string;
  readonly skuName: string;
  readonly unitPrice: number;
  readonly quantity: number;
  readonly stockQty: number;
  readonly minOrderQty: number;
  readonly isAvailableForSale: boolean;
}

export interface OrderItemSnapshot {
  readonly id: string;
  readonly skuId: string;
  readonly skuCodeSnapshot: string;
  readonly skuNameSnapshot: string;
  readonly unitPrice: number;
  readonly quantity: number;
  readonly lineTotal: number;
}

export interface CreateOrderFromCheckoutInput {
  readonly userId: string;
  readonly paymentMethod: PaymentMethod;
  readonly shippingAddress: ShippingAddressSnapshot;
  readonly note?: string | null;
  readonly idempotencyKey?: string | null;
  readonly lines: readonly CheckoutLineInput[];
}

export interface OrderProps {
  readonly id: string;
  readonly userId: string;
  readonly orderCode: string;
  status: OrderStatus;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly shippingAddressSnapshot: ShippingAddressSnapshot;
  readonly subtotalAmount: number;
  readonly totalAmount: number;
  readonly note: string | null;
  readonly idempotencyKey: string | null;
  readonly createdAt: Date;
  updatedAt: Date;
  readonly items: readonly OrderItemSnapshot[];
}

export class Order {
  readonly id: string;
  readonly userId: string;
  readonly orderCode: string;
  private currentStatus: OrderStatus;
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly shippingAddressSnapshot: ShippingAddressSnapshot;
  readonly subtotalAmount: number;
  readonly totalAmount: number;
  readonly note: string | null;
  readonly idempotencyKey: string | null;
  readonly createdAt: Date;
  private currentUpdatedAt: Date;
  readonly items: readonly OrderItemSnapshot[];

  private constructor(props: OrderProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.orderCode = props.orderCode;
    this.currentStatus = props.status;
    this.paymentMethod = props.paymentMethod;
    this.paymentStatus = props.paymentStatus;
    this.shippingAddressSnapshot = { ...props.shippingAddressSnapshot };
    this.subtotalAmount = props.subtotalAmount;
    this.totalAmount = props.totalAmount;
    this.note = props.note;
    this.idempotencyKey = props.idempotencyKey;
    this.createdAt = props.createdAt;
    this.currentUpdatedAt = props.updatedAt;
    this.items = [...props.items].sort(
      (a, b) => a.skuCodeSnapshot.localeCompare(b.skuCodeSnapshot) || a.id.localeCompare(b.id),
    );
  }

  get status(): OrderStatus {
    return this.currentStatus;
  }

  get updatedAt(): Date {
    return this.currentUpdatedAt;
  }

  get itemsCount(): number {
    return this.items.length;
  }

  static createFromCheckout(input: CreateOrderFromCheckoutInput): Order {
    if (input.lines.length === 0) {
      throw new EmptyCartException();
    }

    let subtotalAmount = 0;
    const items: OrderItemSnapshot[] = input.lines.map(line => {
      if (!line.isAvailableForSale) {
        throw new OrderSkuUnavailableException(line.skuId);
      }

      if (!Number.isInteger(line.quantity) || line.quantity < line.minOrderQty) {
        throw new OrderMinimumOrderQuantityException(line.skuCode, line.minOrderQty, line.quantity);
      }

      if (line.quantity > line.stockQty) {
        throw new OrderInsufficientStockException(line.skuCode, line.stockQty, line.quantity);
      }

      const lineTotal = line.unitPrice * line.quantity;
      subtotalAmount += lineTotal;

      return {
        id: randomUUID(),
        skuId: line.skuId,
        skuCodeSnapshot: line.skuCode,
        skuNameSnapshot: line.skuName,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        lineTotal,
      };
    });

    const now = new Date();
    const trimmedNote = input.note?.trim() || null;
    const trimmedKey = input.idempotencyKey?.trim() || null;

    return new Order({
      id: randomUUID(),
      userId: input.userId,
      orderCode: Order.generateOrderCode(now),
      status: OrderStatus.PENDING,
      paymentMethod: input.paymentMethod,
      paymentStatus: PaymentStatus.UNPAID,
      shippingAddressSnapshot: input.shippingAddress,
      subtotalAmount,
      totalAmount: subtotalAmount,
      note: trimmedNote,
      idempotencyKey: trimmedKey,
      createdAt: now,
      updatedAt: now,
      items,
    });
  }

  static rehydrate(props: OrderProps): Order {
    return new Order(props);
  }

  cancel(): void {
    if (this.currentStatus !== OrderStatus.PENDING) {
      throw new OrderCannotBeCancelledException(this.id, this.currentStatus);
    }
    this.currentStatus = OrderStatus.CANCELLED;
    this.currentUpdatedAt = new Date();
  }

  private static generateOrderCode(now: Date): string {
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `ORD-${year}${month}${day}-${suffix}`;
  }
}

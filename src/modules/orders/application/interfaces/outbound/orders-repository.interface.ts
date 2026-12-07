import type { OrderStatus } from '../../../domain/enums/order-status.enum.js';
import type { PaymentMethod } from '../../../domain/enums/payment-method.enum.js';
import type { Order } from '../../../domain/models/order.model.js';

export const ORDERS_REPOSITORY = Symbol('ORDERS_REPOSITORY');

export interface CheckoutTransactionInput {
  readonly userId: string;
  readonly addressId?: string;
  readonly paymentMethod: PaymentMethod;
  readonly note?: string | null;
  readonly idempotencyKey?: string | null;
}

export interface FindOrdersQuery {
  readonly userId: string;
  readonly status?: OrderStatus;
  readonly page: number;
  readonly limit: number;
}

export interface FindOrdersResult {
  readonly items: readonly Order[];
  readonly total: number;
}

export interface OrdersRepository {
  findByIdempotencyKey(userId: string, idempotencyKey: string): Promise<Order | null>;
  executeCheckoutTransaction(input: CheckoutTransactionInput): Promise<Order>;
  findByUserIdPaginated(query: FindOrdersQuery): Promise<FindOrdersResult>;
  findByIdAndUserId(orderId: string, userId: string): Promise<Order | null>;
  cancelOrderTransaction(orderId: string, userId: string): Promise<Order>;
}

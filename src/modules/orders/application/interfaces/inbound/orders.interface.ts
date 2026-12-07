import type { OrderStatus } from '../../../domain/enums/order-status.enum.js';
import type { PaymentMethod } from '../../../domain/enums/payment-method.enum.js';
import type { Order } from '../../../domain/models/order.model.js';

export const ORDERS_USE_CASE = Symbol('ORDERS_USE_CASE');

export interface CheckoutInput {
  readonly userId: string;
  readonly addressId?: string;
  readonly paymentMethod: PaymentMethod;
  readonly note?: string;
  readonly idempotencyKey?: string;
}

export interface ListOrdersInput {
  readonly userId: string;
  readonly status?: OrderStatus;
  readonly page?: number;
  readonly limit?: number;
}

export interface OrdersPaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface PaginatedOrdersResult {
  readonly items: readonly Order[];
  readonly meta: OrdersPaginationMeta;
}

export interface OrdersUseCase {
  checkout(input: CheckoutInput): Promise<Order>;
  listOrders(input: ListOrdersInput): Promise<PaginatedOrdersResult>;
  getOrderById(orderId: string, userId: string): Promise<Order>;
  cancelOrder(orderId: string, userId: string): Promise<Order>;
}

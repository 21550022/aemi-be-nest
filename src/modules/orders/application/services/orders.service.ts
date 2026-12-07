import { Inject, Injectable } from '@nestjs/common';
import { OrderNotFoundException } from '../../domain/exceptions/order.exception.js';
import type { Order } from '../../domain/models/order.model.js';
import type {
  CheckoutInput,
  ListOrdersInput,
  OrdersUseCase,
  PaginatedOrdersResult,
} from '../interfaces/inbound/orders.interface.js';
import {
  ORDERS_REPOSITORY,
  type OrdersRepository,
} from '../interfaces/outbound/orders-repository.interface.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

@Injectable()
export class OrdersService implements OrdersUseCase {
  constructor(
    @Inject(ORDERS_REPOSITORY)
    private readonly ordersRepository: OrdersRepository,
  ) {}

  async checkout(input: CheckoutInput): Promise<Order> {
    const idempotencyKey = input.idempotencyKey?.trim() || null;

    if (idempotencyKey) {
      const existing = await this.ordersRepository.findByIdempotencyKey(
        input.userId,
        idempotencyKey,
      );
      if (existing) {
        return existing;
      }
    }

    return this.ordersRepository.executeCheckoutTransaction({
      userId: input.userId,
      addressId: input.addressId,
      paymentMethod: input.paymentMethod,
      note: input.note?.trim() || null,
      idempotencyKey,
    });
  }

  async listOrders(input: ListOrdersInput): Promise<PaginatedOrdersResult> {
    const page =
      typeof input.page === 'number' && Number.isInteger(input.page) && input.page >= 1
        ? input.page
        : DEFAULT_PAGE;
    const rawLimit =
      typeof input.limit === 'number' && Number.isInteger(input.limit) && input.limit >= 1
        ? input.limit
        : DEFAULT_LIMIT;
    const limit = Math.min(rawLimit, MAX_LIMIT);

    const { items, total } = await this.ordersRepository.findByUserIdPaginated({
      userId: input.userId,
      status: input.status,
      page,
      limit,
    });

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async getOrderById(orderId: string, userId: string): Promise<Order> {
    const order = await this.ordersRepository.findByIdAndUserId(orderId, userId);
    if (!order) {
      throw new OrderNotFoundException(orderId);
    }
    return order;
  }

  async cancelOrder(orderId: string, userId: string): Promise<Order> {
    return this.ordersRepository.cancelOrderTransaction(orderId, userId);
  }
}

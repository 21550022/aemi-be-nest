import { describe, expect, it } from 'vitest';
import { OrderStatus } from '../../domain/enums/order-status.enum.js';
import { PaymentMethod } from '../../domain/enums/payment-method.enum.js';
import {
  CheckoutAddressRequiredException,
  EmptyCartException,
  OrderAddressNotFoundException,
  OrderCannotBeCancelledException,
  OrderInsufficientStockException,
  OrderNotFoundException,
} from '../../domain/exceptions/order.exception.js';
import {
  type CheckoutLineInput,
  Order,
  type ShippingAddressSnapshot,
} from '../../domain/models/order.model.js';
import type {
  CheckoutTransactionInput,
  FindOrdersQuery,
  FindOrdersResult,
  OrdersRepository,
} from '../interfaces/outbound/orders-repository.interface.js';
import { OrdersService } from './orders.service.js';

interface FakeSkuState {
  skuId: string;
  skuCode: string;
  skuName: string;
  unitPrice: number;
  stockQty: number;
  minOrderQty: number;
  isAvailableForSale: boolean;
}

class InMemoryOrdersRepository implements OrdersRepository {
  readonly orders: Order[] = [];
  readonly carts = new Map<string, Array<{ skuId: string; quantity: number }>>();
  readonly addresses = new Map<
    string,
    Array<{ id: string; isDefault: boolean; snapshot: ShippingAddressSnapshot }>
  >();
  readonly skus = new Map<string, FakeSkuState>();

  async findByIdempotencyKey(userId: string, idempotencyKey: string): Promise<Order | null> {
    return (
      this.orders.find(o => o.userId === userId && o.idempotencyKey === idempotencyKey) ?? null
    );
  }

  async executeCheckoutTransaction(input: CheckoutTransactionInput): Promise<Order> {
    if (input.idempotencyKey) {
      const existing = await this.findByIdempotencyKey(input.userId, input.idempotencyKey);
      if (existing) {
        return existing;
      }
    }

    const userAddresses = this.addresses.get(input.userId) ?? [];
    const selectedAddress = input.addressId
      ? userAddresses.find(a => a.id === input.addressId)
      : userAddresses.find(a => a.isDefault);

    if (input.addressId && !selectedAddress) {
      throw new OrderAddressNotFoundException(input.addressId);
    }
    if (!selectedAddress) {
      throw new CheckoutAddressRequiredException();
    }

    const cartItems = this.carts.get(input.userId) ?? [];
    if (cartItems.length === 0) {
      throw new EmptyCartException();
    }

    const lines: CheckoutLineInput[] = cartItems.map(item => {
      const sku = this.skus.get(item.skuId);
      if (!sku) {
        throw new Error(`Missing SKU ${item.skuId}`);
      }
      return {
        skuId: sku.skuId,
        skuCode: sku.skuCode,
        skuName: sku.skuName,
        unitPrice: sku.unitPrice,
        quantity: item.quantity,
        stockQty: sku.stockQty,
        minOrderQty: sku.minOrderQty,
        isAvailableForSale: sku.isAvailableForSale,
      };
    });

    const order = Order.createFromCheckout({
      userId: input.userId,
      paymentMethod: input.paymentMethod,
      shippingAddress: selectedAddress.snapshot,
      note: input.note,
      idempotencyKey: input.idempotencyKey,
      lines,
    });

    for (const item of order.items) {
      const sku = this.skus.get(item.skuId);
      if (sku) {
        sku.stockQty -= item.quantity;
      }
    }
    this.carts.set(input.userId, []);
    this.orders.unshift(order);
    return order;
  }

  async findByUserIdPaginated(query: FindOrdersQuery): Promise<FindOrdersResult> {
    let list = this.orders.filter(o => o.userId === query.userId);
    if (query.status) {
      list = list.filter(o => o.status === query.status);
    }
    const start = (query.page - 1) * query.limit;
    return {
      items: list.slice(start, start + query.limit),
      total: list.length,
    };
  }

  async findByIdAndUserId(orderId: string, userId: string): Promise<Order | null> {
    return this.orders.find(o => o.id === orderId && o.userId === userId) ?? null;
  }

  async cancelOrderTransaction(orderId: string, userId: string): Promise<Order> {
    const order = await this.findByIdAndUserId(orderId, userId);
    if (!order) {
      throw new OrderNotFoundException(orderId);
    }
    order.cancel();
    for (const item of order.items) {
      const sku = this.skus.get(item.skuId);
      if (sku) {
        sku.stockQty += item.quantity;
      }
    }
    return order;
  }
}

const makeFixture = () => {
  const repo = new InMemoryOrdersRepository();
  repo.skus.set('sku-1', {
    skuId: 'sku-1',
    skuCode: 'LRP-B5-30ML',
    skuName: 'Serum Hyalu B5 - Chai 30ml',
    unitPrice: 520_000,
    stockQty: 100,
    minOrderQty: 5,
    isAvailableForSale: true,
  });
  repo.addresses.set('u-1', [
    {
      id: 'addr-1',
      isDefault: true,
      snapshot: {
        recipientName: 'Chị Lan (Spa Aemi)',
        phone: '0901234567',
        fullAddress: '123 Nguyễn Huệ, Q1, TP.HCM',
      },
    },
  ]);
  repo.carts.set('u-1', [{ skuId: 'sku-1', quantity: 10 }]);
  return { repo, service: new OrdersService(repo) };
};

describe('OrdersService', () => {
  it('AC-2 & AC-3: checkout trừ tồn kho, xóa cart và trả đơn cũ khi trùng idempotencyKey', async () => {
    const { repo, service } = makeFixture();

    const first = await service.checkout({
      userId: 'u-1',
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      idempotencyKey: 'key-1',
    });
    expect(first.totalAmount).toBe(5_200_000);
    expect(repo.skus.get('sku-1')?.stockQty).toBe(90);
    expect(repo.carts.get('u-1')).toEqual([]);

    const duplicate = await service.checkout({
      userId: 'u-1',
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      idempotencyKey: 'key-1',
    });
    expect(duplicate.id).toBe(first.id);
    expect(repo.skus.get('sku-1')?.stockQty).toBe(90);
  });

  it('AC-4 & AC-5: tách rõ 400 (thiếu default address / giỏ trống), 404 (sai addressId) và 409 (thiếu kho)', async () => {
    const { repo, service } = makeFixture();

    await expect(
      service.checkout({
        userId: 'u-1',
        addressId: 'addr-missing',
        paymentMethod: PaymentMethod.COD,
      }),
    ).rejects.toThrow(OrderAddressNotFoundException);

    repo.addresses.set('u-1', []);
    await expect(
      service.checkout({ userId: 'u-1', paymentMethod: PaymentMethod.COD }),
    ).rejects.toThrow(CheckoutAddressRequiredException);

    repo.addresses.set('u-1', [
      {
        id: 'addr-1',
        isDefault: true,
        snapshot: { recipientName: 'A', phone: '0901234567', fullAddress: 'HCM' },
      },
    ]);
    repo.carts.set('u-1', [{ skuId: 'sku-1', quantity: 200 }]);
    await expect(
      service.checkout({ userId: 'u-1', paymentMethod: PaymentMethod.COD }),
    ).rejects.toThrow(OrderInsufficientStockException);

    repo.carts.set('u-1', []);
    await expect(
      service.checkout({ userId: 'u-1', paymentMethod: PaymentMethod.COD }),
    ).rejects.toThrow(EmptyCartException);
  });

  it('AC-6, AC-7, AC-8, AC-9: listOrders?status=, cancel hoàn kho cả SKU inactive, chặn hủy lại và chặn user khác', async () => {
    const { repo, service } = makeFixture();

    const order = await service.checkout({
      userId: 'u-1',
      paymentMethod: PaymentMethod.COD,
    });
    expect(repo.skus.get('sku-1')?.stockQty).toBe(90);

    // SKU bị tắt isAvailableForSale = false sau khi đặt, hủy đơn vẫn hoàn kho về 100
    const sku = repo.skus.get('sku-1');
    if (sku) sku.isAvailableForSale = false;

    await expect(service.getOrderById(order.id, 'u-2')).rejects.toThrow(OrderNotFoundException);
    await expect(service.cancelOrder(order.id, 'u-2')).rejects.toThrow(OrderNotFoundException);

    const cancelled = await service.cancelOrder(order.id, 'u-1');
    expect(cancelled.status).toBe(OrderStatus.CANCELLED);
    expect(repo.skus.get('sku-1')?.stockQty).toBe(100);

    await expect(service.cancelOrder(order.id, 'u-1')).rejects.toThrow(
      OrderCannotBeCancelledException,
    );

    const pendingPage = await service.listOrders({ userId: 'u-1', status: OrderStatus.PENDING });
    expect(pendingPage.items).toHaveLength(0);

    const cancelledPage = await service.listOrders({
      userId: 'u-1',
      status: OrderStatus.CANCELLED,
    });
    expect(cancelledPage.items.map(o => o.id)).toEqual([order.id]);
  });
});

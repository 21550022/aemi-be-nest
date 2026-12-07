import { describe, expect, it } from 'vitest';
import { OrderStatus } from '../enums/order-status.enum.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';
import { PaymentStatus } from '../enums/payment-status.enum.js';
import {
  EmptyCartException,
  OrderCannotBeCancelledException,
  OrderInsufficientStockException,
  OrderMinimumOrderQuantityException,
  OrderSkuUnavailableException,
} from '../exceptions/order.exception.js';
import { type CheckoutLineInput, Order, type ShippingAddressSnapshot } from './order.model.js';

const addressSnapshot: ShippingAddressSnapshot = {
  recipientName: 'Chị Lan (Spa Aemi)',
  phone: '0901234567',
  fullAddress: '123 Nguyễn Huệ, Q1, TP.HCM',
};

const makeLine = (overrides: Partial<CheckoutLineInput> = {}): CheckoutLineInput => ({
  skuId: 'sku-1',
  skuCode: 'LRP-B5-30ML',
  skuName: 'Serum Hyalu B5 - Chai 30ml',
  unitPrice: 520_000,
  quantity: 10,
  stockQty: 100,
  minOrderQty: 5,
  isAvailableForSale: true,
  ...overrides,
});

describe('Order Aggregate (Domain)', () => {
  it('AC-2 & AC-6: createFromCheckout tính subtotal/total, snapshot và sort items theo skuCodeSnapshot ASC, id ASC', () => {
    const order = Order.createFromCheckout({
      userId: 'u-1',
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      shippingAddress: addressSnapshot,
      note: 'Giao giờ hành chính',
      idempotencyKey: 'idem-1',
      lines: [
        makeLine({
          skuId: 'sku-2',
          skuCode: 'LRP-B5-50ML',
          skuName: 'Serum Hyalu B5 - Chai 50ml',
          unitPrice: 790_000,
          quantity: 3,
          minOrderQty: 3,
        }),
        makeLine(),
      ],
    });

    expect(order.status).toBe(OrderStatus.PENDING);
    expect(order.paymentStatus).toBe(PaymentStatus.UNPAID);
    expect(order.orderCode).toMatch(/^ORD-\d{8}-[A-Z0-9]{6}$/);
    expect(order.subtotalAmount).toBe(7_570_000);
    expect(order.totalAmount).toBe(7_570_000);
    expect(order.itemsCount).toBe(2);
    expect(order.items.map(i => i.skuCodeSnapshot)).toEqual(['LRP-B5-30ML', 'LRP-B5-50ML']);
    expect(order.shippingAddressSnapshot).toEqual(addressSnapshot);
  });

  it.each<[string, string, CheckoutLineInput[], new (...args: never[]) => Error]>([
    ['giỏ hàng rỗng', 'AC-4', [], EmptyCartException],
    [
      'SKU không còn active',
      'AC-5',
      [makeLine({ isAvailableForSale: false })],
      OrderSkuUnavailableException,
    ],
    [
      'số lượng dưới minOrderQty',
      'AC-5',
      [makeLine({ quantity: 4, minOrderQty: 5 })],
      OrderMinimumOrderQuantityException,
    ],
    [
      'số lượng vượt stockQty',
      'AC-5',
      [makeLine({ quantity: 101, stockQty: 100 })],
      OrderInsufficientStockException,
    ],
  ])('createFromCheckout từ chối %s [%s]', (_caseName, _acId, lines, ExpectedError) => {
    expect(() =>
      Order.createFromCheckout({
        userId: 'u-1',
        paymentMethod: PaymentMethod.COD,
        shippingAddress: addressSnapshot,
        lines,
      }),
    ).toThrow(ExpectedError);
  });

  it('AC-7: cancel() chuyển đơn PENDING sang CANCELLED', () => {
    const order = Order.createFromCheckout({
      userId: 'u-1',
      paymentMethod: PaymentMethod.COD,
      shippingAddress: addressSnapshot,
      lines: [makeLine()],
    });

    order.cancel();
    expect(order.status).toBe(OrderStatus.CANCELLED);
  });

  it.each<[string, OrderStatus]>([
    ['CONFIRMED', OrderStatus.CONFIRMED],
    ['SHIPPING', OrderStatus.SHIPPING],
    ['COMPLETED', OrderStatus.COMPLETED],
    ['CANCELLED', OrderStatus.CANCELLED],
  ])('AC-8: cancel() từ chối đơn đang ở trạng thái %s', (_label, status) => {
    const order = Order.rehydrate({
      id: 'ord-1',
      userId: 'u-1',
      orderCode: 'ORD-20261207-ABC123',
      status,
      paymentMethod: PaymentMethod.COD,
      paymentStatus: PaymentStatus.UNPAID,
      shippingAddressSnapshot: addressSnapshot,
      subtotalAmount: 5_200_000,
      totalAmount: 5_200_000,
      note: null,
      idempotencyKey: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: [],
    });

    expect(() => order.cancel()).toThrow(OrderCannotBeCancelledException);
  });
});

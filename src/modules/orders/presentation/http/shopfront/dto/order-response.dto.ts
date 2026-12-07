import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { PaginatedOrdersResult } from '../../../../application/interfaces/inbound/orders.interface.js';
import { OrderStatus } from '../../../../domain/enums/order-status.enum.js';
import { PaymentMethod } from '../../../../domain/enums/payment-method.enum.js';
import { PaymentStatus } from '../../../../domain/enums/payment-status.enum.js';
import type {
  Order,
  OrderItemSnapshot,
  ShippingAddressSnapshot,
} from '../../../../domain/models/order.model.js';

export class ShippingAddressSnapshotDto implements ShippingAddressSnapshot {
  @ApiProperty({ example: 'Chị Lan (Spa Aemi)' })
  recipientName: string;

  @ApiProperty({ example: '0901234567' })
  phone: string;

  @ApiProperty({ example: '123 Nguyễn Huệ, Q1, TP.HCM' })
  fullAddress: string;
}

export class OrderItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  skuId: string;

  @ApiProperty({ example: 'LRP-B5-30ML' })
  skuCodeSnapshot: string;

  @ApiProperty({ example: 'Serum Hyalu B5 - Chai 30ml' })
  skuNameSnapshot: string;

  @ApiProperty({ example: 520000 })
  unitPrice: number;

  @ApiProperty({ example: 10 })
  quantity: number;

  @ApiProperty({ example: 5200000 })
  lineTotal: number;

  static fromSnapshot(item: OrderItemSnapshot): OrderItemResponseDto {
    const dto = new OrderItemResponseDto();
    dto.id = item.id;
    dto.skuId = item.skuId;
    dto.skuCodeSnapshot = item.skuCodeSnapshot;
    dto.skuNameSnapshot = item.skuNameSnapshot;
    dto.unitPrice = item.unitPrice;
    dto.quantity = item.quantity;
    dto.lineTotal = item.lineTotal;
    return dto;
  }
}

export class OrderResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ORD-20261207-A1B2C3' })
  orderCode: string;

  @ApiProperty({ enum: OrderStatus })
  status: OrderStatus;

  @ApiProperty({ enum: PaymentMethod })
  paymentMethod: PaymentMethod;

  @ApiProperty({ enum: PaymentStatus })
  paymentStatus: PaymentStatus;

  @ApiProperty({ type: ShippingAddressSnapshotDto })
  shippingAddressSnapshot: ShippingAddressSnapshotDto;

  @ApiProperty({ example: 5200000 })
  subtotalAmount: number;

  @ApiProperty({ example: 5200000 })
  totalAmount: number;

  @ApiPropertyOptional({ nullable: true })
  note: string | null;

  @ApiProperty({ example: 1 })
  itemsCount: number;

  @ApiProperty({ type: [OrderItemResponseDto] })
  items: OrderItemResponseDto[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromDomain(order: Order): OrderResponseDto {
    const dto = new OrderResponseDto();
    dto.id = order.id;
    dto.orderCode = order.orderCode;
    dto.status = order.status;
    dto.paymentMethod = order.paymentMethod;
    dto.paymentStatus = order.paymentStatus;
    dto.shippingAddressSnapshot = order.shippingAddressSnapshot;
    dto.subtotalAmount = order.subtotalAmount;
    dto.totalAmount = order.totalAmount;
    dto.note = order.note;
    dto.itemsCount = order.itemsCount;
    dto.items = order.items.map(item => OrderItemResponseDto.fromSnapshot(item));
    dto.createdAt = order.createdAt;
    dto.updatedAt = order.updatedAt;
    return dto;
  }
}

export class OrdersPaginationMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 1 })
  total: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

export class PaginatedOrdersResponseDto {
  @ApiProperty({ type: [OrderResponseDto] })
  items: OrderResponseDto[];

  @ApiProperty({ type: OrdersPaginationMetaDto })
  meta: OrdersPaginationMetaDto;

  static fromResult(result: PaginatedOrdersResult): PaginatedOrdersResponseDto {
    const dto = new PaginatedOrdersResponseDto();
    dto.items = result.items.map(order => OrderResponseDto.fromDomain(order));
    dto.meta = result.meta;
    return dto;
  }
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CartItemUnavailableReason } from '../../../../domain/enums/cart-item-unavailable-reason.enum.js';
import type {
  EvaluatedCartItem,
  EvaluatedCartSummary,
} from '../../../../domain/models/cart.model.js';

export class CartItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  skuId: string;

  @ApiProperty({ format: 'uuid' })
  productId: string;

  @ApiProperty({ example: 'Serum Hyalu B5' })
  productName: string;

  @ApiProperty({ example: 'serum-hyalu-b5' })
  productSlug: string;

  @ApiProperty({ example: 'LRP-B5-30ML' })
  skuCode: string;

  @ApiProperty({ example: 'Chai 30ml' })
  skuName: string;

  @ApiPropertyOptional({ nullable: true })
  thumbnailUrl: string | null;

  @ApiProperty({ example: 520000 })
  unitPrice: number;

  @ApiProperty({ example: 8 })
  quantity: number;

  @ApiProperty({ example: 4160000 })
  lineTotal: number;

  @ApiProperty({ example: 100 })
  stockQty: number;

  @ApiProperty({ example: 5 })
  minOrderQty: number;

  @ApiProperty({ example: true })
  isAvailable: boolean;

  @ApiPropertyOptional({ enum: CartItemUnavailableReason, nullable: true })
  unavailableReason: CartItemUnavailableReason | null;

  static fromEvaluated(item: EvaluatedCartItem): CartItemResponseDto {
    const dto = new CartItemResponseDto();
    dto.id = item.id;
    dto.skuId = item.skuId;
    dto.productId = item.productId;
    dto.productName = item.productName;
    dto.productSlug = item.productSlug;
    dto.skuCode = item.skuCode;
    dto.skuName = item.skuName;
    dto.thumbnailUrl = item.thumbnailUrl;
    dto.unitPrice = item.unitPrice;
    dto.quantity = item.quantity;
    dto.lineTotal = item.lineTotal;
    dto.stockQty = item.stockQty;
    dto.minOrderQty = item.minOrderQty;
    dto.isAvailable = item.isAvailable;
    dto.unavailableReason = item.unavailableReason;
    return dto;
  }
}

export class CartResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: [CartItemResponseDto] })
  items: CartItemResponseDto[];

  @ApiProperty({ example: 4160000 })
  subtotalAmount: number;

  @ApiProperty({ example: false })
  hasUnavailableItems: boolean;

  static fromSummary(summary: EvaluatedCartSummary): CartResponseDto {
    const dto = new CartResponseDto();
    dto.id = summary.id;
    dto.items = summary.items.map(item => CartItemResponseDto.fromEvaluated(item));
    dto.subtotalAmount = summary.subtotalAmount;
    dto.hasUnavailableItems = summary.hasUnavailableItems;
    return dto;
  }
}

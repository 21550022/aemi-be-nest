import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../../../../common/decorators/current-user.decorator.js';
import {
  CARTS_USE_CASE,
  type CartsUseCase,
} from '../../../application/interfaces/inbound/carts.interface.js';
import {
  CartItemLimitExceededException,
  CartItemNotFoundException,
  InsufficientStockException,
  MinimumOrderQuantityException,
  SkuNotAvailableException,
} from '../../../domain/exceptions/cart.exception.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { CartResponseDto } from './dto/cart-response.dto.js';
import { UpdateCartItemDto } from './dto/update-cart-item.dto.js';

@ApiTags('shopfront/cart')
@ApiBearerAuth()
@Controller('api/v1/shopfront/cart')
export class CartController {
  constructor(
    @Inject(CARTS_USE_CASE)
    private readonly cartsUseCase: CartsUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get current user cart with live SKU availability and subtotal' })
  @ApiOkResponse({ type: CartResponseDto })
  async getCart(@CurrentUser() user: AuthenticatedUser): Promise<CartResponseDto> {
    const summary = await this.cartsUseCase.getCart(user.userId);
    return CartResponseDto.fromSummary(summary);
  }

  @Post('items')
  @ApiOperation({ summary: 'Add SKU to cart (accumulates quantity if SKU already exists)' })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiConflictResponse({ description: 'Requested quantity exceeds available stock' })
  async addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AddCartItemDto,
  ): Promise<CartResponseDto> {
    try {
      const summary = await this.cartsUseCase.addItem(user.userId, body.skuId, body.quantity);
      return CartResponseDto.fromSummary(summary);
    } catch (error) {
      this.rethrowMappedHttpException(error);
    }
  }

  @Patch('items/:skuId')
  @ApiOperation({ summary: 'Update quantity for a SKU in cart' })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiConflictResponse({ description: 'Requested quantity exceeds available stock' })
  async updateItemQuantity(
    @CurrentUser() user: AuthenticatedUser,
    @Param('skuId', new ParseUUIDPipe()) skuId: string,
    @Body() body: UpdateCartItemDto,
  ): Promise<CartResponseDto> {
    try {
      const summary = await this.cartsUseCase.updateItemQuantity(user.userId, skuId, body.quantity);
      return CartResponseDto.fromSummary(summary);
    } catch (error) {
      this.rethrowMappedHttpException(error);
    }
  }

  @Delete('items/:skuId')
  @ApiOperation({ summary: 'Remove a SKU from cart' })
  @ApiOkResponse({ type: CartResponseDto })
  async removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('skuId', new ParseUUIDPipe()) skuId: string,
  ): Promise<CartResponseDto> {
    try {
      const summary = await this.cartsUseCase.removeItem(user.userId, skuId);
      return CartResponseDto.fromSummary(summary);
    } catch (error) {
      this.rethrowMappedHttpException(error);
    }
  }

  @Delete()
  @ApiOperation({ summary: 'Clear all items in cart' })
  @ApiOkResponse({ type: CartResponseDto })
  async clearCart(@CurrentUser() user: AuthenticatedUser): Promise<CartResponseDto> {
    const summary = await this.cartsUseCase.clearCart(user.userId);
    return CartResponseDto.fromSummary(summary);
  }

  private rethrowMappedHttpException(error: unknown): never {
    if (
      error instanceof SkuNotAvailableException ||
      error instanceof MinimumOrderQuantityException ||
      error instanceof CartItemLimitExceededException
    ) {
      throw new BadRequestException(error.message);
    }
    if (error instanceof InsufficientStockException) {
      throw new ConflictException(error.message);
    }
    if (error instanceof CartItemNotFoundException) {
      throw new NotFoundException(error.message);
    }
    throw error;
  }
}

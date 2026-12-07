import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../../../../common/decorators/current-user.decorator.js';
import {
  ORDERS_USE_CASE,
  type OrdersUseCase,
} from '../../../application/interfaces/inbound/orders.interface.js';
import {
  CheckoutAddressRequiredException,
  EmptyCartException,
  OrderAddressNotFoundException,
  OrderCannotBeCancelledException,
  OrderInsufficientStockException,
  OrderMinimumOrderQuantityException,
  OrderNotFoundException,
  OrderSkuUnavailableException,
} from '../../../domain/exceptions/order.exception.js';
import { CheckoutDto } from './dto/checkout.dto.js';
import { ListOrdersQueryDto } from './dto/list-orders-query.dto.js';
import { OrderResponseDto, PaginatedOrdersResponseDto } from './dto/order-response.dto.js';

@ApiTags('shopfront/orders')
@ApiBearerAuth()
@Controller('api/v1/shopfront/orders')
export class OrdersController {
  constructor(
    @Inject(ORDERS_USE_CASE)
    private readonly ordersUseCase: OrdersUseCase,
  ) {}

  @Post('checkout')
  @ApiOperation({ summary: 'Checkout current cart into an order in a single transaction' })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiConflictResponse({ description: 'Insufficient stock during checkout' })
  async checkout(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CheckoutDto,
  ): Promise<OrderResponseDto> {
    try {
      const order = await this.ordersUseCase.checkout({
        userId: user.userId,
        addressId: body.addressId,
        paymentMethod: body.paymentMethod,
        note: body.note,
        idempotencyKey: body.idempotencyKey,
      });
      return OrderResponseDto.fromDomain(order);
    } catch (error) {
      this.rethrowMappedHttpException(error);
    }
  }

  @Get()
  @ApiOperation({ summary: 'List current user orders with optional status filter and pagination' })
  @ApiOkResponse({ type: PaginatedOrdersResponseDto })
  async listOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListOrdersQueryDto,
  ): Promise<PaginatedOrdersResponseDto> {
    const result = await this.ordersUseCase.listOrders({
      userId: user.userId,
      status: query.status,
      page: query.page,
      limit: query.limit,
    });
    return PaginatedOrdersResponseDto.fromResult(result);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order detail by id for current user' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({ description: 'Order not found' })
  async getOrderById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<OrderResponseDto> {
    try {
      const order = await this.ordersUseCase.getOrderById(id, user.userId);
      return OrderResponseDto.fromDomain(order);
    } catch (error) {
      this.rethrowMappedHttpException(error);
    }
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a PENDING order and restore SKU stock' })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiNotFoundResponse({ description: 'Order not found' })
  @ApiConflictResponse({ description: 'Order cannot be cancelled in current status' })
  async cancelOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<OrderResponseDto> {
    try {
      const order = await this.ordersUseCase.cancelOrder(id, user.userId);
      return OrderResponseDto.fromDomain(order);
    } catch (error) {
      this.rethrowMappedHttpException(error);
    }
  }

  private rethrowMappedHttpException(error: unknown): never {
    if (
      error instanceof EmptyCartException ||
      error instanceof CheckoutAddressRequiredException ||
      error instanceof OrderSkuUnavailableException ||
      error instanceof OrderMinimumOrderQuantityException
    ) {
      throw new BadRequestException(error.message);
    }
    if (error instanceof OrderAddressNotFoundException || error instanceof OrderNotFoundException) {
      throw new NotFoundException(error.message);
    }
    if (
      error instanceof OrderInsufficientStockException ||
      error instanceof OrderCannotBeCancelledException
    ) {
      throw new ConflictException(error.message);
    }
    throw error;
  }
}

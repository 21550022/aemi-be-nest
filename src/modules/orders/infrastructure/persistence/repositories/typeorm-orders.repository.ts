import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import type {
  CheckoutTransactionInput,
  FindOrdersQuery,
  FindOrdersResult,
  OrdersRepository,
} from '../../../application/interfaces/outbound/orders-repository.interface.js';
import {
  CheckoutAddressRequiredException,
  EmptyCartException,
  OrderAddressNotFoundException,
  OrderNotFoundException,
} from '../../../domain/exceptions/order.exception.js';
import { type CheckoutLineInput, Order } from '../../../domain/models/order.model.js';
import { OrderItemEntity } from '../entities/order-item.entity.js';
import { OrderEntity } from '../entities/order.entity.js';
import { OrderMapper } from '../mappers/order.mapper.js';

interface AddressRow {
  recipient_name: string;
  phone: string;
  full_address: string;
}

interface CartRow {
  id: string;
}

interface CartItemRow {
  sku_id: string;
  quantity: number;
}

interface LockedSkuRow {
  id: string;
  sku_code: string;
  sku_name: string;
  product_name: string;
  price: string;
  stock_qty: number;
  min_order_qty: number;
  sku_active: boolean;
  product_status: string;
  category_active: boolean;
  brand_active: boolean;
}

function isPgUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string } | undefined;
  return driverError?.code === '23505';
}

@Injectable()
export class TypeormOrdersRepository implements OrdersRepository {
  constructor(
    @InjectRepository(OrderEntity)
    private readonly orderRepo: Repository<OrderEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findByIdempotencyKey(userId: string, idempotencyKey: string): Promise<Order | null> {
    const entity = await this.orderRepo.findOne({
      where: { userId, idempotencyKey },
      relations: { items: true },
    });
    return entity ? OrderMapper.toDomain(entity) : null;
  }

  async executeCheckoutTransaction(input: CheckoutTransactionInput): Promise<Order> {
    try {
      return await this.dataSource.transaction(async manager => {
        const orderRepo = manager.getRepository(OrderEntity);
        const orderItemRepo = manager.getRepository(OrderItemEntity);

        const addressRows = input.addressId
          ? ((await manager.query(
              `SELECT recipient_name, phone, full_address
               FROM addresses
               WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
               LIMIT 1`,
              [input.addressId, input.userId],
            )) as AddressRow[])
          : ((await manager.query(
              `SELECT recipient_name, phone, full_address
               FROM addresses
               WHERE user_id = $1 AND is_default = true AND deleted_at IS NULL
               LIMIT 1`,
              [input.userId],
            )) as AddressRow[]);

        const addressRow = addressRows[0];
        if (!addressRow) {
          if (input.addressId) {
            throw new OrderAddressNotFoundException(input.addressId);
          }
          throw new CheckoutAddressRequiredException();
        }

        const cartRows = (await manager.query(
          `SELECT id FROM carts WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`,
          [input.userId],
        )) as CartRow[];
        const cartRow = cartRows[0];
        if (!cartRow) {
          throw new EmptyCartException();
        }

        const cartItems = (await manager.query(
          `SELECT sku_id, quantity FROM cart_items WHERE cart_id = $1 ORDER BY sku_id ASC`,
          [cartRow.id],
        )) as CartItemRow[];
        if (cartItems.length === 0) {
          throw new EmptyCartException();
        }

        const skuIds = cartItems.map(item => item.sku_id);
        const lockedSkus = (await manager.query(
          `SELECT
             s.id,
             s.sku_code,
             s.name AS sku_name,
             p.name AS product_name,
             s.price,
             s.stock_qty,
             s.min_order_qty,
             s.is_active AS sku_active,
             p.status AS product_status,
             c.is_active AS category_active,
             b.is_active AS brand_active
           FROM product_skus s
           INNER JOIN products p ON p.id = s.product_id AND p.deleted_at IS NULL
           INNER JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
           INNER JOIN brands b ON b.id = p.brand_id AND b.deleted_at IS NULL
           WHERE s.id = ANY($1::uuid[]) AND s.deleted_at IS NULL
           ORDER BY s.id ASC
           FOR UPDATE OF s`,
          [skuIds],
        )) as LockedSkuRow[];

        const skuById = new Map(lockedSkus.map(row => [row.id, row]));
        const lines: CheckoutLineInput[] = cartItems.map(item => {
          const sku = skuById.get(item.sku_id);
          if (!sku) {
            return {
              skuId: item.sku_id,
              skuCode: item.sku_id,
              skuName: '',
              unitPrice: 0,
              quantity: item.quantity,
              stockQty: 0,
              minOrderQty: 1,
              isAvailableForSale: false,
            };
          }

          return {
            skuId: sku.id,
            skuCode: sku.sku_code,
            skuName: `${sku.product_name} - ${sku.sku_name}`,
            unitPrice: Number(sku.price),
            quantity: item.quantity,
            stockQty: sku.stock_qty,
            minOrderQty: sku.min_order_qty,
            isAvailableForSale:
              sku.sku_active &&
              sku.product_status === 'ACTIVE' &&
              sku.category_active &&
              sku.brand_active,
          };
        });

        const order = Order.createFromCheckout({
          userId: input.userId,
          paymentMethod: input.paymentMethod,
          shippingAddress: {
            recipientName: addressRow.recipient_name,
            phone: addressRow.phone,
            fullAddress: addressRow.full_address,
          },
          note: input.note,
          idempotencyKey: input.idempotencyKey,
          lines,
        });

        for (const item of order.items) {
          await manager.query(
            `UPDATE product_skus
             SET stock_qty = stock_qty - $1, updated_at = now()
             WHERE id = $2 AND deleted_at IS NULL`,
            [item.quantity, item.skuId],
          );
        }

        const savedOrder = await orderRepo.save(
          orderRepo.create({
            id: order.id,
            userId: order.userId,
            orderCode: order.orderCode,
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            shippingAddressSnapshot: order.shippingAddressSnapshot,
            subtotalAmount: String(order.subtotalAmount),
            totalAmount: String(order.totalAmount),
            note: order.note,
            idempotencyKey: order.idempotencyKey,
          }),
        );

        await orderItemRepo.save(
          order.items.map(item =>
            orderItemRepo.create({
              id: item.id,
              orderId: savedOrder.id,
              skuId: item.skuId,
              skuCodeSnapshot: item.skuCodeSnapshot,
              skuNameSnapshot: item.skuNameSnapshot,
              unitPrice: String(item.unitPrice),
              quantity: item.quantity,
              lineTotal: String(item.lineTotal),
            }),
          ),
        );

        await manager.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartRow.id]);

        const reloaded = await orderRepo.findOneOrFail({
          where: { id: savedOrder.id },
          relations: { items: true },
        });
        return OrderMapper.toDomain(reloaded);
      });
    } catch (error) {
      if (input.idempotencyKey && isPgUniqueViolation(error)) {
        const existing = await this.findByIdempotencyKey(input.userId, input.idempotencyKey);
        if (existing) {
          return existing;
        }
      }
      throw error;
    }
  }

  async findByUserIdPaginated(query: FindOrdersQuery): Promise<FindOrdersResult> {
    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'item')
      .where('order.userId = :userId', { userId: query.userId });

    if (query.status) {
      qb.andWhere('order.status = :status', { status: query.status });
    }

    qb.orderBy('order.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    const [entities, total] = await qb.getManyAndCount();
    return {
      items: entities.map(entity => OrderMapper.toDomain(entity)),
      total,
    };
  }

  async findByIdAndUserId(orderId: string, userId: string): Promise<Order | null> {
    const entity = await this.orderRepo.findOne({
      where: { id: orderId, userId },
      relations: { items: true },
    });
    return entity ? OrderMapper.toDomain(entity) : null;
  }

  async cancelOrderTransaction(orderId: string, userId: string): Promise<Order> {
    return this.dataSource.transaction(async manager => {
      const orderRepo = manager.getRepository(OrderEntity);

      const lockedEntity = await orderRepo
        .createQueryBuilder('order')
        .setLock('pessimistic_write')
        .where('order.id = :orderId', { orderId })
        .andWhere('order.userId = :userId', { userId })
        .getOne();

      if (!lockedEntity) {
        throw new OrderNotFoundException(orderId);
      }

      const items = await manager.getRepository(OrderItemEntity).find({
        where: { orderId: lockedEntity.id },
        order: { skuCodeSnapshot: 'ASC', id: 'ASC' },
      });

      lockedEntity.items = items;
      const order = OrderMapper.toDomain(lockedEntity);
      order.cancel();

      for (const item of order.items) {
        await manager.query(
          `UPDATE product_skus
           SET stock_qty = stock_qty + $1, updated_at = now()
           WHERE id = $2 AND deleted_at IS NULL`,
          [item.quantity, item.skuId],
        );
      }

      lockedEntity.status = order.status;
      await orderRepo.save(lockedEntity);

      const reloaded = await orderRepo.findOneOrFail({
        where: { id: lockedEntity.id },
        relations: { items: true },
      });
      return OrderMapper.toDomain(reloaded);
    });
  }
}

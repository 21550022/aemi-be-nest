import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { CartsRepository } from '../../../application/interfaces/outbound/carts-repository.interface.js';
import { Cart } from '../../../domain/models/cart.model.js';
import { CartItemEntity } from '../entities/cart-item.entity.js';
import { CartEntity } from '../entities/cart.entity.js';
import { CartMapper } from '../mappers/cart.mapper.js';

@Injectable()
export class TypeormCartsRepository implements CartsRepository {
  constructor(
    @InjectRepository(CartEntity)
    private readonly cartRepo: Repository<CartEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findByUserId(userId: string): Promise<Cart | null> {
    const entity = await this.cartRepo.findOne({
      where: { userId },
      relations: { items: true },
      order: { items: { createdAt: 'ASC' } },
    });

    return entity ? CartMapper.toDomain(entity) : null;
  }

  async findOrCreateByUserId(userId: string): Promise<Cart> {
    const existing = await this.findByUserId(userId);
    if (existing) {
      return existing;
    }

    const created = await this.cartRepo.save(this.cartRepo.create({ userId }));
    return Cart.createEmpty(created.id, created.userId);
  }

  async save(cart: Cart): Promise<Cart> {
    return this.dataSource.transaction(async manager => {
      const itemRepo = manager.getRepository(CartItemEntity);
      const cartRepo = manager.getRepository(CartEntity);

      const existingItems = await itemRepo.find({ where: { cartId: cart.id } });
      const desiredBySku = new Map(cart.items.map(item => [item.skuId, item]));

      const toDeleteIds = existingItems
        .filter(existing => !desiredBySku.has(existing.skuId))
        .map(existing => existing.id);

      if (toDeleteIds.length > 0) {
        await itemRepo.delete(toDeleteIds);
      }

      const existingBySku = new Map(existingItems.map(item => [item.skuId, item]));
      for (const desired of cart.items) {
        const current = existingBySku.get(desired.skuId);
        if (current) {
          if (current.quantity !== desired.quantity) {
            current.quantity = desired.quantity;
            await itemRepo.save(current);
          }
        } else {
          await itemRepo.save(
            itemRepo.create({
              id: desired.id,
              cartId: cart.id,
              skuId: desired.skuId,
              quantity: desired.quantity,
            }),
          );
        }
      }

      const reloaded = await cartRepo.findOneOrFail({
        where: { id: cart.id },
        relations: { items: true },
        order: { items: { createdAt: 'ASC' } },
      });

      return CartMapper.toDomain(reloaded);
    });
  }

  async clearItems(userId: string): Promise<Cart | null> {
    return this.dataSource.transaction(async manager => {
      const cartRepo = manager.getRepository(CartEntity);
      const itemRepo = manager.getRepository(CartItemEntity);

      const cart = await cartRepo.findOne({ where: { userId } });
      if (!cart) {
        return null;
      }

      await itemRepo.delete({ cartId: cart.id });
      return Cart.createEmpty(cart.id, cart.userId);
    });
  }
}

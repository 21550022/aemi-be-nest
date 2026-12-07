import { Cart } from '../../../domain/models/cart.model.js';
import type { CartEntity } from '../entities/cart.entity.js';

export class CartMapper {
  static toDomain(entity: CartEntity): Cart {
    const items = (entity.items ?? []).map(item => ({
      id: item.id,
      skuId: item.skuId,
      quantity: item.quantity,
    }));

    return Cart.rehydrate(entity.id, entity.userId, items);
  }
}

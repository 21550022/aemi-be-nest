import type { Cart } from '../../../domain/models/cart.model.js';

export const CARTS_REPOSITORY = Symbol('CARTS_REPOSITORY');

export interface CartsRepository {
  findByUserId(userId: string): Promise<Cart | null>;
  findOrCreateByUserId(userId: string): Promise<Cart>;
  save(cart: Cart): Promise<Cart>;
  clearItems(userId: string): Promise<Cart | null>;
}

import type { EvaluatedCartSummary } from '../../../domain/models/cart.model.js';

export const CARTS_USE_CASE = Symbol('CARTS_USE_CASE');

export interface CartsUseCase {
  getCart(userId: string): Promise<EvaluatedCartSummary>;
  addItem(userId: string, skuId: string, quantity: number): Promise<EvaluatedCartSummary>;
  updateItemQuantity(
    userId: string,
    skuId: string,
    quantity: number,
  ): Promise<EvaluatedCartSummary>;
  removeItem(userId: string, skuId: string): Promise<EvaluatedCartSummary>;
  clearCart(userId: string): Promise<EvaluatedCartSummary>;
}

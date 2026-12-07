import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SkuNotAvailableException } from '../../domain/exceptions/cart.exception.js';
import { Cart, type EvaluatedCartSummary } from '../../domain/models/cart.model.js';
import type { CartsUseCase } from '../interfaces/inbound/carts.interface.js';
import {
  CARTS_REPOSITORY,
  type CartsRepository,
} from '../interfaces/outbound/carts-repository.interface.js';
import {
  SKU_LOOKUP_PORT,
  type SkuLookupPort,
} from '../interfaces/outbound/sku-lookup.interface.js';

@Injectable()
export class CartsService implements CartsUseCase {
  constructor(
    @Inject(CARTS_REPOSITORY)
    private readonly cartsRepository: CartsRepository,
    @Inject(SKU_LOOKUP_PORT)
    private readonly skuLookupPort: SkuLookupPort,
  ) {}

  async getCart(userId: string): Promise<EvaluatedCartSummary> {
    const cart = await this.cartsRepository.findByUserId(userId);
    if (!cart) {
      return Cart.createEmpty(randomUUID(), userId).evaluateAvailabilityAndSubtotal(new Map());
    }

    return this.evaluateCart(cart);
  }

  async addItem(userId: string, skuId: string, quantity: number): Promise<EvaluatedCartSummary> {
    const sku = await this.skuLookupPort.findBySkuId(skuId);
    if (!sku) {
      throw new SkuNotAvailableException(skuId);
    }

    const cart = await this.cartsRepository.findOrCreateByUserId(userId);
    cart.addItem(sku, quantity);

    const saved = await this.cartsRepository.save(cart);
    return this.evaluateCart(saved);
  }

  async updateItemQuantity(
    userId: string,
    skuId: string,
    quantity: number,
  ): Promise<EvaluatedCartSummary> {
    const sku = await this.skuLookupPort.findBySkuId(skuId);
    if (!sku) {
      throw new SkuNotAvailableException(skuId);
    }

    const cart = await this.cartsRepository.findOrCreateByUserId(userId);
    cart.updateItemQuantity(sku, quantity);

    const saved = await this.cartsRepository.save(cart);
    return this.evaluateCart(saved);
  }

  async removeItem(userId: string, skuId: string): Promise<EvaluatedCartSummary> {
    const cart = await this.cartsRepository.findByUserId(userId);
    if (!cart) {
      return Cart.createEmpty(randomUUID(), userId).evaluateAvailabilityAndSubtotal(new Map());
    }

    cart.removeItem(skuId);
    const saved = await this.cartsRepository.save(cart);
    return this.evaluateCart(saved);
  }

  async clearCart(userId: string): Promise<EvaluatedCartSummary> {
    const cleared = await this.cartsRepository.clearItems(userId);
    if (!cleared) {
      return Cart.createEmpty(randomUUID(), userId).evaluateAvailabilityAndSubtotal(new Map());
    }

    return this.evaluateCart(cleared);
  }

  private async evaluateCart(cart: Cart): Promise<EvaluatedCartSummary> {
    const skuIds = cart.items.map(item => item.skuId);
    const snapshots = skuIds.length > 0 ? await this.skuLookupPort.findBySkuIds(skuIds) : new Map();
    return cart.evaluateAvailabilityAndSubtotal(snapshots);
  }
}

import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';

/**
 * Value object representing VND integer monetary amounts.
 */
export class Money {
  private readonly amount: number;

  private constructor(amount: number) {
    this.amount = amount;
  }

  static ofVnd(amount: number): Money {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new InvalidCatalogItemException(
        `Money amount must be a non-negative safe integer in VND, received: ${String(amount)}`,
      );
    }

    return new Money(amount);
  }

  toNumber(): number {
    return this.amount;
  }

  equals(other: Money): boolean {
    return this.amount === other.amount;
  }

  isLessThan(other: Money): boolean {
    return this.amount < other.amount;
  }
}

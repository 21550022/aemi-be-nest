import { describe, expect, it } from 'vitest';
import { InvalidCatalogItemException } from '../exceptions/catalog.exception.js';
import { Money } from './money.model.js';

describe('Money (VND)', () => {
  it.each<[string, string, number]>([
    ['chấp nhận giá 0 VND (biên dưới)', 'BR-3', 0],
    ['chấp nhận giá VND nguyên dương', 'BR-3', 520_000],
    ['chấp nhận giá lớn trong ngưỡng safe integer', 'BR-3', 999_999_999],
  ])('%s [%s]', (_caseName, _brId, amount) => {
    const money = Money.ofVnd(amount);
    expect(money.toNumber()).toBe(amount);
  });

  it.each<[string, string, number]>([
    ['từ chối số âm', 'BR-3', -1],
    ['từ chối số thập phân', 'BR-3', 520_000.5],
    ['từ chối NaN', 'BR-3', Number.NaN],
    ['từ chối Infinity', 'BR-3', Number.POSITIVE_INFINITY],
  ])('%s [%s]', (_caseName, _brId, amount) => {
    expect(() => Money.ofVnd(amount)).toThrow(InvalidCatalogItemException);
  });

  it('so sánh bằng và lớn/nhỏ hơn chính xác', () => {
    const a = Money.ofVnd(520_000);
    const b = Money.ofVnd(520_000);
    const c = Money.ofVnd(680_000);

    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
    expect(c.isLessThan(a)).toBe(false);
    expect(a.isLessThan(c)).toBe(true);
  });
});

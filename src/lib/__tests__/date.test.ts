import { describe, expect, it } from 'vitest';
import { getTodayJst } from '../date';

describe('getTodayJst', () => {
  it('UTC と JST の日付境界 (15:00 UTC = 00:00 JST) を正しく判定する', () => {
    expect(getTodayJst(new Date('2026-12-06T14:59:59Z'))).toBe('2026-12-06');
    expect(getTodayJst(new Date('2026-12-06T15:00:00Z'))).toBe('2026-12-07');
  });

  it('YYYY-MM-DD 形式で返す', () => {
    expect(getTodayJst()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

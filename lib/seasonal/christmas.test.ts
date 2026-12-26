import { describe, expect, it } from 'vitest';
import { christmasSeasonYear, dismissKey, isChristmasSeason, parsePreview } from './christmas';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe('isChristmasSeason (default Dec 18 – Jan 2)', () => {
  it('includes both ends and the days between, across the new year', () => {
    for (const date of [d(2026, 12, 18), d(2026, 12, 25), d(2026, 12, 31), d(2027, 1, 1), d(2027, 1, 2)]) {
      expect(isChristmasSeason(date)).toBe(true);
    }
  });

  it('excludes the days just outside and the rest of the year', () => {
    for (const date of [d(2026, 12, 17), d(2027, 1, 3), d(2026, 7, 1), d(2026, 11, 30)]) {
      expect(isChristmasSeason(date)).toBe(false);
    }
  });

  it('uses local midnight, not UTC', () => {
    expect(isChristmasSeason(new Date(2026, 11, 18, 0, 0))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 17, 23, 59))).toBe(false);
  });

  it('supports a window that does not wrap', () => {
    const season = { start: { month: 12, day: 1 }, end: { month: 12, day: 26 } };
    expect(isChristmasSeason(d(2026, 12, 26), season)).toBe(true);
    expect(isChristmasSeason(d(2027, 1, 1), season)).toBe(false);
  });
});

describe('christmasSeasonYear', () => {
  it('counts early January towards the previous December', () => {
    expect(christmasSeasonYear(d(2026, 12, 20))).toBe(2026);
    expect(christmasSeasonYear(d(2027, 1, 2))).toBe(2026);
    expect(dismissKey(christmasSeasonYear(d(2027, 1, 1)))).toBe('xmas_promo_dismissed_2026');
  });
});

describe('parsePreview', () => {
  it('reads ?xmas=1 / ?xmas=0 and ignores anything else', () => {
    expect(parsePreview('?xmas=1')).toBe('on');
    expect(parsePreview('?a=b&xmas=0')).toBe('off');
    expect(parsePreview('?xmas=yes')).toBeNull();
    expect(parsePreview('')).toBeNull();
  });
});

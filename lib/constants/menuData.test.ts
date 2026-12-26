import { describe, expect, it } from 'vitest';
import { christmasMenuItem, menuData, seasonalMenu } from './menuData';

describe('seasonalMenu', () => {
  it('is the base menu outside the season', () => {
    expect(seasonalMenu(false)).toBe(menuData);
  });

  it('adds the Christmas item right after GAMES during the season', () => {
    const items = seasonalMenu(true);
    expect(items).toHaveLength(menuData.length + 1);
    const games = items.findIndex((i) => i.name === 'GAMES');
    expect(items[games + 1]).toBe(christmasMenuItem);
    expect(menuData).not.toContain(christmasMenuItem); // base list untouched
  });
});

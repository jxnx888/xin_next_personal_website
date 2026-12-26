import { describe, expect, it } from 'vitest';
import { BAUBLE_INSET, BAUBLE_MAX_RADIUS, TREE, baubleRadius, buildSnow, buildStar, buildTree, coneRadius, ornamentSlots, rng } from './treeShape';

describe('rng', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = rng(42), b = rng(42), c = rng(7);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(Array.from({ length: 1000 }, () => b())).toEqual(xs);
    expect(c()).not.toBe(xs[0]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
  });
});

describe('buildTree', () => {
  const t = buildTree(5000);

  it('allocates every buffer at the right length', () => {
    expect(t.positions).toHaveLength(15000);
    expect(t.scatter).toHaveLength(15000);
    expect(t.colors).toHaveLength(15000);
    expect(t.sizes).toHaveLength(5000);
    expect(t.phases).toHaveLength(5000);
  });

  it('keeps every particle inside the cone (garland just outside it)', () => {
    for (let i = 0; i < t.count; i++) {
      const x = t.positions[i * 3], y = t.positions[i * 3 + 1], z = t.positions[i * 3 + 2];
      expect(y).toBeGreaterThanOrEqual(TREE.bottom);
      expect(y).toBeLessThanOrEqual(TREE.top);
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(coneRadius(y) + 0.13);
    }
  });

  it('puts more particles in the lower half', () => {
    let low = 0;
    for (let i = 0; i < t.count; i++) if (t.positions[i * 3 + 1] < 0) low++;
    expect(low / t.count).toBeGreaterThan(0.6);
  });

  it('is reproducible', () => {
    expect(buildTree(500, 9).positions).toEqual(buildTree(500, 9).positions);
  });

  it('has valid colours and positive sizes', () => {
    expect(t.colors.every(c => c >= 0 && c <= 1)).toBe(true);
    expect(t.sizes.every(s => s > 0)).toBe(true);
  });
});

describe('buildStar / buildSnow', () => {
  it('keeps the star within its outer radius', () => {
    const s = buildStar(800);
    for (let i = 0; i < s.count; i++) {
      expect(Math.hypot(s.positions[i * 3], s.positions[i * 3 + 1])).toBeLessThanOrEqual(0.85 + 1e-6);
    }
  });

  it('spreads snow above and around the tree', () => {
    const s = buildSnow(500);
    let above = 0;
    for (let i = 0; i < s.count; i++) if (s.positions[i * 3 + 1] > TREE.top) above++;
    expect(above).toBeGreaterThan(0);
  });
});

describe('ornamentSlots', () => {
  it('rests baubles just inside the cone surface, away from tip and base', () => {
    const slots = ornamentSlots(6);
    expect(slots).toHaveLength(6);
    for (const [x, y, z] of slots) {
      expect(y).toBeGreaterThan(TREE.bottom + 1);
      expect(y).toBeLessThan(TREE.top - 2);
      expect(Math.hypot(x, z)).toBeCloseTo(coneRadius(y) - BAUBLE_INSET);
    }
  });
});

describe('baubleRadius', () => {
  it('is full size for up to three photos', () => {
    for (const n of [0, 1, 2, 3]) expect(baubleRadius(n)).toBe(BAUBLE_MAX_RADIUS);
  });

  it('shrinks steadily as more photos go on, but stays recognisable', () => {
    const radii = [3, 4, 5, 6, 7, 8].map(baubleRadius);
    for (let i = 1; i < radii.length; i++) expect(radii[i]).toBeLessThan(radii[i - 1]);
    expect(baubleRadius(4)).toBeCloseTo(0.49, 2);
    expect(baubleRadius(8)).toBeCloseTo(0.38, 2);
  });
});

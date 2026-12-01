import { describe, expect, it } from 'vitest';
import { squarify } from '@/lib/treemap';

const bounds = { x: 0, y: 0, w: 600, h: 400 };

describe('squarify', () => {
  it('gives each tile an area proportional to its value and fills the box', () => {
    const values = [6, 6, 4, 3, 2, 2, 1];
    const tiles = squarify(values, (v) => v, bounds);
    const total = values.reduce((a, b) => a + b, 0);
    expect(tiles).toHaveLength(values.length);
    for (const t of tiles) {
      expect((t.w * t.h) / (600 * 400)).toBeCloseTo(t.item / total, 6);
      expect(t.x).toBeGreaterThanOrEqual(-1e-9);
      expect(t.y).toBeGreaterThanOrEqual(-1e-9);
      expect(t.x + t.w).toBeLessThanOrEqual(600 + 1e-6);
      expect(t.y + t.h).toBeLessThanOrEqual(400 + 1e-6);
    }
    const area = tiles.reduce((s, t) => s + t.w * t.h, 0);
    expect(area).toBeCloseTo(600 * 400, 3);
  });

  it('keeps tiles reasonably square', () => {
    const tiles = squarify([5, 4, 3, 2, 2, 1, 1, 1], (v) => v, bounds);
    for (const t of tiles) expect(Math.max(t.w / t.h, t.h / t.w)).toBeLessThan(4);
  });

  it('ignores zero and negative values, and empty boxes', () => {
    expect(squarify([0, -3, 5], (v) => v, bounds)).toHaveLength(1);
    expect(squarify([], (v: number) => v, bounds)).toEqual([]);
    expect(squarify([1], (v) => v, { ...bounds, w: 0 })).toEqual([]);
  });

  it('lays rows along the top in tall boxes', () => {
    const tiles = squarify([1, 1], (v) => v, { x: 0, y: 0, w: 100, h: 400 });
    expect(tiles[0]!.y).toBe(0);
    expect(tiles[1]!.y).toBeGreaterThan(0);
  });
});

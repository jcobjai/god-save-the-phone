import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { treeShape } from '../src/slice/tree';

// GFX-MAP, step 348: a lime was a cone as even as a Christmas tree.
describe('a lime', () => {
  const { clumps, limbs } = treeShape(1);
  const T = GFX.tree;
  const W = (T.crown / 2) * T.kinds[1]!.wide;
  /** How far its leaf reaches at a height, one way. */
  const reach = (y: number, a: number): number => Math.max(0, ...clumps.map((c) => {
    const h = c.r ** 2 - (c.y - y) ** 2;
    if (h <= 0) return 0;
    const [along, off] = [c.x * Math.cos(a) + c.z * Math.sin(a), c.x * Math.sin(a) - c.z * Math.cos(a)];
    return h > off * off ? along + Math.sqrt(h - off * off) : 0;
  }));
  it('is lopsided: no two sides of it alike, and its edge goes in and out on the way up', () => {
    const ys = Array.from({ length: 12 }, (_, i) => T.trunk + 0.4 + (i / 12) * T.crown * 0.85);
    let [uneven, bays] = [0, 0];
    for (const a of [0, 1, 2]) {
      const [l, r] = [ys.map((y) => reach(y, a)), ys.map((y) => reach(y, a + Math.PI))];
      uneven += l.reduce((s, v, i) => s + Math.abs(v - r[i]!), 0) / ys.length;
      for (const e of [l, r]) for (let i = 1; i < e.length - 1; i++) if (e[i]! < e[i - 1]! - 0.12 && e[i]! < e[i + 1]! - 0.12) bays++;
    }
    expect(uneven / 3).toBeGreaterThan(0.45);
    expect(bays).toBeGreaterThanOrEqual(6);
  });
  it('still stands narrow, over heads, as high as the others, a bough to every head of leaf', () => {
    for (const c of clumps) {
      expect(Math.hypot(c.x, c.z) + c.r).toBeLessThan(W * 1.02);
      expect(c.y - c.r).toBeGreaterThanOrEqual(T.clear - 1e-6);
    }
    expect(Math.max(...clumps.map((c) => c.y + c.r))).toBeGreaterThan(T.trunk + T.crown - 0.4);
    for (const l of limbs) {
      const e = l.at(-1)!;
      expect(Math.min(...clumps.map((c) => Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2]) - c.r))).toBeLessThan(0);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { onHanger, onWall } from '../src/slice/garment';

// GFX-MAP, step 543: what hung on the rails of clothes shops was planks of one colour, the shirts on the walls paper cut-outs.
const built = (f: (k: Kit) => void): { at: [number, number, number][]; light: number[]; tris: number } => {
  const k = new Kit();
  k.lean = true;
  f(k);
  const p = k.pack(false).find((q) => q.name === 'shop')!;
  const n = p.position.length / 3;
  const color = p.color as ArrayLike<number>;
  const top = Math.max(...Array.from({ length: n }, (_, i) => color[i * 3]!));
  return { at: Array.from({ length: n }, (_, i) => [0, 1, 2].map((q) => p.position[i * 3 + q]!) as [number, number, number]), light: Array.from({ length: n }, (_, i) => color[i * 3]! / top), tris: n / 3 };
};
const flat = (): number => 1;

describe('clothes on a rail and on a wall (step 543)', () => {
  it('slope at the shoulder, have a sleeve before the body, and cost no more than the planks did', () => {
    for (const long of [0.6, 0.72, 0.8, 1.3]) {
      const { at, tris } = built((k) => onHanger(k, flat, 0, 0, 0, 0xffffff, long, 0));
      expect(tris).toBeLessThanOrEqual(24);
      const out = (y0: number, y1: number): number => Math.max(...at.filter((q) => q[1] <= y0 && q[1] >= y1).map((q) => q[2]));
      expect(out(0, -0.04)).toBeLessThan(0.1);
      expect(out(-0.3, -0.6)).toBeGreaterThan(out(-long + 0.02, -long - 0.02) + 0.02);
      expect(Math.min(...at.map((q) => q[1]))).toBeCloseTo(-long);
      for (const q of at) expect(Math.abs(q[2])).toBeLessThan(0.21);
    }
  });
  it('are lightest along the fold that faces the shop, and darker down between them', () => {
    const { at, light } = built((k) => onHanger(k, flat, 0, 0, 0, 0xffffff, 0.8, 0));
    const mean = (f: (q: readonly number[]) => boolean): number => {
      const l = light.filter((_, i) => f(at[i]!));
      return l.reduce((s, v) => s + v, 0) / l.length;
    };
    expect(mean((q) => Math.abs(q[0]!) < 0.001)).toBeGreaterThan(mean((q) => Math.abs(q[0]!) > 0.02) * 1.35);
  });
  it('has a neck, two sleeves and folds on a shirt shown face on', () => {
    const { at, light, tris } = built((k) => onWall(k, flat, 0, 0, 0, 0xffffff, 3));
    expect(tris).toBeLessThan(100);
    const wide = (y0: number, y1: number): number => Math.max(...at.filter((q) => q[1] <= y0 && q[1] >= y1).map((q) => Math.abs(q[0])));
    expect(wide(-0.15, -0.3)).toBeGreaterThan(0.33);
    expect(wide(-0.4, -0.7)).toBeLessThan(0.25);
    expect(new Set(light.map((l) => l.toFixed(2))).size).toBeGreaterThan(12);
    expect(Math.min(...light)).toBeGreaterThan(0.3);
  });
});

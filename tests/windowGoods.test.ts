import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { roastDuck, suit } from '../src/slice/windowGoods';

// GFX-MAP, step 402: roast ducks were balls on pipes, and a tailor's suits two drums and a half ball.
const built = (f: (k: Kit) => void, lean = false): { v: number[][]; tris: number; volume: number } => {
  const k = new Kit();
  k.lean = lean;
  f(k);
  const p = k.pack(false).find((q) => q.name === 'shop')!;
  const v = Array.from({ length: p.position.length / 3 }, (_, i) => [0, 1, 2].map((q) => p.position[i * 3 + q]!));
  let volume = 0;
  for (let i = 0; i < v.length; i += 3) {
    const [a, b, c] = [v[i]!, v[i + 1]!, v[i + 2]!];
    volume += (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) - a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) + a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) / 6;
  }
  return { v, tris: v.length / 3, volume };
};
const half = (v: number[][], y: number): number => Math.max(...v.filter((q) => Math.abs(q[1]! - y) < 0.03).map((q) => Math.abs(q[0]!)));

describe('what hangs and stands in a window (step 402)', () => {
  it('a duck is hung by a thin neck, broadest low down, and right side out', () => {
    const d = built((k) => roastDuck(k, 0, 2.28, 0, 0x9a3c14, 0));
    expect(d.volume).toBeGreaterThan(0.002);
    expect(Math.max(...d.v.map((q) => q[1]!))).toBeLessThan(2.34);
    expect(Math.min(...d.v.map((q) => q[1]!))).toBeGreaterThan(1.45);
    expect(half(d.v, 2.1)).toBeLessThan(0.04);
    expect(half(d.v, 1.83)).toBeGreaterThan(0.09);
    expect(d.tris).toBeLessThan(420);
    expect(built((k) => roastDuck(k, 0, 2.28, 0, 0x9a3c14, 0), true).tris).toBeLessThan(280);
  });
  it('a suit has shoulders, a waist and sleeves, and its shirt and lapels lie on it', () => {
    const s = built((k) => suit(k, 0, 0, 0x23262e, 0x7a2430, false));
    expect(s.volume).toBeGreaterThan(0.03);
    expect(half(s.v, 1.36)).toBeGreaterThan(half(s.v, 1.52) * 2.5);
    expect(Math.min(...s.v.map((q) => q[1]!))).toBeCloseTo(0, 1);
    expect(Math.max(...s.v.filter((q) => q[1]! > 0.1).map((q) => q[2]!))).toBeLessThan(0.18);
    expect(s.tris).toBeLessThan(900);
  });
});

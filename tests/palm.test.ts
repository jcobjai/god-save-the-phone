import { describe, expect, it } from 'vitest';
import { palm } from '../src/slice/greenery';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 400: the palm in a foyer was nine green planks on a stick.
const made = (): { name: string; at: number[][]; color: ArrayLike<number> }[] => {
  const k = new Kit();
  k.lean = true;
  palm(k, 0, 0);
  return k.pack(false).map((p) => ({ name: p.name, at: Array.from({ length: p.position.length / 3 }, (_, i) => [0, 1, 2].map((q) => p.position[i * 3 + q]!)), color: p.color as ArrayLike<number> }));
};

describe('a palm in a pot (step 400)', () => {
  const all = made().flatMap((p) => p.at);
  const green = made().flatMap((p) => p.at.filter((_, i) => p.color[i * 3 + 1]! > p.color[i * 3]! * 1.3));
  it('stands on the floor as high as a person, and keeps to its corner', () => {
    expect(Math.min(...all.map((p) => p[1]!))).toBeCloseTo(0, 2);
    const top = Math.max(...all.map((p) => p[1]!));
    expect(top).toBeGreaterThan(1.6);
    expect(top).toBeLessThan(2.1);
    expect(Math.max(...all.map((p) => Math.hypot(p[0]!, p[2]!)))).toBeLessThan(0.62);
  });
  it('has fronds that rise and hang over, cut into blades', () => {
    const out = green.filter((p) => Math.hypot(p[0]!, p[2]!) > 0.42);
    const mid = green.filter((p) => { const d = Math.hypot(p[0]!, p[2]!); return d > 0.15 && d < 0.3; });
    const mean = (l: number[][]): number => l.reduce((s, p) => s + p[1]!, 0) / l.length;
    expect(mean(mid)).toBeGreaterThan(mean(out) + 0.05);
    expect(green.length / 3).toBeGreaterThan(150);
    expect(all.length / 3).toBeLessThan(420);
  });
});

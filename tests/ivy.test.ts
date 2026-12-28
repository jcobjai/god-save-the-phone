import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { Rng } from '../src/core/rng';
import { creeper, lobed } from '../src/slice/greenery';

// GFX-MAP, step 395: close to, a creeper was a wall of diamonds, each as big as a hand and flat.
describe('what hides the wall behind a creeper (step 395)', () => {
  it('does not stick out past its edge as big dark diamonds', () => {
    const k = new Kit();
    creeper(k, 12, 6, [], 12, new Rng(5));
    const p = k.pack(false).find((q) => q.name === 'leaf')!;
    // The backing lies against the wall; the lowest of it on the way along must be above the lowest of the leaves.
    let [back, leaf] = [Infinity, Infinity];
    for (let i = 0; i < p.position.length; i += 3) {
      const [x, y, z] = [p.position[i]!, p.position[i + 1]!, p.position[i + 2]!];
      if (Math.abs(x - 6) < 0.8 || y < 2) continue;
      if (z < 0.06) back = Math.min(back, y);
      else leaf = Math.min(leaf, y);
    }
    expect(back).toBeGreaterThan(leaf + 0.03);
  });
});

describe('a creeper\'s leaf (step 395)', () => {
  const k = new Kit();
  lobed(k, [{ at: [0, 0, 0], out: [0, 0, 1], along: [0, -1, 0], size: 1, tone: 1 }], 0xffffff);
  const p = k.pack(false).find((q) => q.name === 'leaf')!;
  const v = Array.from({ length: p.position.length / 3 }, (_, i) => [p.position[i * 3]!, p.position[i * 3 + 1]!, p.position[i * 3 + 2]!] as const);
  it('has three points and two bays between them', () => {
    expect(v.length).toBe(12);
    // Going down the leaf on one side: out to the side lobe, in to the bay, down to the tip.
    const side = [...new Map(v.filter((q) => q[0] >= -1e-6).map((q) => [`${q[0].toFixed(3)},${q[1].toFixed(3)}`, q])).values()].sort((a, b) => b[1] - a[1]);
    expect(side.length).toBe(4);
    expect(side[1]![0]).toBeGreaterThan(side[2]![0] * 1.5);
    expect(side[3]![1]).toBeCloseTo(-1, 5);
  });
  it('is creased down the middle, so that its halves take the light apart', () => {
    const n = Array.from({ length: 4 }, (_, i) => [p.normal[i * 9]!, p.normal[i * 9 + 1]!, p.normal[i * 9 + 2]!] as const);
    expect(Math.abs(n[0]![0] - n[3]![0])).toBeGreaterThan(0.4);
    expect(n[0]![2]).toBeGreaterThan(0.8);
    expect(n[3]![2]).toBeGreaterThan(0.8);
  });
});

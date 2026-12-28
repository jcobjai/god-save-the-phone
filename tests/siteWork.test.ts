import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { underWay } from '../src/slice/siteWork';

// Step 455: a building site was a bare frame of three grey floors.
const made = (seed: number, w = 30, d = 24): { name: string; position: ArrayLike<number> }[] => {
  const k = new Kit();
  k.lean = true;
  underWay(k, { x0: 0, x1: w, z0: 0, z1: d, floors: 3, front: 1 }, new Rng(seed));
  return k.pack(false);
};
const tris = (l: { position: ArrayLike<number> }[]): number => l.reduce((s, p) => s + p.position.length / 9, 0);

describe('what is under way on a building site', () => {
  it('stays on its floors, and is not dear', () => {
    for (let seed = 0; seed < 8; seed++) {
      const l = made(seed);
      expect(tris(l)).toBeLessThan(6500);
      for (const p of l)
        for (let i = 0; i < p.position.length; i += 3) {
          expect(p.position[i]!).toBeGreaterThan(-0.05);
          expect(p.position[i]!).toBeLessThan(30.05);
          expect(p.position[i + 2]!).toBeGreaterThan(-0.05);
          expect(p.position[i + 2]!).toBeLessThan(24.05);
        }
    }
  });
  it('has walls begun in brick and in block, lamps, and one site is not the next', () => {
    const l = made(1);
    expect(l.some((p) => p.name.startsWith('brick'))).toBe(true);
    for (const name of ['concrete', 'bulb', 'canvas']) expect(l.some((p) => p.name === name), name).toBe(true);
    expect(tris(made(1))).not.toBe(tris(made(2)));
  });
  it('and at the very top, before there is a roof, the throne', () => {
    const gilt = made(3).filter((p) => p.name === 'brass');
    let top = 0;
    for (const p of gilt) for (let i = 1; i < p.position.length; i += 3) top = Math.max(top, p.position[i]!);
    expect(top).toBeGreaterThan(3 * 3.5 + 1.5);
  });
});

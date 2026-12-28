import { describe, expect, it } from 'vitest';
import { PEDS } from '../src/config';
import { Rng } from '../src/core/rng';
import { CrowdGrid } from '../src/sim/crowdGrid';

describe('crowd grid', () => {
  it('finds everyone within arm’s reach, whoever has moved, arrived or gone home', () => {
    const rng = new Rng(3);
    const n = 360;
    const grid = new CrowdGrid(n, PEDS.separation);
    const at = Array.from({ length: n }, () => ({ x: rng.range(-9, 9), z: rng.range(-9, 9), on: true }));
    let pairs = 0;
    for (let round = 0; round < 40; round++) {
      at.forEach((p, i) => {
        p.x += rng.range(-0.7, 0.7);
        p.z += rng.range(-0.7, 0.7);
        if (rng.next() < 0.05) p.on = !p.on;
        grid.set(i, p.on, p.x, p.z);
      });
      at.forEach((p) => {
        const found = new Set<number>();
        const k = grid.near(p.x, p.z);
        for (let j = 0; j < k; j++) found.add(grid.found[j]!);
        at.forEach((q, j) => {
          if (!q.on) expect(found.has(j)).toBe(false);
          else if (Math.hypot(p.x - q.x, p.z - q.z) < PEDS.separation) {
            pairs++;
            expect(found.has(j)).toBe(true);
          }
        });
      });
    }
    expect(pairs).toBeGreaterThan(5000);
  }, 30_000);

  it('asks a handful, not the whole street', () => {
    const rng = new Rng(4);
    const n = 360;
    const grid = new CrowdGrid(n, PEDS.separation);
    const at = Array.from({ length: n }, (_, i) => {
      const p = { x: rng.range(-75, 75), z: rng.range(-75, 75) };
      grid.set(i, true, p.x, p.z);
      return p;
    });
    const asked = at.reduce((s, p) => s + grid.near(p.x, p.z), 0) / n;
    expect(asked).toBeLessThan(12);
  });
});

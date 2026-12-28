import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { arcFront, type Chain } from '../src/gfx/arc';
import { quadrant } from '../src/gfx/quadrants';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 513: the great windows of Oxford Circus' curved corners were near-black glass over a few coloured blocks.
describe('the windows of a curved corner', () => {
  const made = (seed: number): Kit => {
    const k = new Kit();
    k.lean = true;
    k.lite = GFX.fronts;
    quadrant(k, { ids: [1], from: [0, 0], to: [14, 14], h: 26 } as Chain, 0, new Rng(seed));
    return k;
  };
  const parts = made(4100).pack(false);
  it('are glass one sees through, as a shop has', () => {
    const glass = parts.find((p) => p.name === 'glass')!;
    expect(glass.position.length / 9).toBe(GFX.quadrant.bays * 2);
  });
  it('are dressed as a department store dresses its own, and not with blocks', () => {
    const tris = (n: string): number => (parts.find((p) => p.name === n)?.position.length ?? 0) / 9;
    expect(tris('shop')).toBeGreaterThan(4000);
    expect(tris('plastic')).toBe(0);
    expect(tris('porcelain')).toBe(0);
  });
  it('and are not the same at every corner, nor heavy from across the road', () => {
    const n = (seed: number): number => made(seed).pack(false).find((p) => p.name === 'shop')!.position.length;
    expect(new Set([4100, 4101, 4102, 4103].map(n)).size).toBeGreaterThan(1);
    const all = (lite: boolean): number => made(4100).pack(lite).reduce((s, p) => s + p.position.length / 9, 0);
    expect(all(false)).toBeLessThan(60000);
    expect(all(true)).toBeLessThan(all(false) * 0.6);
  });
});

// Step 648: the side walls of the shops next to it stood in the last window at either end, and one window looked into the next.
describe('a window at the end of a curve', () => {
  it('leaves the shop next to it its room: nothing in it is behind the paper', () => {
    const { near, slope } = GFX.quadrant.end;
    const k = new Kit();
    k.lean = true;
    quadrant(k, { ids: [1], from: [0, 0], to: [14, 14], h: 26 } as Chain, 0, new Rng(4100));
    const { points, bay } = arcFront([0, 0], [14, 14], GFX.quadrant, GFX.quadrant.bays);
    const [a, b] = [points[0]!, points[1]!];
    const [ux, uz] = [(b[0] - a[0]) / bay, (b[1] - a[1]) / bay];
    const pos = k.pack(false).find((p) => p.name === 'shop')!.position;
    let seen = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const [dx, dz] = [pos[i]! - a[0], pos[i + 2]! - a[1]];
      const x = dx * ux + dz * uz;
      if (x < 0.05 || x > bay * 0.75) continue;
      const deep = Math.abs(dz * ux - dx * uz);
      seen++;
      expect(deep, `${x}`).toBeLessThan(Math.min(1.5, near + slope * x) + 0.02);
    }
    expect(seen).toBeGreaterThan(100);
  });
});

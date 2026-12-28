import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { liningWall } from '../src/slice/lining';
import { passageBills } from '../src/slice/passageBills';
import { PICTURES } from '../src/slice/prints';

// GFX-MAP, step 534: nothing was written or stuck on the walls of a passage, the first place anybody with a bucket of paste would go.
describe('bills in the passages', () => {
  const P = GFX.lining;
  const H = 4.1;
  const walls = Array.from({ length: 300 }, (_, i) => ({ L: 1 + (i % 50) * 0.5, house: i * 31 }));
  it('hang between the piers, over the band and under the pipe, never one on another', () => {
    for (const { L, house } of walls) {
      const n = Math.max(1, Math.round(L / P.pier));
      const l = passageBills(L, H, house);
      expect(passageBills(L, H, house)).toEqual(l);
      let last = 0;
      for (const b of l) {
        expect(b.x - b.w / 2).toBeGreaterThanOrEqual(last - 1e-6);
        last = b.x + b.w / 2;
        for (let i = 0; i <= n; i++) expect(Math.abs(b.x - Math.min(L - 0.2, Math.max(0.2, (i * L) / n)))).toBeGreaterThanOrEqual(b.w / 2 + 0.2 - 1e-6);
        expect(b.y - b.h / 2).toBeGreaterThan(P.dado + 0.08);
        expect(b.y + b.h / 2).toBeLessThan(H - 0.6);
        expect(PICTURES.gig[b.print]).toBeDefined();
      }
    }
  });
  it('on some of the walls, and none under a low ceiling', () => {
    const with_ = walls.filter((w) => w.L > 5 && passageBills(w.L, H, w.house).length > 0).length / walls.filter((w) => w.L > 5).length;
    expect(with_).toBeGreaterThan(0.4);
    expect(with_).toBeLessThan(0.95);
    for (const { L, house } of walls) expect(passageBills(L, 2.7, house)).toEqual([]);
  });
  it('are pasted on the wall, not in it', () => {
    const { L, house } = walls.find((w) => passageBills(w.L, H, w.house).length > 2)!;
    const k = new Kit();
    k.lean = true;
    liningWall(k, L, H, house);
    const p = k.pack(false).find((q) => q.name === 'posted')!;
    for (let i = 2; i < p.position.length; i += 3) expect(p.position[i]!).toBeGreaterThan(P.thick + 0.003);
  });
});

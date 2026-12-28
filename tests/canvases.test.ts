import { describe, expect, it } from 'vitest';
import nav from '../public/assets/map/nav.json';
import { CANVASES, STRIPED, canvasOf } from '../src/map/canvases';
import type { NavShop } from '../src/map/types';

// GFX-MAP, step 376: every awning of the 837 in Soho was one of three, all striped.
const maps = [nav] as unknown as { shops: NavShop[] }[];
describe('awnings', () => {
  it('are one of the list, for every shop of both maps', () => {
    for (const n of maps) for (const s of n.shops) expect(s[6] === 0 || !!CANVASES[s[6] - 1], `${s[5]} ${s[6]}`).toBe(true);
  });
  it('are of many colours, no one of them on more than a third, and most are not striped', () => {
    for (const n of maps) {
      const count = new Map<number, number>();
      const all = n.shops.filter((s) => s[6]);
      for (const s of all) count.set(s[6], (count.get(s[6]) ?? 0) + 1);
      expect(count.size).toBeGreaterThanOrEqual(8);
      expect(Math.max(...count.values()) / all.length).toBeLessThan(1 / 3);
      expect(all.filter((s) => s[6] <= STRIPED).length / all.length).toBeLessThan(0.5);
    }
  });
  it('are the same wherever a shop of that name is', () => {
    const seen = new Map<string, number>();
    for (const n of maps) for (const s of n.shops) if (s[6]) {
      expect(s[6], s[5]!).toBe(seen.get(s[5]!) ?? s[6]);
      seen.set(s[5]!, s[6]);
    }
  });
  it('go with the board: a dark blue one has a dark blue cloth or stripe', () => {
    const c = canvasOf('NOT ON ANY LIST', 0x1f2f57);
    expect([3, ...CANVASES.map((_, i) => i + 1).filter((i) => CANVASES[i - 1]!.cloth === 0x1d2b4f)]).toContain(c);
  });
});

import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { tradeShare } from '../src/slice/dining';
import { Kit } from '../src/slice/kit';
import { shopfront, type ShopSpec } from '../src/slice/shops';

// GFX-MAP, step 467: a pub was as full at nine in the morning as at nine at night, and a sweet shop at three.
const room = (id: string, goods: string, sign: string, w = 8): Kit['people'] => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, w, { id, paint: 0x335544, accent: 0xddaa33, sign: `sg:${sign}`, goods, door: 0.5, lights: 4, riser: 0.5, depth: 5 } as unknown as ShopSpec, new Rng(3));
  return k.people;
};
const at = (people: Kit['people'], h: number): number => people.filter((p) => !p.trade || (p.party ?? 0) < tradeShare(p.trade, h)).length;

describe('whoever is in a shop', () => {
  it('drinks of an evening, and hardly of a morning; whoever serves is there all the while', () => {
    const all = Array.from({ length: 6 }, (_, i) => room('t_pub', 'pub', 'THE CROOKED CROWN', 7 + i * 0.4)).flat();
    expect(all.some((p) => p.apron && !p.trade)).toBe(true);
    expect(all.filter((p) => p.trade === 'drink').length).toBeGreaterThan(6);
    expect(at(all, 21)).toBe(all.length);
    expect(at(all, 9)).toBeLessThan(all.length * 0.6);
    expect(all.every((p) => p.trade || p.apron)).toBe(true);
  });
  it('has coffee by day and buys sweets by day', () => {
    for (const [id, goods, sign] of [['t_cafe', 'coffee', 'FLAT OUT'], ['t_sweets', 'sweets', 'SUGAR SPLINTERS']] as const) {
      const all = Array.from({ length: 8 }, (_, i) => room(id, goods, sign, 6.4 + i * 0.4)).flat();
      expect(at(all, 13), sign).toBe(all.length);
      expect(at(all, 3), sign).toBe(all.filter((p) => !p.trade).length);
      expect(all.some((p) => p.trade), sign).toBe(true);
    }
  });
  it('comes and goes a few at a time, midnight too; restaurants keep their own hours', () => {
    for (const t of ['drink', 'cafe', 'shop'] as const) for (let h = 0; h < 24; h += 0.1) expect(Math.abs(tradeShare(t, h) - tradeShare(t, (h + 0.1) % 24)), `${t} ${h}`).toBeLessThan(0.1);
    expect(room('t_restaurant', 'restaurant', 'THE LATE TABLE').some((p) => p.trade)).toBe(false);
  });
});

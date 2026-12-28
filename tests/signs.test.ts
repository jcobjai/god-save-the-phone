import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { FACES, SIGNS, signOf, wording } from '../src/map/signs';
import { HEROES, SHOP_ROWS, SHOP_TYPE_IDS, STREET_NAMES, shopName, streetType } from '../src/map/shops';
import { GRAND_FASCIAS } from '../src/map/tiles';
import { VENUE_ROWS } from '../src/map/venues';
import { Kit } from '../src/slice/kit';
import { signSheet } from '../src/slice/signSheet';
import * as THREE from 'three';

const names = [...SHOP_ROWS.map((r) => r.name), ...VENUE_ROWS.map((r) => r.name)];
const light = (c: number): number => {
  const f = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c >> 16) + 0.7152 * f((c >> 8) & 255) + 0.0722 * f(c & 255);
};
const contrast = (a: number, b: number): number => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

// GFX-MAP, step 247: every name in the town was in one of two typefaces, in its trade's one pair of colours.
describe('every shop has a sign of its own', () => {
  it('each name is lettered on purpose, and can be read', () => {
    for (const n of names) {
      expect(SIGNS[n], n).toBeDefined();
      const s = signOf(n, 0, 0, false);
      expect(contrast(s.board, s.ink), n).toBeGreaterThan(3);
      expect(FACES[s.face], n).toBeDefined();
    }
    // (Step 462: two theatres are only ever a palace's one board.)
    expect(Object.keys(SIGNS).filter((n) => !names.includes(n) && !(GRAND_FASCIAS as readonly string[]).includes(n))).toEqual([]);
  });
  it('in many hands, none of them on every corner', () => {
    const used = new Map<string, number>();
    for (const n of new Set(names)) used.set(SIGNS[n]!.face, (used.get(SIGNS[n]!.face) ?? 0) + 1);
    expect(used.size).toBeGreaterThanOrEqual(24);
    for (const [f, c] of used) expect(c / new Set(names).size, f).toBeLessThan(0.09);
  });
  it('two of one trade share neither the letters nor the colours', () => {
    for (const t of SHOP_TYPE_IDS) {
      const own = SHOP_ROWS.filter((r) => r.type === t).map((r) => SIGNS[r.name]!);
      expect(new Set(own.map((s) => s.face)).size, t).toBe(own.length);
      expect(new Set(own.map((s) => `${s.board},${s.ink}`)).size, t).toBe(own.length);
    }
  });
  it('along a street next-door shops seldom have the same letters', () => {
    const r = new Rng(11);
    let [same, all] = [0, 0];
    for (const street of STREET_NAMES) {
      let last = '';
      for (let i = 0; i < 200; i++) {
        const t = streetType(street, r.next());
        const own = SHOP_ROWS.filter((q) => q.type === t);
        const f = SIGNS[own[shopName(t, street, r.next(), r.int(97))]!.name]!.face;
        if (f === last) same++;
        all++;
        last = f;
      }
    }
    expect(same / all).toBeLessThan(0.15);
  });
  it('a name nobody chose for has the colours it came with, and always the same letters', () => {
    const a = signOf('THE WONDERFUL LOST PROPERTY', 0x112233, 0xffeedd, true);
    expect([a.board, a.ink]).toEqual([0x112233, 0xffeedd]);
    expect(signOf('THE WONDERFUL LOST PROPERTY', 0x112233, 0xffeedd, true)).toEqual(a);
    expect(FACES[a.face]!.feet).toBe(true);
  });
  it('some are not shouted', () => {
    expect(wording('THE GILDED FORK', 'title')).toBe('The Gilded Fork');
    expect(wording('GILT & CO.', 'title')).toBe('Gilt & Co.');
    expect(wording('B-SIDE', 'title')).toBe('B-Side');
    expect(wording('CRUMB OF COMFORT', 'title')).toBe('Crumb of Comfort');
    expect(wording('NOW ONLY AN APP', 'title')).toBe('Now Only an App');
    expect(wording('LASTS A WASH', 'title')).toBe('Lasts a Wash');
    expect(wording("LAST YEAR'S MODEL", 'title')).toBe("Last Year's Model");
    expect(wording('PIXEL & PLUG', 'lower')).toBe('pixel & plug');
    expect(wording('TO LET', 'caps')).toBe('TO LET');
  });
});

// D-032 (Leo, 22 December): some shops say outright what they are. Not all: a joke on every door is a joke on none.
describe('some shops own up', () => {
  const HONEST = ['MOSTLY VAPES', 'NOT A CANDY SHOP', 'SWEETS, ALLEGEDLY', 'NO PRICES SHOWN', 'PREVIOUSLY YOURS', 'NO RECEIPT CYCLES', 'MORE CANDY SOON', 'STILL CLOSING DOWN', 'BY NO APPOINTMENT', 'MADE ELSEWHERE', 'BREAKFAST EXTRA', 'BEHIND A PILLAR', 'MILK, FOUR POUNDS', 'SIX POUNDS FORTY', 'LAPTOPS TOLERATED', 'SMALL PLATES', 'TRIANGLES ONLY', 'THE FORMER PUB', 'NO SIGN OUTSIDE', 'YOUR MONEY, OURS', 'NOW ONLY AN APP', 'MONEY, FRAMED', 'THE APOLOGY', 'THE SAME JUMPER', 'LASTS A WASH', 'MAINLY FOR SOFAS', "LAST YEAR'S MODEL", 'YOU LOOKED FINE', 'MOSTLY SHAMPOO', 'SPELL IT FIRST'];
  it('the thirty Leo chose, each on one kind of shop', () => {
    for (const n of HONEST) expect(names.filter((m) => m === n), n).toHaveLength(1);
  });
  it('and the names the streets are to be remembered by are left alone', () => {
    for (const h of HEROES) expect(HONEST).not.toContain(h.name);
  });
  it('and each is up somewhere in Soho, where the ride begins', () => {
    const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as { shops: [number, number, number, number, string, string, number][]; venues: { name: string }[] };
    const up = new Set([...nav.shops.map((s) => s[5]), ...nav.venues.map((v) => v.name)]);
    expect(HONEST.filter((n) => !up.has(n))).toEqual([]);
  });
  it('no name is on two kinds of shop, for a front is read back by its name', () => {
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('a sign is not pulled wide by a wide shop', () => {
  const built = (w: number, h: number, span: number): { u0: number; u1: number; x0: number; x1: number }[] => {
    const k = new Kit();
    signSheet(k, 'sg:X', 0, 0, 0, w, h, span);
    const out: { u0: number; u1: number; x0: number; x1: number }[] = [];
    k.build({ get: () => new THREE.MeshBasicMaterial(), has: () => true } as unknown as Map<string, THREE.Material>).traverse((o) => {
      const g = (o as THREE.Mesh).geometry;
      if (!g) return;
      const [p, u] = [g.getAttribute('position'), g.getAttribute('uv')];
      const at = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i);
      for (let i = 0; i < at.length; i += 6) {
        const q = at.slice(i, i + 6);
        out.push({ u0: Math.min(...q.map((j) => u.getX(j))), u1: Math.max(...q.map((j) => u.getX(j))), x0: Math.min(...q.map((j) => p.getX(j))), x1: Math.max(...q.map((j) => p.getX(j))) });
      }
    });
    return out.sort((a, b) => a.x0 - b.x0);
  };
  const letters = (l: ReturnType<typeof built>) => l.find((q) => q.u0 < 0.45 && q.u1 > 0.55)!;
  /** How many times as wide as it was drawn (the picture is ten times as wide as high). */
  const pulled = (w: number, h: number, span: number): number => {
    const q = letters(built(w, h, span));
    return (q.x1 - q.x0) / (q.u1 - q.u0) / (h * 10);
  };
  it('on a wide one the board goes on and the letters do not', () => {
    expect(pulled(14, 0.56, 0.6)).toBeCloseTo(1, 2);
    const l = built(14, 0.56, 0.6);
    expect(l[0]!.x0).toBeCloseTo(-7, 3);
    expect(l.at(-1)!.x1).toBeCloseTo(7, 3);
  });
  it('on a narrow one the empty ends are left off', () => {
    expect(pulled(3.2, 0.56, 0.4)).toBeCloseTo(1, 2);
  });
  it('only a name longer than its shop is squeezed, and never cut', () => {
    const q = letters(built(2.4, 0.56, 0.8));
    expect(q.u1 - q.u0).toBeGreaterThanOrEqual(0.8);
    expect(pulled(2.4, 0.56, 0.8)).toBeLessThan(1);
  });
});

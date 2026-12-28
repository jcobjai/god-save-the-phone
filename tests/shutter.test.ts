import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SHUTTERS } from '../src/config';
import { Rng } from '../src/core/rng';
import { shopType } from '../src/map/shops';
import { building, type Building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { planFor } from '../src/slice/merge';
import { leaving, shutterDown, shutterOf, shutter, shutterStuff, toBar } from '../src/slice/shutter';

// GFX-MAP, step 411: every shop stood lit and open at three in the morning.
const spec = (id: string, sign: string, goods: string): Building => ({
  a: [0, 0], b: [7, 0], h: 13, wall: 'brickStock', wallColor: 0xffffff, bays: 4, storeys: 2, winW: 1.1,
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a, guard: true },
  trim: 'portland', trimColor: 0xe2dac8, top: 'dentil', bands: true, boxes: true, caps: [true, false],
  shop: { id, paint: 0x335544, accent: 0xddaa33, sign, goods, door: 0.5, lights: 4, riser: 0.5 },
}) as unknown as Building;
const made = (id: string, sign: string, goods: string): Map<string, Float32Array> => {
  const k = new Kit();
  k.lean = true;
  building(k, 7, spec(id, sign, goods), new Rng(3));
  return new Map(k.pack(false).map((p) => [p.name, p.position]));
};
const names = Array.from({ length: 200 }, (_, i) => `sg:SHOP ${i}`);
const of = (kind: 'solid' | 'grille' | null, id = 't_books'): string => names.find((n) => (shutterOf({ id, sign: n })?.kind ?? null) === kind)!;

describe('shutters (step 411)', () => {
  it('are up all day, down all night, and roll between the two', () => {
    const [shut, open] = SHUTTERS.hours;
    for (const h of [open + SHUTTERS.takes, 9, 13, 17, 20, shut]) expect(shutterDown(h), `${h}`).toBeCloseTo(0);
    for (const h of [shut + SHUTTERS.takes, 23.9, 0, 3, open - 0.01]) expect(shutterDown(h), `${h}`).toBeCloseTo(1, 1);
    expect(shutterDown(shut + SHUTTERS.takes / 2)).toBeCloseTo(0.5);
    expect(shutterDown(open + SHUTTERS.takes / 2)).toBeCloseTo(0.5);
  });
  it('are for some of the shops that keep day hours, never for who trades at night', () => {
    const n = names.filter((s) => shutterOf({ id: 't_books', sign: s })).length;
    expect(n).toBeGreaterThan(60);
    expect(n).toBeLessThan(180);
    for (const t of ['pub', 'bar', 'restaurant', 'theatre', 'takeaway', 'hotel', 'corner']) expect(names.some((s) => shutterOf({ id: `t_${t}`, sign: s }))).toBe(false);
  });
  it('send everybody in the shop home, and nobody in one that has none (step 424)', () => {
    const who = (id: string, sign: string, goods: string): boolean[] => { const k = new Kit(); k.lean = true; building(k, 7, spec(id, sign, goods), new Rng(3)); return k.standing().map((p) => p.day === true); };
    for (const kind of ['solid', 'grille'] as const) {
      const all = who('t_coffee', of(kind, 't_coffee'), 'coffee');
      expect(all.length).toBeGreaterThan(0);
      expect(all.every(Boolean)).toBe(true);
    }
    const none = who('t_coffee', of(null, 't_coffee'), 'coffee');
    expect(none.length).toBeGreaterThan(0);
    expect(none.some(Boolean)).toBe(false);
    const at = (x: number, z: number): { at: number[]; day?: boolean } => ({ at: Object.assign(new Array(16).fill(0), { 12: x, 14: z }) });
    const rows = [[0, 0, 6, 0, 'coffee', of('grille', 't_coffee').slice(3)], [6, 0, 12, 0, 'pub', 'THE CROOKED CROWN']] as [number, number, number, number, string, string][];
    expect(leaving([at(3, 1.5), at(9, 1.5), at(3, 9)], rows).map((q) => q.day === true)).toEqual([true, false, false]);
  });
  it('cover the glass and the door from pier to pier, in front of the joinery', () => {
    const p = made('t_books', of('solid'), 'books').get('shutter')!;
    const at = (i: number): number[] => Array.from({ length: p.length / 3 }, (_, n) => p[n * 3 + i]!);
    expect(Math.min(...at(0))).toBeLessThan(0.4);
    expect(Math.max(...at(0))).toBeGreaterThan(6.6);
    expect(Math.min(...at(1))).toBeLessThan(0.1);
    expect(Math.max(...at(1))).toBeGreaterThan(2.9);
    expect(Math.min(...at(2))).toBeGreaterThan(0.18);
    expect(made('t_books', of(null), 'books').has('shutter')).toBe(false);
  });
  it('keep the light in, unless they are a grille', () => {
    const [solid, grille] = [made('t_books', of('solid'), 'books'), made('t_books', of('grille'), 'books')];
    expect([solid.has('spillDay'), grille.has('spillDay')]).toEqual([true, true]);
    // Step 466: a shut shop stood lit as if open behind its grille; the lamps go off, and a little is left on for the night.
    expect([solid.has('lightsOut'), grille.has('lightsOut'), made('t_books', of(null), 'books').has('lightsOut')]).toEqual([false, true, false]);
    const [bars, dim] = [grille.get('shutter')!, grille.get('lightsOut')!];
    expect(Math.max(...dim.filter((_, i) => i % 3 === 2))).toBeLessThan(Math.min(...bars.filter((_, i) => i % 3 === 2)));
    const m = shutterStuff();
    m.set(0, 1);
    expect(m.lightsOut.visible).toBe(false);
    m.set(1, 1);
    expect(m.lightsOut.visible).toBe(true);
    expect(m.lightsOut.color.g).toBeCloseTo(SHUTTERS.left);
  });
  it('have a material of their own, not drawn at all by day', () => {
    const m = shutterStuff();
    expect(m.material.visible).toBe(false);
    m.set(0.4, 1);
    expect(m.material.visible).toBe(true);
    m.set(1e-9, 1);
    expect(m.material.visible).toBe(false);
    expect(planFor(new Map([['shutter', m.material]])).plan.size).toBe(0);
  });
});

// Step 465: laid in courses like bricks, a grille before a lit white shop was a wall of white glazed bricks.
describe('a grille', () => {
  const at = (x: number, up: number): number => {
    const s = toBar.replace(/vShut\.x/g, 'x');
    return new Function('x', 'up', `const { abs, fract, min } = this; return ${s};`).call({ abs: Math.abs, min: Math.min, fract: (v: number) => v - Math.floor(v) }, x, up);
  };
  const row = (f: (t: number) => number): number[] => Array.from({ length: 400 }, (_, i) => f(i * 0.005));
  it('is bars that cross aslant: no line of it runs along, and none straight up', () => {
    for (let y = 0; y < 1; y += 0.01) expect(Math.max(...row((t) => at(1000 + t, y))), `${y}`).toBeGreaterThan(0.2);
    for (let x = 0; x < 1; x += 0.01) expect(Math.max(...row((t) => at(1000 + x, t))), `${x}`).toBeGreaterThan(0.2);
  });
  it('and most of it is open', () => {
    let open = 0;
    for (let x = 0; x < 1; x += 0.01) for (let y = 0; y < 1; y += 0.01) if (at(1000 + x, y) > SHUTTERS.lattice.bar) open++;
    expect(open / 10000).toBeGreaterThan(0.6);
    expect(open / 10000).toBeLessThan(0.85);
  });
});

// Step 469: a street of shut shops was one plain sheet after another.
describe('what is painted on the solid ones', () => {
  const uvs = (sign: string, w = 7): number[] => {
    const k = new Kit();
    shutter(k, 0.34, 0.34 + w, 3.02, { id: 't_books', sign });
    const g = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shutter')?.[0];
    return g ? Array.from(g.getAttribute('uv').array).filter((_, i) => i % 2 === 0) : [];
  };
  const names = Array.from({ length: 400 }, (_, i) => `sg:SHOP ${i}`);
  const solid = names.filter((n) => shutterOf({ id: 't_books', sign: n })?.kind === 'solid');
  const kind = (u: number[]): number => Math.round((Math.min(...u) + Math.max(...u)) / 2 / 100) + 0;
  it('is about its middle, of every kind there is, and on some there is nothing', () => {
    const kinds = solid.map((n) => kind(uvs(n)));
    for (let i = 0; i <= SHUTTERS.murals.kinds; i++) expect(kinds.filter((q) => q === i).length, `${i}`).toBeGreaterThan(2);
    for (const n of solid) {
      const u = uvs(n);
      if (kind(u)) expect((Math.min(...u) + Math.max(...u)) / 2).toBeCloseTo(kind(u) * 100, 3);
      expect(Math.max(...u)).toBeLessThan(900);
    }
  });
  it('and never on one too narrow for it', () => {
    for (const n of solid) expect(kind(uvs(n, 2))).toBe(0);
  });
});

// Step 627: a sheet with nothing painted on it was one flat colour from pier to pier, and the same for every shop.
it('no two shops\' plain sheets are worn in the same places', () => {
  const plain = SHUTTERS.types.flatMap((t) => shopType(t as Parameters<typeof shopType>[0]).names.map((n) => ({ id: `t_${t}`, sign: `sg:${n}` }))).filter((q) => shutterOf(q)?.kind === 'solid');
  const from = plain.map((q) => {
    const k = new Kit();
    shutter(k, 0, 5, 3, q);
    const uv = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shutter')![0]!.getAttribute('uv');
    return Math.min(...Array.from({ length: uv.count }, (_, i) => uv.getX(i)));
  }).filter((x) => x < 50);
  expect(from.length).toBeGreaterThan(5);
  expect(new Set(from.map((x) => x.toFixed(1))).size).toBeGreaterThan(from.length * 0.8);
  for (const x of from) expect(x > -49 && x + 12 < 49).toBe(true);
});

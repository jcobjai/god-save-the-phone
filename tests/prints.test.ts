import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { SHOWS } from '../src/slice/playhouse';
import { PICTURES, SHEET, print } from '../src/slice/prints';
import { building } from '../src/slice/front';
import { shell } from '../src/slice/shell';
import type { Building } from '../src/slice/front';

// GFX-MAP, step 399: the bills in a theatre's foyer were a square with a hexagon on it, and a restaurant's pictures two blocks of colour.
const flat = (f: (k: Kit) => void): { pos: Float32Array; uv: ArrayLike<number>; n: number } | null => {
  const k = new Kit();
  f(k);
  const p = k.pack(false).find((q) => q.name === 'prints');
  return p ? { pos: p.position, uv: p.uv, n: p.position.length / 18 } : null;
};

const spec = (goods: string): Building => ({
  a: [0, 0], b: [7, 0], h: 13, wall: 'brickStock', wallColor: 0xffffff, bays: 4, storeys: 2, winW: 1.1,
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a, guard: true },
  trim: 'portland', trimColor: 0xe2dac8, top: 'dentil', bands: true, boxes: true, caps: [true, false],
  shop: { id: 't', paint: 0x335544, accent: 0xddaa33, sign: 'sg:TEST', goods, door: 0.5, lights: 4, riser: 0.5 },
}) as unknown as Building;

describe('what is printed and painted on one sheet (step 399)', () => {
  it('has a bill for every show and eight pictures, none over another nor off the sheet', () => {
    expect(PICTURES.bill.length).toBe(SHOWS.length);
    expect([PICTURES.tall.length, PICTURES.wide.length]).toEqual([4, 4]);
    const all = Object.values(PICTURES).flat();
    all.forEach((a, i) => {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= SHEET.w && a.y + a.h <= SHEET.h).toBe(true);
      all.slice(i + 1).forEach((b) => expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true));
    });
  });

  it('is cut to its frame, never stretched, and faces the room', () => {
    for (const [kind, w, h] of [['tall', 0.5, 0.68], ['wide', 0.72, 0.52], ['tall', 0.6, 0.6], ['wide', 1.2, 0.5]] as const) {
      const p = flat((k) => print(k, kind, 1, 0, 1.5, 0, w, h, 0, 1))!;
      expect(p.n).toBe(1);
      const span = (a: ArrayLike<number>, step: number, o: number): number => { const l = Array.from({ length: a.length / step }, (_, i) => a[i * step + o]!); return Math.max(...l) - Math.min(...l); };
      expect((span(p.uv, 2, 0) * SHEET.w) / (span(p.uv, 2, 1) * SHEET.h)).toBeCloseTo(w / h, 2);
      const [a, b, c] = [0, 1, 2].map((i) => [0, 1, 2].map((q) => p.pos[i * 3 + q]!));
      expect((b![0]! - a![0]!) * (c![1]! - a![1]!) - (b![1]! - a![1]!) * (c![0]! - a![0]!)).toBeGreaterThan(0);
    }
  });

  // (Step 664: a restaurant's are drawn as they are hung, tests/framed.test.ts.)
  it('hangs in hotels, banks and where one lunches', () => {
    for (const goods of ['lunch', 'hotel', 'bank'] as const) expect(flat((k) => shell(k, { x0: 1, x1: 6, f0: 1, f1: 6, depth: 4, open: [false, false] }, goods, 0xd8d0c0, 0x8a7a64, 3))?.n).toBeGreaterThan(1);
  });

  it('and over the counters of cafes and takeaways, a different board each', () => {
    for (const [goods, kind] of [['coffee', 'slate'], ['fryer', 'dishes'], ['steamers', 'bowls']] as const) {
      const b = spec(goods);
      const p = flat((k) => building(k, 7, b, new Rng(3)))!;
      const row = PICTURES[kind];
      const seen = new Set<number>();
      for (let i = 0; i < p.n; i++) {
        const [u, v] = [0, 1].map((o) => Array.from({ length: 6 }, (_, q) => p.uv[(i * 6 + q) * 2 + o]!).reduce((s, x) => s + x, 0) / 6);
        const at = row.findIndex((r) => u! * SHEET.w > r.x && u! * SHEET.w < r.x + r.w && (1 - v!) * SHEET.h > r.y && (1 - v!) * SHEET.h < r.y + r.h);
        if (at >= 0) seen.add(at);
      }
      expect(seen.size, goods).toBeGreaterThan(2);
    }
  });

  it('and on record sleeves, a tattooist\'s walls and in bars; books by their covers, a pub\'s old pictures; and what a looking glass shows (steps 403, 404, 406, 407)', () => {
    for (const [goods, kind, least] of [['records', 'sleeve', 12], ['tattoo', 'flash', 6], ['bar', 'gig', 3], ['books', 'cover', 6], ['pub', 'old', 2], ['pub', 'chalk', 1], ['barber', 'glass', 1], ['rails', 'long', 1], ['tailor', 'long', 1], ['beauty', 'glass', 1], ['theatre', 'times', 1], ['glasses', 'glass', 1]] as const) {
      const b = spec(goods);
      const p = flat((k) => building(k, 7, b, new Rng(3)))!;
      const seen = new Set<number>();
      for (let i = 0; i < p.n; i++) {
        const [u, v] = [0, 1].map((o) => Array.from({ length: 6 }, (_, q) => p.uv[(i * 6 + q) * 2 + o]!).reduce((s, x) => s + x, 0) / 6);
        seen.add(PICTURES[kind].findIndex((r) => u! * SHEET.w > r.x && u! * SHEET.w < r.x + r.w && (1 - v!) * SHEET.h > r.y && (1 - v!) * SHEET.h < r.y + r.h));
      }
      seen.delete(-1);
      expect(seen.size, goods).toBeGreaterThanOrEqual(least);
    }
  });

  it('and in a foyer, not all of one show', () => {
    const b = spec('theatre');
    const p = flat((k) => building(k, 7, b, new Rng(3)))!;
    expect(p.n).toBeGreaterThan(3);
    const us = new Set(Array.from({ length: p.n }, (_, i) => Math.round(p.uv[i * 12]! * 100)));
    expect(us.size).toBeGreaterThan(2);
  });
});

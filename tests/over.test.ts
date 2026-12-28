import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { besideOver, overhead, spansOver } from '../src/slice/over';
import { splayOf } from '../src/slice/splay';

// Step 261: a building that goes over a passage: its upper floors run on across the mouth, its ground floor does not.
// The rebuilt front stopped with the ground floor, and took the old wall over the mouth away with it: one saw into the house.
type W = Parameters<typeof spansOver>[0][number];
const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): W => ({ ring: [x0, z0, x1, z0, x1, z1, x0, z1], y0, y1 });
// Two shops with a passage 3 m wide between them, and one house over all of it; the street is at z > 10.
const town = [box(0, 0, 10, 10, 0, 4.4), box(13, 0, 20, 10, 0, 4.4), box(0, 0, 20, 10, 4.4, 12)];
const O = GFX.over;

describe('what goes over a passage', () => {
  it('is found at both of its mouths, facing out, and nowhere else', () => {
    const s = spansOver(town, O);
    expect(s).toHaveLength(2);
    for (const q of s) {
      const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
      expect(L).toBeCloseTo(3, 0);
      expect(q.top).toBe(12);
      const out = (q.b[0] - q.a[0]) / L; // z of the way it faces
      expect(Math.sign(out)).toBe(q.a[1] > 5 ? 1 : -1);
    }
  });
  it('not where another building stands against it', () => {
    expect(spansOver([...town, box(5, 10, 18, 20, 0, 12)], O)).toHaveLength(1);
    // A low one leaves it in the open.
    expect(spansOver([...town, box(5, 10, 18, 20, 0, 3)], O)).toHaveLength(2);
  });
  it('carries on the front beside it, of the same height and on the same line, and meets it', () => {
    const s = spansOver(town, O).find((q) => q.a[1] > 5)!;
    const f = (a: [number, number], b: [number, number], h: number) => ({ a, b, h, party: false, podium: false });
    const beside = f([0, 10], [10, 10], 12);
    const found = besideOver(s, [f([10, 10], [10, 0], 12), f([0, 10], [10, 10], 20), beside], O)!;
    expect(found.mate).toBe(beside);
    expect(found.a[0]).toBeCloseTo(10, 5);
    expect(found.b[0]).toBeCloseTo(13, 0);
    // Failing that one of another height, where it stands; and nothing at all if nothing is near.
    const tall = f([0, 10], [9.4, 10], 20);
    expect(besideOver(s, [tall], O)!.mate).toBe(tall);
    expect(besideOver(s, [tall], O)!.a[0]).toBeCloseTo(10, 0);
    expect(besideOver(s, [f([0, 10], [2, 10], 12)], O)).toBeNull();
  });
  it('goes round a bend: what turns away from the front it meets is a slice of it all the same', () => {
    const f = (a: [number, number], b: [number, number], h = 12) => ({ a, b, h, party: false, podium: false });
    const bent = { a: [3, 0] as [number, number], b: [5, 2] as [number, number], top: 12, ring: [] };
    const front = f([-5, 0], [3.1, 0]);
    const got = besideOver(bent, [front], O)!;
    expect(got.mate).toBe(front);
    expect(got.a).toEqual([3, 0]);
    // One in line comes first.
    const line = f([5, 2], [9, 6]);
    expect(besideOver(bent, [front, line], O)!.mate).toBe(line);
  });
  it('knows where there is a house overhead and none on the ground', () => {
    const under = overhead(town, O);
    expect(under(11.5, 5)).toBe(true);
    expect(under(5, 5)).toBe(false);
    expect(under(11.5, 12)).toBe(false);
  });
  it('is built from over the mouth to the roof, and nothing in the mouth', () => {
    const w = 3;
    const mate = { a: [0, 10], b: [10, 10], h: 12, wall: 'brickStock', wallColor: 0xffffff, bays: 4, storeys: 2, win: { dress: 'flat', panes: [2, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff }, winW: 1.1, trim: 'portland', trimColor: 0xffffff, top: 'dentil', shop: { id: 'x', paint: 1, accent: 2, sign: 'sg:X', goods: 'books', door: 0.5, lights: 3, riser: 0.5 } } as never;
    const spec = { ...splayOf(mate, [10, 10], [13, 10], w), above: O.foot };
    const k = new Kit();
    k.lean = true;
    building(k, w, spec, new Rng(1));
    let [lo, hi, tris] = [9, 0, 0];
    // No ceiling of its own: the passage has one.

    for (const p of k.pack(false)) {
      const at = p.position;
      for (let i = 1; i < at.length; i += 3) [lo, hi] = [Math.min(lo, at[i]!), Math.max(hi, at[i]!)];
      tris += at.length / 9;
      expect(p.name).not.toBe('sg:X');
    }
    expect(lo).toBeGreaterThan(O.foot - 0.3);
    expect(hi).toBeGreaterThan(11);
    expect(tris).toBeGreaterThan(20);
  });
  for (const [stage, least] of [['', 60]] as const) {
    const C = `public/assets/map/${stage}collision.json`;
    it.skipIf(!existsSync(C))(`there are such mouths on the map ${stage}`, () => {
      const s = spansOver((JSON.parse(readFileSync(C, 'utf8')) as { walls: W[] }).walls, O);
      expect(s.length).toBeGreaterThan(least);
      for (const q of s) expect(Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1])).toBeGreaterThanOrEqual(O.least);
    });
  }
});

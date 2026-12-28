import { describe, expect, it } from 'vitest';
import { bays, beams, covered, hips, linedEnds, type Lining, linings, spans, stoodBefore } from '../src/slice/lining';

// GFX-MAP, step 308: a house over a passage 4 m wide along z: two low parts and a high part over both.
const box = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x1, z0, x1, z1, x0, z1];
const west = { ring: box(-10, 0, -2, 12), y0: 0, y1: 4.4 };
const east = { ring: box(2, 0, 10, 12), y0: 0, y1: 4.4 };
const over = { ring: box(-10, 0, 10, 12), y0: 4.4, y1: 14 };
const O = { from: 2.5, to: 7 };

describe('the lining of a passage (step 308)', () => {
  it('is on both its walls, from mouth to mouth, and nowhere else', () => {
    const l = linings([west, east, over], O, () => false);
    expect(l.length).toBe(2);
    for (const q of l) {
      expect(Math.abs(q.a[0])).toBeCloseTo(2, 5);
      expect(Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1])).toBeGreaterThan(11.5);
      // The open side is at (-dz, dx) of a -> b.
      expect(Math.sign(-(q.b[1] - q.a[1]))).toBe(-Math.sign(q.a[0]));
    }
  });
  it('stops where another building stands before the wall, and where a front is built', () => {
    const l = linings([west, east, over, { ring: box(-3, 6, -1.5, 12), y0: 0, y1: 9 }], O, (x, z) => x > 0 && z < 4);
    const w = l.filter((q) => Math.abs(q.a[0] + 2) < 0.01 && Math.abs(q.b[0] + 2) < 0.01);
    expect(w.length).toBe(1);
    expect(Math.max(w[0]!.a[1], w[0]!.b[1])).toBeLessThan(6.3);
    const e = l.filter((q) => Math.abs(q.a[0] - 2) < 0.01);
    expect(Math.min(...e.flatMap((q) => [q.a[1], q.b[1]]))).toBeGreaterThan(3.7);
  });
  it('knows a wall that is under a house for all its length and height', () => {
    const under = covered([west, east, over], O);
    expect(under([-2, 12], [-2, 0], 14)).toBe(true);
    expect(under([-2, 12], [-2, 0], 20)).toBe(false);
    expect(under([-2, 0], [-10, 0], 14)).toBe(false);
  });
  it('takes away an old wall that is just before it, or on it, but not one that goes on past its end or is behind', () => {
    const w = { a: [-2, 12] as const, b: [-2, 0] as const, house: 1 };
    const tri = (x: number, z0: number, z1: number) => [[x, 0, z0], [x, 3.5, z0], [x, 0, z1]] as const;
    expect(stoodBefore([{ l: w, top: 3.64 }], tri(-1.8, 2, 9))).toBe(true);
    expect(stoodBefore([{ l: w, top: 3.64 }], tri(-2, 0, 12))).toBe(true);
    expect(stoodBefore([{ l: w, top: 3.64 }], tri(-1.8, -3, 9))).toBe(false);
    expect(stoodBefore([{ l: w, top: 3.64 }], tri(-2.6, 2, 9))).toBe(false);
    expect(stoodBefore([{ l: w, top: 3.64 }, { l: { a: [-1.9, 0], b: [-1.9, -8], house: 2 }, top: 3.64 }], tri(-1.8, -3, 9))).toBe(true);
    expect(stoodBefore([{ l: w, top: 3.64 }], [[-1.8, 3.6, 2], [-1.8, 9, 2], [-1.8, 3.6, 9]])).toBe(false);
  });
  // Step 356: whole shopfronts beside a passage were gone from afar: the front counted as well as the lining it goes on from.
  it('stands in only for a wall that is for the greater part before it, whatever goes on from it', () => {
    const w = { a: [-2, 12] as const, b: [-2, 0] as const, house: 1 };
    const shop = { a: [-2, 0] as const, b: [-2, -8] as const, house: 1 };
    const wall = (from: number, to: number) => [[-1.98, 0, from], [-1.98, 3, from], [-1.98, 0, to]] as const;
    const lay = [{ l: w, top: 3.64 }, { l: shop, top: 3.64 }];
    expect(stoodBefore(lay, wall(-7, -0.5))).toBe(false);
    expect(stoodBefore(lay, wall(-6, 2))).toBe(false);
    expect(stoodBefore(lay, wall(-2, 6))).toBe(true);
    // Nor does one that only meets it at the corner.
    const round = { a: [-2, 0] as const, b: [-10, 0] as const, house: 1 };
    expect(stoodBefore([{ l: w, top: 3.64 }, { l: round, top: 3.64 }], [[-2.1, 0, -0.02], [-2.1, 3, -0.02], [-8, 0, -0.02]])).toBe(false);
  });
  it('has beams across from wall to wall', () => {
    const inside = (x: number, z: number): boolean => Math.abs(x) > 2 && Math.abs(x) < 10 && z > 0 && z < 12;
    const b = beams(linings([west, east, over], O, () => false), inside, 2.6, 6);
    expect(b.length).toBeGreaterThanOrEqual(3);
    expect(b.length).toBeLessThanOrEqual(5);
    for (const q of b) expect(Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1])).toBeCloseTo(4, 0);
  });
  it('has a ceiling between them that meets half way, with no gap and no lap (step 336)', () => {
    const inside = (x: number, z: number): boolean => Math.abs(x) > 2 && Math.abs(x) < 10 && z > 0 && z < 12;
    const b = beams(linings([west, east, over], O, () => false), inside, 2.6, 6);
    const reach = bays(b, 2.6)
      .map(([out, back], i) => {
        const way = Math.sign(b[i]!.b[0] - b[i]!.a[0]);
        const z = b[i]!.a[1];
        return way > 0 ? [z - back, z + out] : [z - out, z + back];
      })
      .sort((p, q) => p[0]! - q[0]!);
    for (let i = 1; i < reach.length; i++) expect(reach[i]![0]).toBeCloseTo(reach[i - 1]![1]!, 5);
    expect(reach[0]![0]).toBeLessThan(0.4);
    expect(reach.at(-1)![1]).toBeGreaterThan(11.6);
  });
  it('and stops at the mouth, however slanting', () => {
    expect(spans(0, 4, 0.5, (x) => x < 2.2)).toEqual([[0, 2]]);
    expect(spans(0, 4, 0.5, (x) => x < 1.2 || x > 2.8)).toEqual([[0, 1], [3, 4]]);
    expect(spans(0, 4, 0.5, () => false)).toEqual([]);
  });
});

// Step 341: the end wall of the front beside a passage came out through the tiles, a degree or two askew.
describe('a front whose side is the wall of a passage', () => {
  // A front along the south side of a house at 0..10, its street to the south; the passage goes north from its east end.
  const f = { a: [0, 0], b: [10, 0] } as const;
  const on = (...l: [number, number, number, number][]): Lining[] => l.map(([ax, az, bx, bz]) => ({ a: [ax, az], b: [bx, bz], house: 1 }));
  it('leaves that end to the lining', () => {
    expect(linedEnds(f, on([10.1, 0, 10.3, -8]))).toEqual([false, true]);
    expect(linedEnds(f, on([0, -8, 0, 0]))).toEqual([true, false]);
  });
  it('and keeps it where the lining goes on in the same line, stands before it or is somewhere else', () => {
    expect(linedEnds(f, on([10, 0, 18, 0], [10, 0, 10, 8], [14, 0, 14, -8]))).toEqual([false, false]);
  });
});

// GFX-MAP, step 349: a way under a house only a step or two long had walls and no ceiling at all.
describe('a short way through', () => {
  const wall = (l: number) => [{ a: [0, 0], b: [l, 0], house: 1 }, { a: [l, 3], b: [0, 3], house: 2 }] as const;
  const inside = (_: number, z: number): boolean => z > 3 || z < 0;
  it('has one beam, which carries its ceiling to both ends', () => {
    const got = beams(wall(2.5), inside, 2.6, 7);
    expect(got.length).toBe(1);
    expect(got[0]!.a[0]).toBeCloseTo(1.25);
    expect(bays(got, 2.6)[0]).toEqual([1.3, 1.3]);
  });
  it('has none when it is no more than a doorway', () => expect(beams(wall(0.9), inside, 2.6, 7)).toEqual([]));
});

// GFX-MAP, step 350: where a passage turns, the joists of the beam before the corner ran on through those of the beam after it.
describe('the corner of a passage', () => {
  const west = { a: [0, 0], b: [0, 3], house: 1 } as const; // a beam across a way along x
  const south = { a: [3, 6], b: [6, 6], house: 1 } as const; // and one across a way along z, round the corner
  const inside = (x: number, z: number): boolean => !((x < 6 && z > 0 && z < 3 && x > -9) || (x > 3 && x < 6 && z > 0 && z < 9));
  it('has a beam from corner to corner between the two', () => {
    const got = hips([west, south], inside, 2.6);
    expect(got.length).toBe(1);
    const ends = [got[0]!.a, got[0]!.b].sort((p, q) => p[0] - q[0]);
    expect(Math.hypot(ends[0]![0] - 3, ends[0]![1] - 3)).toBeLessThan(0.3);
    expect(Math.hypot(ends[1]![0] - 6, ends[1]![1])).toBeLessThan(0.3);
  });
  it('and none where the way goes straight on', () => expect(hips([west, { a: [2.6, 0], b: [2.6, 3], house: 1 }], inside, 2.6)).toEqual([]));
});

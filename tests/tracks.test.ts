import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import type { NavGraph, RoadEdge } from '../src/map/types';
import { TRACK_SUM, trackField, turnsAt } from '../src/render/tracks';
import { NAV } from './harness';
import { sum } from './sums';

// GFX-MAP, step 141: the tar was the same all over; wheels dry and polish two lines to a lane.
const K = GFX.tracks;
const worn = sum(['d', 'lane'], TRACK_SUM);
const edge = (a: number, b: number, points: [number, number][], width: number, oneway = false): RoadEdge => ({ a, b, points, width, oneway, name: 'x', class: 'tertiary' });
const graph = (nodes: [number, number][], edges: RoadEdge[]): NavGraph<RoadEdge> => ({ nodes, edges }) as unknown as NavGraph<RoadEdge>;
const box = { minX: -60, maxX: 60, minZ: -40, maxZ: 40 };

describe('where wheels run', () => {
  it('is two lines to a lane, half a car apart from its middle, and neither at the kerb nor between them', () => {
    for (const x of [1.75 - K.half, 1.75 + K.half]) expect(worn(x, 3.5)).toBeGreaterThan(0.95);
    for (const x of [0, 1.75, 3.5]) expect(worn(x, 3.5)).toBeLessThan(0.1);
  });
  const g = graph([[-50, 0], [0, 0], [50, 0], [0, 38], [0, -38]], [edge(0, 1, [[-50, 0], [0, 0]], 7), edge(1, 2, [[0, 0], [50, 0]], 7), edge(1, 3, [[0, 0], [0, 38]], 4, true), edge(1, 4, [[0, 0], [0, -38]], 7)]);
  const f = trackField(g, box);
  it('follows the street: how far from its middle, how wide a lane is, and how much', () => {
    for (const [z, x] of [[1.2, -30], [-2.5, -30], [3, 35]] as const) {
      const at = f.at(x, z);
      expect(at.d).toBeCloseTo(Math.abs(z), 0);
      expect(Math.abs(at.d - Math.abs(z))).toBeLessThan(0.1);
      expect(at.lane).toBeCloseTo(3.5, 1);
      expect(at.much).toBeGreaterThan(0.9);
    }
    // One lane to a narrow one-way street, its middle in the street's own.
    expect(worn(f.at(K.half, 25).d, f.at(K.half, 25).lane)).toBeGreaterThan(0.8);
    expect(worn(f.at(0, 25).d, f.at(0, 25).lane)).toBeLessThan(0.15);
  });
  // Step 222: every back street was as rutted as a main road.
  it('is fainter on a quiet street than on one with traffic', () => {
    const line = (cls: string): NavGraph<RoadEdge> => graph([[-50, 0], [50, 0]], [{ ...edge(0, 1, [[-50, 0], [50, 0]], 7), class: cls }]);
    const [main, back] = ['tertiary', 'residential'].map((c) => trackField(line(c), box).at(0, 1.75).much);
    expect(main).toBeGreaterThan(0.95);
    expect(back! / main!).toBeCloseTo(K.quiet, 1);
  });
  it('is nowhere off the road', () => {
    expect(f.at(-30, 12).much).toBe(0);
    expect(f.at(500, 500).much).toBe(0);
  });
  // Step 239: the tracks of every street stopped short of each junction in a straight edge.
  describe('where streets meet', () => {
    const wear = (q: { at: (x: number, z: number) => { d: number; lane: number; much: number } }, x: number, z: number): number => {
      const v = q.at(x, z);
      return v.much > 0 ? worn(v.d, v.lane) * v.much : 0;
    };
    // A main road from west to east, and a side street to the south.
    const tee = (side: Partial<RoadEdge> = {}): ReturnType<typeof trackField> =>
      trackField(graph([[-50, 0], [0, 0], [50, 0], [0, 38]], [edge(0, 1, [[-50, 0], [0, 0]], 7), edge(1, 2, [[0, 0], [50, 0]], 7), { ...edge(1, 3, [[0, 0], [0, 38]], 7), ...side }]), box);
    it('go on straight along the main road, in the same lines', () => {
      const t = tee();
      for (const x of [-6, -3, 0, 3, 6]) expect(wear(t, x, -1.75 - K.half), `${x}`).toBeGreaterThan(0.75);
      for (const x of [-6, 0, 6]) expect(wear(t, x, -1.75), `${x}`).toBeLessThan(0.2);
    });
    it('turn into the side street and out of it, on the left, fainter', () => {
      const t = tee();
      const most = (x0: number, x1: number, z0: number, z1: number): number => {
        let m = 0;
        for (let x = x0; x <= x1; x += 0.1) for (let z = z0; z <= z1; z += 0.1) m = Math.max(m, wear(t, x, z));
        return m;
      };
      // Between the main road's lanes and the side street's, where neither street's own lines are.
      const bend = most(-3.4, 3.4, 4, 5.5);
      expect(bend).toBeGreaterThan(0.3);
      expect(bend).toBeLessThan(0.95);
    });
    it('never run in a squiggle where two ways meet: what is read there is a distance, not a mix of two', () => {
      const t = tee();
      let [torn, all] = [0, 0];
      for (let x = -6; x <= 6; x += 0.1)
        for (let z = -3.5; z <= 6; z += 0.1) {
          const v = t.at(x, z);
          if (v.much < 0.25) continue;
          all++;
          // Going a tenth of a metre changes how far it is to anything by a tenth of a metre at most.
          if (Math.hypot(t.at(x + 0.1, z).d - v.d, t.at(x, z + 0.1).d - v.d) > 0.16) torn++;
        }
      expect(all).toBeGreaterThan(2000);
      expect(torn / all).toBeLessThan(0.008);
    });
    it('do not come out of a street nobody may leave by', () => {
      // One way, away from the junction: only in. The way out (its left, going north: the west side) has no tracks of its own.
      const [both, only] = [turns(-1), turns(1)];
      expect(both.every((q) => q.from !== 2)).toBe(true);
      expect(only.every((q) => q.to !== 2)).toBe(true);
      expect(both.some((q) => q.to === 2) && only.some((q) => q.from === 2)).toBe(true);
      function turns(way: number): { from: number; to: number }[] {
        const line: [number, number][] = way < 0 ? [[0, 0], [0, 38]] : [[0, 38], [0, 0]];
        const g2 = graph([[-50, 0], [0, 0], [50, 0], [0, 38]], [edge(0, 1, [[-50, 0], [0, 0]], 7), edge(1, 2, [[0, 0], [50, 0]], 7), { ...edge(way < 0 ? 1 : 3, way < 0 ? 3 : 1, line, 4), oneway: true }]);
        return turnsAt(g2, 1);
      }
    });
    it('are kept to the left, and never cross to the wrong side of the street they join', () => {
      const g2 = graph([[-50, 0], [0, 0], [50, 0], [0, 38]], [edge(0, 1, [[-50, 0], [0, 0]], 7), edge(1, 2, [[0, 0], [50, 0]], 7), edge(1, 3, [[0, 0], [0, 38]], 7)]);
      for (const q of turnsAt(g2, 1)) {
        const end = q.line[q.line.length - 1]!;
        // Going south the left is the east (+x); going east it is the north (-z); going west the south (+z).
        if (q.to === 2) expect(end[0]).toBeCloseTo(1.75, 1);
        if (q.to === 1) expect(end[1]).toBeCloseTo(-1.75, 1);
        if (q.to === 0) expect(end[1]).toBeCloseTo(1.75, 1);
      }
    });
  });
  // Step 240: a road whose lines were never moved.
  it('some streets keep the mark of a line that was burnt off: to one side of the middle, in dashes', () => {
    const G = K.ghost;
    const streets = (cls: string): ReturnType<typeof trackField> => {
      const rows = Array.from({ length: 24 }, (_, i) => i * 20);
      return trackField(graph(rows.flatMap((z): [number, number][] => [[0, z], [100, z]]), rows.map((z, i) => ({ ...edge(i * 2, i * 2 + 1, [[0, z], [100, z]], 7), class: cls }))), { minX: -10, maxX: 110, minZ: -10, maxZ: 480 });
    };
    const [main, back] = [streets('tertiary'), streets('residential')];
    let some = 0;
    for (let z = 0; z < 480; z += 20) {
      const share = (f: ReturnType<typeof trackField>, s: number): number => Array.from({ length: 200 }, (_, i) => f.at(i / 2, z + s * G.at).ghost).filter((v) => v > 0.5).length / 200;
      const [a, b] = [share(main, 1), share(main, -1)];
      expect(Math.min(a, b)).toBe(0);
      expect(share(back, 1) + share(back, -1)).toBe(0);
      if (Math.max(a, b) === 0) continue;
      some++;
      expect(Math.max(a, b)).toBeCloseTo(G.dash / (G.dash + G.gap), 1);
    }
    expect(some / 24).toBeGreaterThan(G.share - 0.25);
    expect(some / 24).toBeLessThan(G.share + 0.25);
  });
  it('is made for the whole map in no time to speak of, and is small', () => {
    const t = performance.now();
    const all = trackField(NAV.roads, NAV.bounds);
    expect(performance.now() - t).toBeLessThan(1500);
    expect(all.data.length).toBeLessThan(12.5e6);
    let some = 0;
    for (let i = 2; i < all.data.length; i += 4) if (all.data[i]! > 128) some++;
    expect(some * all.metres ** 2).toBeGreaterThan(20000);
  });
});

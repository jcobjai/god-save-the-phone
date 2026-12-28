import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { NavData } from '../src/map/types';
import { facing, fitRect } from '../src/map/fitRect';
import { avenue, PAV } from '../src/map/marketPlan';
import { STONE, laidLengths, layingOf, lengthsOf, stonesOf } from '../src/render/laying';
import type { XZ } from '../src/map/types';
import { NAV } from './harness';

// GFX-MAP, step 144: slabs all lay square to the map; a mason lays them along the kerb.
const box = { minX: -80, maxX: 80, minZ: -80, maxZ: 80 };
const deg = (a: number): number => (((a * 180) / Math.PI) % 90 + 90) % 90;
const off = (a: number, b: number): number => Math.min(Math.abs(a - b), 90 - Math.abs(a - b));
const line = (from: XZ, way: number, long: number, half: number): { a: XZ; b: XZ; half: number } => ({ a: from, b: [from[0] + Math.cos(way) * long, from[1] + Math.sin(way) * long], half });

describe('slabs are laid along the street', () => {
  const t = (30.4 * Math.PI) / 180;
  const f = layingOf([line([-60, -40], t, 120, 4)], box);
  it('to within a degree or so, on both its pavements', () => {
    for (const s of [-6, 7]) {
      const [x, z] = [Math.cos(t) * 5 - Math.sin(t) * s, Math.sin(t) * 5 + Math.cos(t) * s];
      const [mx, mz] = [-60 + Math.cos(t) * 60 + x, -40 + Math.sin(t) * 60 + z];
      expect(off(deg(f.at(mx, mz)), 30.4)).toBeLessThan(1.1);
    }
  });
  it('and at a corner along whichever kerb is nearer', () => {
    const g = layingOf([line([-60, 0], 0, 120, 5), line([0, -60], (75 * Math.PI) / 180, 120, 3)], box);
    expect(off(deg(g.at(40, 6)), 0)).toBeLessThan(1.1);
    expect(off(deg(g.at(16, 40)), 75)).toBeLessThan(1.1);
    // Six metres from the one's kerb and two from the other's, though nearer the first's middle than its breadth would say.
    expect(off(deg(g.at(35, 7)), 0)).toBeLessThan(1.1);
  });
  it('goes on in one piece where a street is cut up into lengths that hardly turn', () => {
    const g = layingOf([line([-60, 0], 0.004, 60, 4), line([0, 0.24], -0.006, 60, 4)], box);
    expect(g.at(-10, 6)).toBe(g.at(10, 6));
  });
  it('has a joint where two ways meet and none within one', () => {
    const g = layingOf([line([-60, 0], 0, 120, 5), line([0, -60], (75 * Math.PI) / 180, 120, 3)], box);
    let [last, seams] = [g.at(45, 8), 0];
    for (let z = 8; z < 60; z += 0.01) {
      const way = g.at(45, z);
      if (way !== last) {
        seams++;
        expect(g.joint(45, z)).toBeLessThan(0.05);
      }
      last = way;
    }
    expect(seams).toBe(1);
    expect(g.joint(45, 8)).toBeGreaterThan(0.5);
    expect(f.joint(0, 10)).toBeGreaterThan(5);
  });
  it('takes a bend in a few lengths, not one for every point of it', () => {
    const bend = Array.from({ length: 19 }, (_, i): XZ => [20 * Math.cos((i * Math.PI) / 36), 20 * Math.sin((i * Math.PI) / 36)]);
    expect(lengthsOf(bend, 3).length).toBeLessThan(6);
    expect(lengthsOf([[0, 0], [30, 0], [30, 30]], 3)).toHaveLength(2);
  });
  it('stays square to the map far from any street, and is quick for all of it', () => {
    expect(f.at(75, -75)).toBe(0);
    const t0 = performance.now();
    const all = layingOf(NAV.roads.edges.flatMap((e) => e.points.slice(1).map((b, i) => ({ a: e.points[i]!, b, half: e.width / 2 }))), NAV.bounds);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(all.count).toBeGreaterThan(300);
  });
});

// GFX-MAP, step 317: every street for walking and every lane had the same big slabs.
describe('what a street is paved with', () => {
  const walk = (a: number, b: number, points: XZ[]): { a: number; b: number; points: XZ[] } => ({ a, b, points });
  it('goes on along a street and may change where another turns off', () => {
    const edges = Array.from({ length: 30 }, (_, i) => walk(i, i + 1, [[i * 20, 0], [i * 20 + 20, 0.5]]));
    const side = Array.from({ length: 29 }, (_, i) => walk(i + 1, 100 + i, [[i * 20 + 20, 0], [i * 20 + 20, 40]]));
    const kinds = stonesOf([...edges, ...side]);
    expect(new Set(kinds.slice(0, 30)).size).toBe(1);
    expect(new Set(kinds.slice(30)).size).toBe(3);
    expect(stonesOf([...edges, ...side])).toEqual(kinds);
  });
  it('is all three in Soho, none of them on most of it', () => {
    const long = [0, 0, 0];
    const all = NAV.pavements.edges.filter((e) => e.kind === 'pedestrian');
    stonesOf(all).forEach((k, i) => all[i]!.points.slice(1).forEach((q, j) => (long[k]! += Math.hypot(q[0] - all[i]!.points[j]![0], q[1] - all[i]!.points[j]![1]))));
    const sum = long[0]! + long[1]! + long[2]!;
    for (const l of long) {
      expect(l / sum).toBeGreaterThan(0.12);
      expect(l / sum).toBeLessThan(0.65);
    }
  });
  it('is known at every place, with a joint where it changes though the way does not', () => {
    const f = layingOf([{ a: [-60, 0], b: [0, 0], half: 4, stone: 1 }, { a: [0, 0], b: [60, 0], half: 4 }], box);
    expect(f.stone(-30, 6)).toBe(1);
    expect(f.stone(30, 6)).toBe(0);
    expect(f.joint(0.02, 6)).toBeLessThan(0.05);
    // Step 369: setts against slabs were cut off raw: a granite edge lies between, and none where slabs only turn.
    expect(f.edged(0.1, 6)).toBe(true);
    expect(f.edged(-0.1, 6)).toBe(true);
    expect(f.edged(3, 6)).toBe(false);
    const slabs = layingOf([line([-60, 0], 0, 120, 5), line([0, -60], (75 * Math.PI) / 180, 120, 3)], box);
    for (let z = 8; z < 60; z += 0.05) expect(slabs.edged(45, z)).toBe(false);
  });
});

// GFX-MAP, step 367: a court behind the houses had its slabs laid along the streets on the other sides of them: wedges, meeting anywhere.
describe('a court is laid along the way through it', () => {
  for (const [stage, file] of [['the West End', 'public/assets/map/nav.json']] as const) {
    const nav = JSON.parse(readFileSync(file, 'utf8')) as NavData;
    const f = layingOf(laidLengths(nav), nav.bounds);
    const roads = nav.roads.edges.flatMap((e) => e.points.slice(1).map((b, i) => [e.points[i]!, b] as const));
    const clear = (x: number, z: number): boolean => roads.every(([a, b]) => {
      const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)));
      return Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z) > 14;
    });
    it(`${stage}: nearly everywhere, and in one piece either side of it`, () => {
      let [along, whole, all] = [0, 0, 0];
      for (const e of nav.pavements.edges) {
        if (e.kind !== 'footway' && e.kind !== 'pedestrian') continue;
        for (let i = 1; i < e.points.length; i++) {
          const [p, q] = [e.points[i - 1]!, e.points[i]!];
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const [x, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          const B = nav.bounds;
          if (l < 14 || x < B.minX + 20 || x > B.maxX - 20 || z < B.minZ + 20 || z > B.maxZ - 20 || !clear(x, z)) continue;
          all++;
          const way = deg(Math.atan2(q[1] - p[1], q[0] - p[0]));
          if (off(deg(f.at(x, z)), way) < 4) along++;
          const [nx, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
          if ([-3, -1.5, 1.5, 3].every((d) => f.at(x + nx * d, z + nz * d) === f.at(x, z))) whole++;
        }
      }
      expect(all).toBeGreaterThan(20);
      expect(along / all).toBeGreaterThan(0.93);
      expect(whole / all).toBeGreaterThan(0.88);
    });
  }
  it('has a granite edge of stones cut square across it, not one endless strip (step 385)', () => {
    for (const way of [0, 0.4, 1.1]) {
      const g = layingOf([line([-60 * Math.cos(way), -60 * Math.sin(way)], way, 120, 5), { ...line([-60 * Math.cos(way) - 15.2 * Math.sin(way), -60 * Math.sin(way) + 15.2 * Math.cos(way)], way, 120, 5), stone: 1 }], box);
      const [ux, uz] = [Math.cos(way), Math.sin(way)];
      // Along the middle of it, halfway from the one street's line.
      const joints: number[] = [];
      let was = false;
      for (let t = -20; t < 20; t += 0.005) {
        const now = g.butt(ux * t - uz * 7.62, uz * t + ux * 7.62) < 0.01;
        if (now && !was) joints.push(t);
        was = now;
      }
      expect(joints.length, `${way}`).toBeGreaterThan(30);
      for (let i = 1; i < joints.length; i++) expect(joints[i]! - joints[i - 1]!).toBeCloseTo(0.9, 0);
      // The same stones seen from either side of the middle.
      for (let t = -5; t < 5; t += 0.37) expect(Math.abs(g.butt(ux * t - uz * 7.59, uz * t + ux * 7.59) - g.butt(ux * t - uz * 7.61, uz * t + ux * 7.61))).toBeLessThan(0.02);
    }
  });
});

// GFX-MAP, step 514: where two kerbs draw apart slowly, or run from one point, that edge swelled into a slab metres wide.
describe('the granite edge between setts and slabs is one stone wide', () => {
  for (const [stage, file] of [['the West End', 'public/assets/map/nav.json']] as const)
    it(stage, () => {
      const nav = JSON.parse(readFileSync(file, 'utf8')) as NavData;
      const f = layingOf(laidLengths(nav), nav.bounds);
      const setts = (x: number, z: number): boolean => f.stone(x, z) === 1;
      const B = nav.bounds;
      let [all, fat] = [0, 0];
      for (let x = B.minX + 10; x < B.maxX - 10; x += 1.3)
        for (let z = B.minZ + 10; z < B.maxZ - 10; z += 1.3) {
          if (!f.edged(x, z)) continue;
          all++;
          const own = setts(x, z);
          let near = false;
          for (let a = 0; a < 8 && !near; a++) for (const r of [0.15, 0.3]) near ||= setts(x + Math.cos((a * Math.PI) / 4) * r, z + Math.sin((a * Math.PI) / 4) * r) !== own;
          if (!near) fat++;
        }
      expect(all).toBeGreaterThan(400);
      expect(fat / all).toBeLessThan(0.02);
    }, 20000);
});

// GFX-MAP, step 525: the market hall's floor was a patchwork, by which footpath of the map happened to be nearest.
describe('the market hall\'s floor', () => {
  const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
  const f = layingOf(laidLengths(nav), nav.bounds);
  const [market, church] = ['market', 'church'].map((id) => nav.landmarks!.find((l) => l.id === id)!);
  const r = facing(fitRect(market!.ring!), [church!.x, church!.z]);
  const at = (x: number, z: number): [number, number] => [r.c[0] + r.u[0] * x - r.u[1] * z, r.c[1] + r.u[1] * x + r.u[0] * z];
  const [hx, hz, aw] = [r.L / 2 - PAV, r.W / 2 - PAV, avenue(r.W)];
  it('is slabs down the avenue and setts either side, parted by one straight line', () => {
    for (let x = -hx + 1; x < hx; x += 1.7)
      for (let z = -hz + 0.5; z < hz; z += 0.9) {
        if (Math.abs(Math.abs(z) - aw) < 0.4) continue;
        expect(f.stone(...at(x, z)), `${x} ${z}`).toBe(Math.abs(z) < aw ? STONE.slabs : STONE.setts);
      }
    for (let x = -hx + 1; x < hx; x += 1.7) for (const s of [-1, 1]) expect(f.edged(...at(x, s * aw)), `${x}`).toBe(true);
  });
});

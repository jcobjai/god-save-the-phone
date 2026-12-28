import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sitePlot } from '../scripts/lib/sites';
import { BAKE, GFX } from '../src/config';
import cuts from '../src/map/cutData.json';
import { STAGE } from '../src/map/stage';
import { Kit } from '../src/slice/kit';
import { craneTop, siteWorks } from '../src/slice/site';
import type { CollisionData, NavData } from '../src/map/types';
import { siteLamps } from '../src/map/siteLamps';

// GFX-MAP, step 164: where the map says something is being built there were sixty metres of empty paving.
const S = BAKE.sites;

describe('a building site', () => {
  const area: [number, number][] = [[0, 0], [50, 0], [50, 40], [0, 40]];
  it('takes the largest square-cornered plot there is room for, and no more than it is allowed', () => {
    const p = sitePlot([area], () => 100)!;
    expect(p.w * p.d).toBeGreaterThan(S.max[0] * S.max[1] * 0.9);
    expect(Math.max(p.w, p.d)).toBeLessThanOrEqual(Math.max(...S.max));
    // Something through the middle: all on one side of it.
    const q = sitePlot([area], (x) => Math.abs(x - 20) - 3)!;
    expect(q.x).toBeGreaterThan(23);
  });
  it('is not begun where there is no room', () => {
    expect(sitePlot([[[0, 0], [9, 0], [9, 40], [0, 40]]], () => 100)).toBeNull();
  });
  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('is on the map, clear of every road, pavement, cut-through and way in', () => {
    const nav = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    const col = JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData;
    expect(nav.sites!.length).toBeGreaterThanOrEqual(2);
    for (const s of nav.sites!) {
      const gap = (x: number, z: number): number => {
        const [dx, dz] = [x - s.x, z - s.z];
        const [a, b] = [Math.abs(dx * s.u[0] + dz * s.u[1]) - s.w / 2, Math.abs(-dx * s.u[1] + dz * s.u[0]) - s.d / 2];
        return Math.max(a, b);
      };
      const far = (line: readonly (readonly number[])[], least: number, what: string): void => {
        for (let i = 1; i < line.length; i++) {
          const n = Math.ceil(Math.hypot(line[i]![0]! - line[i - 1]![0]!, line[i]![1]! - line[i - 1]![1]!)) || 1;
          for (let q = 0; q <= n; q++) expect(gap(line[i - 1]![0]! + ((line[i]![0]! - line[i - 1]![0]!) * q) / n, line[i - 1]![1]! + ((line[i]![1]! - line[i - 1]![1]!) * q) / n), what).toBeGreaterThan(least);
        }
      };
      for (const e of nav.roads.edges) far(e.points, S.road - 1, `road ${e.name}`);
      for (const e of nav.pavements.edges) far(e.points, S.walk - 1, 'pavement');
      for (const c of cuts) far(c.path, S.walk - 1, c.name);
      for (const p of nav.places) expect(gap(p.x, p.z), p.name).toBeGreaterThan(2);
      // The way round it, between it and what stands about, is wide enough to ride.
      for (const w of col.walls) if (!w.hand) for (let i = 0; i < w.ring.length; i += 2) expect(gap(w.ring[i]!, w.ring[i + 1]!)).toBeGreaterThan(S.wall - 1);
      expect(col.walls.filter((w) => w.hand === 'site' && Math.hypot(w.ring[0]! - s.x, w.ring[1]! - s.z) < 40).length).toBeGreaterThan(0);
    }
  });
});

describe('what stands on it', () => {
  const build = (fill: (k: Kit) => void): { name: string; position: ArrayLike<number> }[] => {
    const k = new Kit();
    fill(k);
    return k.pack(false);
  };
  const ends = (parts: { position: ArrayLike<number> }[], axis: number): [number, number] => {
    let [lo, hi] = [Infinity, -Infinity];
    for (const p of parts) for (let i = axis; i < p.position.length; i += 3) [lo, hi] = [Math.min(lo, p.position[i]!), Math.max(hi, p.position[i]!)];
    return [lo, hi];
  };
  const tris = (parts: { position: ArrayLike<number> }[]): number => parts.reduce((s, p) => s + p.position.length / 9, 0);
  it('keeps inside its plot, whatever its shape, and rises over the hoarding', () => {
    for (const [w, d] of [[40, 30], [40, 14], [23, 19], [16, 15], [14, 12]] as const) {
      const parts = build((k) => siteWorks(k, { w, d, gate: 0, crane: w * d >= 500, seed: 1 }, () => 'sign'));
      for (const [axis, half] of [[0, w / 2], [2, d / 2]] as const) {
        const [lo, hi] = ends(parts, axis);
        // (Step 541: only its lamps hang out further, over everybody's head.)
        expect(Math.max(-lo, hi), `${w} by ${d}`).toBeLessThan(half + 0.6);
        let low = 0;
        for (const { position: q } of parts) for (let i = 0; i < q.length; i += 3) if (q[i + 1]! < BAKE.sites.hoarding) low = Math.max(low, Math.abs(q[i + axis]!));
        expect(low, `${w} by ${d}, at the height of people`).toBeLessThan(half + 0.2);
        expect(Math.min(-lo, hi)).toBeGreaterThan(half - 0.1);
      }
      expect(ends(parts, 1)[1]).toBeGreaterThan(6);
      expect(tris(parts)).toBeLessThan(22000);
    }
  });
  // Step 536: a hoarding with nothing pasted on it has not stood in London a night.
  it('has bills in blocks on its hoarding, clear of the notices and the gate', () => {
    for (const seed of [1, 2, 3]) {
      const plan = { w: 36, d: 28, gate: 0, crane: false, seed };
      const l = build((k) => siteWorks(k, plan, (t) => `sg:${t}`));
      const boxes = (name: RegExp): { x: number; z: number; y0: number; y1: number; x0: number; x1: number }[] => l.filter((p) => name.test(p.name)).flatMap((p) => Array.from({ length: p.position.length / 9 }, (_, i) => {
        const at = (o: number): number[] => [0, 3, 6].map((q) => p.position[i * 9 + q + o]!);
        return { x: at(0).reduce((s, v) => s + v / 3, 0), z: at(2).reduce((s, v) => s + v / 3, 0), y0: Math.min(...at(1)), y1: Math.max(...at(1)), x0: Math.min(...at(0)), x1: Math.max(...at(0)) };
      }));
      const holes = boxes(/^trim$/).filter((q) => q.z > 13.9 && q.y0 > 1.2 && q.y1 < 1.7);
      expect(holes.length).toBeGreaterThan(10);
      const [bills, notices] = [boxes(/^posted$/), boxes(/^sg:/)];
      expect(bills.length / 2).toBeGreaterThan(24);
      for (const b of bills) {
        expect(b.y0).toBeGreaterThan(0.1);
        expect(b.y1).toBeLessThan(1.78);
        // On the outside, all round.
        expect(Math.max(Math.abs(b.x) - 18, Math.abs(b.z) - 14)).toBeCloseTo(-0.024, 1);
        for (const n of notices) expect(Math.hypot(b.x - n.x, b.z - n.z)).toBeGreaterThan(0.9);
        // Step 542: nor over a hole to look through.
        if (b.z > 13.9) for (const q of holes) expect(b.x1 < q.x0 || b.x0 > q.x1 || b.y1 < q.y0).toBe(true);
      }
      // Step 542: whoever pasted them did not measure: no two blocks the same width was the rule broken all along the street.
      const long = bills.filter((b) => b.z > 13.9).map((b) => b.x).sort((a, b) => a - b);
      const blocks: number[] = [];
      let from = long[0]!;
      long.forEach((x, i) => {
        if (long[i + 1] !== undefined && long[i + 1]! - x < 1.3) return;
        blocks.push(Math.round((x - from) / 0.3));
        from = long[i + 1]!;
      });
      if (blocks.length > 1) expect(new Set(blocks).size, blocks.join()).toBeGreaterThan(1);
    }
  });
  // Step 541: by night its hoarding was forty metres of black.
  it('has lamps along the top of its hoarding, each with its light on the pavement before it', () => {
    const plan = { w: 36, d: 28, gate: 0, crane: false, seed: 1 };
    const lamp = build((k) => siteWorks(k, plan, (t) => `sg:${t}`)).filter((p) => p.name === 'lamp').flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => [0, 1, 2].map((q) => p.position[i * 3 + q]!)));
    const at = siteLamps({ sites: [{ x: 0, z: 0, u: [1, 0], w: 36, d: 28 }] });
    expect(at.length).toBeGreaterThan(20);
    for (const [x, z] of at) {
      expect(Math.max(Math.abs(x) - 18, Math.abs(z) - 14)).toBeCloseTo(GFX.site.lamps.out);
      expect(lamp.some((q) => Math.hypot(q[0]! - x, q[2]! - z) < 0.6 && q[1]! > 2.3)).toBe(true);
    }
    for (const [i, a] of at.entries()) expect(Math.min(...at.filter((_, j) => j !== i).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])))).toBeGreaterThan(3);
  });
  it('has a crane that reaches over it, with something on the hook', () => {
    const parts = build((k) => craneTop(k, 'lamp'));
    expect(ends(parts, 0)[1]).toBeGreaterThan(20);
    expect(ends(parts, 1)[0]).toBeLessThan(-8);
    expect(tris(parts)).toBeLessThan(6000);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawnRoad } from '../scripts/lib/drawnRoad';
import { BAKE } from '../src/config';
import { inRing } from '../src/map/edge';
import { halfAt, withKerbs } from '../src/map/kerbs';
import { kerbside } from '../src/map/kerbside';
import type { CollisionData, NavData, PavementEdge, RoadEdge, XZ } from '../src/map/types';
import { Surface } from '../src/sim/surface';

// GFX-MAP, step 346: the bake left a pavement before the shops of narrow streets (step 345), and people still walked beside it in the road.
const street: RoadEdge = { a: 0, b: 1, points: [[-60, 0], [60, 0]], name: 'r', class: 'unclassified', width: 7, oneway: true };
const wall = (z: number) => ({ y0: 0, y1: 9, ring: [-50, z, 50, z, 50, z + 4, -50, z + 4] });
const foot = { a: 0, b: 1, points: [[-30, 3], [30, 3]] as XZ[], kind: 'footway' } as PavementEdge;

describe('where a road has its kerbs', () => {
  it('is as wide as it says, less the pavement before a wall on that side', () => {
    const [r] = withKerbs([street], [wall(4)]);
    expect(halfAt(r!, 60, 1)).toBeCloseTo(4 - BAKE.footway.wide, 2);
    expect(halfAt(r!, 60, -1)).toBe(3.5);
    expect(halfAt(r!, 1, 1)).toBe(3.5);
    expect(withKerbs([street], [wall(6)])[0]).toBe(street);
  });
  it('people walk on that pavement, and not half in the ground', () => {
    const [r] = withKerbs([street], [wall(4)]);
    const e = kerbside({ nodes: [foot.points[0]!, foot.points[1]!], edges: [foot] }, [r!], [wall(4)]).edges[0]!;
    for (const [, z] of e.points) expect(z).toBeGreaterThan(3), expect(z).toBeLessThan(3.5);
    expect(e.low).toBeFalsy();
    const s = new Surface([r!]);
    expect([s.within(0, 3, 0), s.within(0, 2.4, 0), s.within(0, -3, 0)]).toEqual([false, true, true]);
  });
  for (const dir of [''])
    it(`is where the ${dir || 'main '} map draws them`, () => {
      const nav = JSON.parse(readFileSync(`public/assets/map/${dir}nav.json`, 'utf8')) as NavData;
      const { walls } = JSON.parse(readFileSync(`public/assets/map/${dir}collision.json`, 'utf8')) as CollisionData;
      const road = drawnRoad(`public/assets/map/${dir}city.glb`);
      const rings = walls.filter((w) => w.y0 < 0.5 && !w.hand).map((w) => w.ring);
      const housed = (x: number, z: number): boolean => rings.some((q) => inRing(q, x, z));
      const dead = (r: RoadEdge): boolean => [r.a, r.b].some((v) => nav.roads.edges.filter((e) => e.a === v || e.b === v).length === 1);
      let [n, bad] = [0, 0];
      for (const r of withKerbs(nav.roads.edges, walls)) {
        if (!r.kerbs) continue;
        let gone = 0;
        const total = r.points.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r.points[i - 1]![0], p[1] - r.points[i - 1]![1]) : 0), 0);
        for (let i = 1; i < r.points.length; i++) {
          const [a, b] = [r.points[i - 1]!, r.points[i]!];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let d = 1; d < l; d += 2) {
            // (Clear of the junctions, whose corners are round.)
            if (gone + d < 9 || total - gone - d < 9) continue;
            for (const side of [-1, 1]) {
              const h = halfAt(r, gone + d, side);
              if (h > r.width / 2 - 0.3) continue;
              const [nx, nz] = [(-(b[1] - a[1]) / l) * side, ((b[0] - a[0]) / l) * side];
              const at = (o: number): boolean => road.at(a[0] + ((b[0] - a[0]) * d) / l + nx * o, a[1] + ((b[1] - a[1]) * d) / l + nz * o);
              n++;
              if (!at(h - 0.3) || at(h + 0.45)) bad++;
            }
          }
          gone += l;
        }
      }
      // And no road is closed by its pavements (step 347): the middle of every one is road.
      for (const r of nav.roads.edges)
        for (const [i, b] of r.points.entries()) {
          const a = r.points[i - 1];
          if (!a) continue;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let d = 0.5; d < l; d += 2) {
            const at = (o: number): [number, number] => [a[0] + ((b[0] - a[0]) * (d + o)) / l, a[1] + ((b[1] - a[1]) * (d + o)) / l];
            // (But for the end of a dead end, in a house or before its wall, or one of a few metres: step 358.)
            if (!road.at(...at(0)) && !(dead(r) && (r.points.reduce((sum, p, k) => (k ? sum + Math.hypot(p[0] - r.points[k - 1]![0], p[1] - r.points[k - 1]![1]) : 0), 0) < 5 || [0, 1, 2, -1, -2].some((o) => housed(...at(o)))))) throw new Error(`${r.name} is closed at ${at(0)}`);
          }
        }
      expect(n).toBeGreaterThan(300);
      expect(bad / n).toBeLessThan(0.08);
    });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KERBSIDE, PEDS } from '../src/config';
import { kerbside } from '../src/map/kerbside';
import type { CollisionData, NavData, NavGraph, PavementEdge, XZ } from '../src/map/types';

// GFX-MAP, step 220: a sixth of the mapped footways lay in the road as we draw it: people walked there, 14 cm off the ground, beside the pavement.
const road = (points: XZ[], width = 8) => ({ a: 0, b: 1, points, name: 'r', class: 'residential', width, oneway: false });
const foot = (points: XZ[], kind = 'footway', a = 0, b = 1) => ({ a, b, points, kind }) as PavementEdge;
const wall = (z: number) => ({ y0: 0, y1: 9, ring: [-50, z, 50, z, 50, z + 4, -50, z + 4] });
const lay = (points: XZ[], walls = [wall(7)], width = 8) => kerbside({ nodes: [points[0]!, points.at(-1)!], edges: [foot(points)] }, [road([[-60, 0], [60, 0]], width)], walls);

describe('where people walk', () => {
  it('a footway in the road beside a pavement is moved on to it', () => {
    const g = lay([[-30, 3], [30, 3]]);
    for (const [, z] of g.edges[0]!.points) expect(z).toBeCloseTo(4 + KERBSIDE.most, 1);
    expect(g.nodes[0]![1]).toBeCloseTo(4 + KERBSIDE.most, 1);
    expect(g.edges[0]!.low).toBeFalsy();
  });
  it('people keep closer together on a narrow one, and off the wall', () => {
    const e = lay([[-30, 3], [30, 3]], [wall(5.2)]).edges[0]!;
    expect(e.points[2]![1]).toBeCloseTo(4.6, 1);
    expect(e.room).toBeLessThan(0.4);
    expect(lay([[-30, 3], [30, 3]], []).edges[0]!.room ?? 9).toBeGreaterThan(PEDS.laneOffset + PEDS.laneJitter);
  });
  it('one beside a house that stands over the kerb is not put into it', () => {
    const e = lay([[-30, 3], [30, 3]], [wall(3.6)]).edges[0]!;
    expect(e.points.every(([, z]) => z <= 3.6)).toBe(true);
    expect(e.low).toBe(true);
  });
  it('one well clear of the road is left as it was, and one that goes over the road is left there, down on it', () => {
    expect(lay([[-30, 9], [30, 9]], []).edges[0]!.points).toEqual([[-30, 9], [30, 9]]);
    const over = lay([[0, -9], [0, 9]], []).edges[0]!;
    expect(over.points.every(([x]) => Math.abs(x) < 0.01)).toBe(true);
    expect(over.low).toBe(true);
  });
  for (const dir of [''])
    it(`on the ${dir || 'main '} map hardly anybody is left along a road`, () => {
      const nav = JSON.parse(readFileSync(`public/assets/map/${dir}nav.json`, 'utf8')) as NavData;
      const { walls } = JSON.parse(readFileSync(`public/assets/map/${dir}collision.json`, 'utf8')) as CollisionData;
      const roads = nav.roads.edges.filter((r) => !r.alley);
      const inRoad = (g: NavGraph<PavementEdge>): number => {
        let [n, of] = [0, 0];
        for (const e of g.edges) {
          if (e.kind === 'crossing') continue;
          for (let i = 1; i < e.points.length; i++) {
            const [a, b] = [e.points[i - 1]!, e.points[i]!];
            const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
            for (let d = 0; d < long; d += 3) {
              const [x, z] = [a[0] + ((b[0] - a[0]) * d) / long, a[1] + ((b[1] - a[1]) * d) / long];
              of++;
              if (roads.some((r) => r.points.some((q, k) => {
                const p = r.points[k - 1];
                if (!p) return false;
                const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
                const len = dx * dx + dz * dz || 1;
                const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / len));
                // Going along it, not over it.
                return Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < r.width / 2 - 0.05 && Math.abs((b[0] - a[0]) * dx + (b[1] - a[1]) * dz) / long / Math.sqrt(len) > KERBSIDE.along;
              }))) n++;
            }
          }
        }
        return n / of;
      };
      const was = inRoad(nav.pavements);
      const g = kerbside(nav.pavements, nav.roads.edges, walls);
      const now = inRoad(g);
      expect(was).toBeGreaterThan(0.1);
      expect(now).toBeLessThan(0.06);
      // Nor is anybody put into a house: some mapped ways do go through one, by an arch or an arcade.
      const low = walls.filter((w) => w.y0 < 2).map((w) => ({ r: w.ring, x0: Math.min(...w.ring.filter((_, i) => i % 2 === 0)), x1: Math.max(...w.ring.filter((_, i) => i % 2 === 0)) }));
      const within = (x: number, z: number): boolean => low.some(({ r, x0, x1 }) => {
        if (x < x0 || x > x1) return false;
        let odd = false;
        for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) odd = !odd;
        return odd;
      });
      const housed = (q: NavGraph<PavementEdge>): number => {
        let n = 0;
        for (const e of q.edges) {
          if (e.kind === 'crossing') continue;
          const lane = Math.min(PEDS.laneOffset, e.room ?? 9);
          for (let i = 1; i < e.points.length; i++) {
            const [a, b] = [e.points[i - 1]!, e.points[i]!];
            const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            for (let d = 0; d < long; d += 3) for (const s of [-lane, lane]) if (within(a[0] + ((b[0] - a[0]) * d - (b[1] - a[1]) * s) / long, a[1] + ((b[1] - a[1]) * d + (b[0] - a[0]) * s) / long)) n++;
          }
        }
        return n;
      };
      expect(housed(g)).toBeLessThanOrEqual(housed(nav.pavements) * 1.02);
      expect(g.edges.length).toBe(nav.pavements.edges.length);
      for (const e of g.edges) {
        expect(e.points[0]).toEqual(g.nodes[e.a]);
        expect(e.points.at(-1)).toEqual(g.nodes[e.b]);
      }
    }, 30000);
});

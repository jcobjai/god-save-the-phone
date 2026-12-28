import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { YARDS } from '../src/config';
import { CUT_LIST } from '../src/map/cuts';
import { edgeDepth, inRing } from '../src/map/edge';
import { withPeopleStreets } from '../src/map/peopleStreet';
import { toSeg } from '../src/map/backStreets';
import type { CollisionData } from '../src/map/types';
import { yardProps } from '../src/map/yards';
import { NAV } from './harness';

// GFX-MAP, step 206: the open squares and yards between buildings (Covent Garden's piazza, St Giles) were bare paving wall to wall.
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${f}`, 'utf8')) as T;
const stages = [
  ['Soho', withPeopleStreets(NAV), read<CollisionData>('collision.json')],
] as const;
const Y = YARDS;

describe.each(stages)('what stands in the open squares of %s', (_, nav, collision) => {
  const lawn = (x: number, z: number): boolean => Math.hypot(x - 396, z + 219) < 12;
  const list = yardProps(nav, collision.walls, () => false);

  it('is there, trees and seats and lamps, the same every time', () => {
    expect(list.length).toBeGreaterThan(30);
    expect(list.length).toBeLessThan(740);
    for (const t of ['tree', 'bench', 'planter', 'lamp']) expect(list.some((p) => p.type === t), t).toBe(true);
    expect(yardProps(nav, collision.walls, () => false)).toEqual(list);
    expect(list.filter((p) => Math.hypot(p.x - 841, p.z - 237) < 75).length).toBeGreaterThan(12);
  });
  it('leaves room to ride: off the roads and the lines people walk, clear of walls, doors, cuts and one another', () => {
    for (const p of list) {
      const at = `${p.type} ${p.x},${p.z}`;
      for (const w of collision.walls) {
        const r = w.ring;
        if (inRing(r, p.x, p.z)) expect.fail(`${at} is in a building`);
        for (let i = 0; i < r.length; i += 2) if (toSeg(p.x, p.z, r[i]!, r[i + 1]!, r[(i + 2) % r.length]!, r[(i + 3) % r.length]!) < Y.wall - 0.8) expect.fail(`${at} is against a wall`);
      }
      const lines = (edges: readonly { points: readonly (readonly number[])[] }[], keep: (e: never) => number): void => {
        for (const e of edges) for (let i = 0; i + 1 < e.points.length; i++) if (toSeg(p.x, p.z, e.points[i]![0]!, e.points[i]![1]!, e.points[i + 1]![0]!, e.points[i + 1]![1]!) < keep(e as never)) expect.fail(`${at} is in the way`);
      };
      lines(nav.roads.edges, (e: { width: number }) => e.width / 2 + Y.road - 0.8);
      lines(nav.pavements.edges, () => Y.walk - 0.8);
      lines(CUT_LIST.map((c) => ({ points: c.path })), () => Y.walk - 0.8);
      for (const v of nav.venues) expect(Math.hypot(v.x - p.x, v.z - p.z), at).toBeGreaterThan(Y.door - 0.8);
      for (const q of nav.props) expect(Math.hypot(q.x - p.x, q.z - p.z), at).toBeGreaterThan(Y.prop - 0.8);
      for (const q of list) if (q !== p) expect(Math.hypot(q.x - p.x, q.z - p.z), at).toBeGreaterThan(1.8);
      expect(edgeDepth(nav.bounds, p.x, p.z), at).toBeGreaterThan(Y.edge - 1);
    }
  });
  it('is kept off the grass', () => {
    expect(list.some((p) => lawn(p.x, p.z))).toBe(true);
    expect(yardProps(nav, collision.walls, lawn).some((p) => lawn(p.x, p.z))).toBe(false);
  });
});

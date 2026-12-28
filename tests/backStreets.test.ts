import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACK_STREET } from '../src/config';
import { backProps, withBackStreets } from '../src/map/backStreets';
import { edgeDepth } from '../src/map/edge';
import { isPeopleStreet, withPeopleStreets } from '../src/map/peopleStreet';
import type { CollisionData } from '../src/map/types';
import { NAV } from './harness';

const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const props = backProps(NAV, COLLISION.walls);

const segs: [number, number, number, number][] = [];
for (const w of COLLISION.walls) for (let i = 0; i < w.ring.length; i += 2) segs.push([w.ring[i]!, w.ring[i + 1]!, w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!]);
const toSeg = (x: number, z: number, [ax, az, bx, bz]: readonly number[]): number => {
  const dx = bx! - ax!, dz = bz! - az!;
  const t = Math.max(0, Math.min(1, ((x - ax!) * dx + (z - az!) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax! - dx * t, z - az! - dz * t);
};
const toRoad = (x: number, z: number): { d: number; width: number; name: string } => {
  let best = { d: Infinity, width: 0, name: '' };
  for (const e of NAV.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) {
    const d = toSeg(x, z, [...e.points[i]!, ...e.points[i + 1]!]);
    if (d - e.width / 2 < best.d - best.width / 2) best = { d, width: e.width, name: e.name };
  }
  return best;
};

describe('rubbish put out in the back streets (GFX-MAP, step 34)', () => {
  it('is there, in all four kinds, none of them rare, and the same every time', () => {
    expect(props.length).toBeGreaterThan(60);
    expect(props.length).toBeLessThan(400);
    expect(new Set(props.map((p) => p.type))).toEqual(new Set(['wheelie', 'sacks', 'cartons', 'castoff']));
    for (const t of ['sacks', 'cartons', 'castoff']) expect(props.filter((p) => p.type === t).length, t).toBeGreaterThan(5);
    expect(backProps(NAV, COLLISION.walls)).toEqual(props);
    expect(withBackStreets(NAV, COLLISION).props.length).toBe(NAV.props.length + props.length);
  });

  it('stands against a wall, off every carriageway, on a narrow street', () => {
    for (const p of props) {
      const wall = Math.min(...segs.map((s) => toSeg(p.x, p.z, s)));
      expect(wall, `${p.x},${p.z}`).toBeGreaterThan(0.25);
      expect(wall, `${p.x},${p.z}`).toBeLessThan(0.8);
      const r = toRoad(p.x, p.z);
      expect(r.d - r.width / 2, `${p.x},${p.z}`).toBeGreaterThanOrEqual(BACK_STREET.off - 0.05);
      expect(r.width).toBeLessThanOrEqual(BACK_STREET.widest);
      expect(isPeopleStreet(r)).toBe(false);
    }
  });

  it('keeps clear of doors, of what already stands there, of each other and of the edge of the map', () => {
    for (const p of props) {
      for (const v of NAV.venues) expect(Math.hypot(v.x - p.x, v.z - p.z)).toBeGreaterThanOrEqual(BACK_STREET.doorClear);
      for (const q of NAV.props) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThanOrEqual(BACK_STREET.propClear);
      for (const q of props) if (q !== p) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThanOrEqual(BACK_STREET.propClear);
      expect(edgeDepth(NAV.bounds, p.x, p.z)).toBeGreaterThan(BACK_STREET.edge);
    }
  });
});

describe('the bins fit where they stand (GFX-MAP, step 41, from the review)', () => {
  const stages = [
    ['Soho', withPeopleStreets(NAV), COLLISION],
  ] as const;
  const B = BACK_STREET;
  const cross = (a: readonly number[], b: readonly number[], s: readonly number[]): boolean => {
    const d = (p: readonly number[], q: readonly number[], r: readonly number[]): number => (q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!);
    const [c, e] = [[s[0]!, s[1]!], [s[2]!, s[3]!]];
    return d(a, b, c) * d(a, b, e) < 0 && d(c, e, a) * d(c, e, b) < 0;
  };

  for (const [name, nav, collision] of stages)
    it(`${name}: no wall through the footprint, its back to the wall, and off the lines people walk`, () => {
      const list = backProps(nav, collision.walls);
      expect(list.length, 'still a street\'s worth').toBeGreaterThan(40);
      const all: number[][] = [];
      for (const w of collision.walls) for (let i = 0; i < w.ring.length; i += 2) all.push([w.ring[i]!, w.ring[i + 1]!, w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!]);
      for (const p of list) {
        expect(p.h, `${p.x},${p.z} has a heading`).toBeTypeOf('number');
        // Faces the road: (sin h, -cos h) is out from the wall.
        const h = p.h ?? 0;
        const [ox, oz] = [Math.sin(h), -Math.cos(h)];
        const near = all.filter((s) => toSeg(p.x, p.z, s) < 3);
        const wallAt = (x: number, z: number): number => Math.min(...near.map((s) => toSeg(x, z, s)));
        expect(wallAt(p.x + ox * 0.3, p.z + oz * 0.3), `${p.x},${p.z} faces out`).toBeGreaterThan(wallAt(p.x, p.z) + 0.2);
        const corner = (along: number, out: number): number[] => [p.x - oz * along + ox * out, p.z + ox * along + oz * out];
        const c = [corner(-B.half, -B.back), corner(B.half, -B.back), corner(B.half, B.front), corner(-B.half, B.front)];
        for (let i = 0; i < 4; i++) for (const s of near) expect(cross(c[i]!, c[(i + 1) % 4]!, s), `${p.x},${p.z} has a wall through it`).toBe(false);
        for (const e of nav.pavements.edges)
          for (let i = 0; i + 1 < e.points.length; i++) expect(toSeg(p.x, p.z, [...e.points[i]!, ...e.points[i + 1]!]), `${p.x},${p.z} is on a walked line`).toBeGreaterThanOrEqual(B.walk - 0.011);
      }
    });
});

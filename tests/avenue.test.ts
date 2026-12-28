import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AVENUE } from '../src/config';
import { avenueTrees, withAvenue } from '../src/map/avenue';
import { toSeg } from '../src/map/backStreets';
import { CUT_LIST } from '../src/map/cuts';
import { edgeDepth, inRing } from '../src/map/edge';
import { withKerbside } from '../src/map/kerbside';
import { withPeopleStreets } from '../src/map/peopleStreet';
import { withTables } from '../src/map/tables';
import { withTidyProps } from '../src/map/tidy';
import type { CollisionData, NavData } from '../src/map/types';
import { withYards } from '../src/map/yards';

// GFX-MAP, step 370: broad pavements were bare from corner to corner.
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${f}`, 'utf8')) as T;
const A = AVENUE;
describe.each([['the West End', '']] as const)('trees along the broad pavements of %s', (_, dir) => {
  const collision = read<CollisionData>(`${dir}collision.json`);
  const nav = withTables(withYards(withPeopleStreets(withTidyProps(withKerbside(read<NavData>(`${dir}nav.json`), collision))), collision, () => false), collision);
  const list = avenueTrees(nav, collision.walls);
  const off = (p: { x: number; z: number }, points: readonly (readonly number[])[]): number => {
    let d = Infinity;
    for (let i = 0; i + 1 < points.length; i++) d = Math.min(d, toSeg(p.x, p.z, points[i]![0]!, points[i]![1]!, points[i + 1]![0]!, points[i + 1]![1]!));
    return d;
  };

  it('are there, the same every time, and not a wood', () => {
    expect(list.length).toBeGreaterThan(40);
    expect(list.length).toBeLessThan(400);
    expect(avenueTrees(nav, collision.walls)).toEqual(list);
    expect(withAvenue(nav, collision).props.length).toBe(nav.props.length + list.length);
  });
  it('leave the great screens to be seen (step 414)', () => {
    const [x, z] = [362, -141];
    expect(list.filter((p) => Math.hypot(p.x - x, p.z - z) < 11)).toEqual([]);
  });
  it('are boxes of flowers and seats where a street of stone is to be seen', () => {
    const low = list.filter((p) => p.type !== 'tree');
    const by = (p: { x: number; z: number }): string => nav.roads.edges.reduce((a, e) => (off(p, e.points) - e.width / 2 < off(p, a.points) - a.width / 2 ? e : a)).name;
    const stone = nav.roads.edges.filter((e) => A.stone.includes(e.name));
    for (const p of low) expect(Math.min(...stone.map((e) => off(p, e.points) - e.width / 2)), `${p.x},${p.z}`).toBeLessThan(A.kerb + 0.4);
    // (A side street's own tree may stand near its mouth.)
    expect(list.filter((p) => p.type === 'tree' && A.stone.includes(by(p))).length).toBeLessThan(3);
    expect(low.length > 14).toBe(dir === '');
    if (dir) return;
    expect(low.filter((p) => p.type === 'planter').length).toBeGreaterThan(low.filter((p) => p.type === 'bench').length);
    // Along the kerb.
    for (const p of low) {
      const e = stone.reduce((a, q) => (off(p, q.points) - q.width / 2 < off(p, a.points) - a.width / 2 ? q : a));
      const i = e.points.slice(1).reduce((m, _, j) => (off(p, e.points.slice(j, j + 2)) < off(p, e.points.slice(m, m + 2)) ? j : m), 0);
      const [a, b] = [e.points[i]!, e.points[i + 1]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      expect(Math.abs((Math.cos(p.h!) * (b[0] - a[0]) + Math.sin(p.h!) * (b[1] - a[1])) / l), `${p.x},${p.z}`).toBeGreaterThan(0.99);
    }
  });
  it('stand by the kerb, on the pavement, with room to go by on the side of the houses', () => {
    for (const p of list) {
      const at = `${p.x},${p.z}`;
      const kerb = Math.min(...nav.roads.edges.map((e) => off(p, e.points) - e.width / 2));
      expect(kerb, at).toBeGreaterThan(A.kerb - 0.1);
      expect(kerb, at).toBeLessThan(A.kerb + 0.4);
      for (const w of collision.walls) {
        if (inRing(w.ring, p.x, p.z)) expect.fail(`${at} is in a building`);
        const ring = [...Array(w.ring.length / 2).keys(), 0].map((i) => [w.ring[i * 2]!, w.ring[i * 2 + 1]!]);
        if (off(p, ring) < A.wall - 0.01) expect.fail(`${at} is against a wall`);
      }
      for (const e of nav.pavements.edges) if (off(p, e.points) < A.walk) expect.fail(`${at} is in the way of walkers`);
      expect(edgeDepth(nav.bounds, p.x, p.z), at).toBeGreaterThan(A.edge);
    }
  });
  it('clear of what stands there, of doors, starting places and the cut-throughs, and of one another', () => {
    for (const [i, p] of list.entries()) {
      for (const q of nav.props) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(A.prop - 0.01);
      for (const q of nav.venues) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(A.door);
      for (const q of nav.spawns) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(A.spawn);
      for (const q of list.slice(i + 1)) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(A.apart * 0.7);
    }
    if (!dir) for (const c of CUT_LIST) for (const p of list) expect(off(p, c.path)).toBeGreaterThan(2);
  });
});

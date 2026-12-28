import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMPACT, PEDS, TABLES } from '../src/config';
import { edgeDepth, inRing } from '../src/map/edge';
import { clearDoor, tableProps, withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { NAV } from './harness';

// GFX-MAP, step 111: not one of the town's cafes had a table outside.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const props = tableProps(NAV, COLLISION.walls);
const toSeg = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const lines = (l: { points: [number, number][] }[]): number[][] => l.flatMap((e) => e.points.slice(1).map((b, i) => [...e.points[i]!, ...b]));
const least = (l: number[][], x: number, z: number): number => Math.min(...l.map((s) => toSeg(x, z, s[0]!, s[1]!, s[2]!, s[3]!)));

describe('tables outside the cafes and pubs (GFX-MAP, step 111)', () => {
  it('are there, of both kinds, the same every time', () => {
    const n = (t: string): number => props.filter((p) => p.type === t).length;
    expect(n('table')).toBeGreaterThan(40);
    expect(n('barrel')).toBeGreaterThan(8);
    expect(props.length).toBeLessThan(780);
    expect(tableProps(NAV, COLLISION.walls)).toEqual(props);
    expect(withTables(NAV, COLLISION).props.filter((p) => !p.type.startsWith('drop_')).length).toBe(NAV.props.length + props.length);
  });
  it('stand where nobody walks, however far they step aside for somebody', () => {
    const walk = lines(NAV.pavements.edges as never);
    for (const p of props) for (const side of [-1, 0, 1]) {
      // The street side of what it covers. `h` faces the street along (sin h, -cos h).
      const half = TABLES.kinds[p.type]!.half * side;
      const f = TABLES.kinds[p.type]!.front;
      const [x, z] = [p.x + Math.sin(p.h!) * f + Math.cos(p.h!) * half, p.z - Math.cos(p.h!) * f + Math.sin(p.h!) * half];
      expect(least(walk, x, z), `${p.x},${p.z}`).toBeGreaterThan(PEDS.round.right + 0.2);
    }
  });
  it('stand against the shop, off the road, clear of doors, of what is there and of each other', () => {
    const wall = COLLISION.walls.flatMap((w) => w.ring.flatMap((_, i) => (i % 2 ? [] : [[w.ring[i]!, w.ring[i + 1]!, w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!]])));
    for (const p of props) {
      expect(COLLISION.walls.some((w) => inRing(w.ring, p.x, p.z)), `${p.x},${p.z}`).toBe(false);
      const d = least(wall, p.x, p.z);
      expect(d, `${p.x},${p.z}`).toBeGreaterThan(0.36);
      expect(d, `${p.x},${p.z}`).toBeLessThan(0.75);
      for (const e of NAV.roads.edges) for (let i = 1; i < e.points.length; i++) expect(toSeg(p.x, p.z, ...e.points[i - 1]!, ...e.points[i]!) - e.width / 2).toBeGreaterThan(1);
      for (const v of [...NAV.venues, ...NAV.spawns]) expect(Math.hypot(v.x - p.x, v.z - p.z)).toBeGreaterThanOrEqual(TABLES.doorClear);
      for (const q of [...NAV.props, ...props]) if (q !== p) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThanOrEqual(TABLES.propClear);
      expect(edgeDepth(NAV.bounds, p.x, p.z)).toBeGreaterThan(TABLES.edge);
    }
  });
  it('are felt by a bike that rides into one', () => {
    for (const t of ['table', 'barrel']) expect(IMPACT.soft[t]!.keep).toBeLessThan(1);
  });
  it('leave the way in open', () => {
    expect(clearDoor(0.5, 6, [])).toBe(0.5);
    const at = (door: number, w: number): number => 0.34 + (w - 0.68) * door;
    for (const [w, taken] of [[6, [3]], [6, [1.3]], [9, [4.5, 7]], [5, [1.3]]] as const) {
      const x = at(clearDoor(0.5, w, taken), w);
      for (const t of taken) expect(Math.abs(x - t), `${w} ${taken}`).toBeGreaterThanOrEqual(TABLES.door - 1e-6);
      expect(x).toBeGreaterThan(0.86);
      expect(x).toBeLessThan(w - 0.86);
    }
    // Nowhere clear: as it was.
    expect(clearDoor(0.5, 3, [1.5])).toBe(0.5);
  });
});

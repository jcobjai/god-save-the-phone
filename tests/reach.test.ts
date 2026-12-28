import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ReachGrid } from '../src/map/reach';
import type { CollisionData } from '../src/map/types';
import { tubeDoors } from '../src/sim/tube';
import { NAV, makeGame } from './harness';
import { STAGE } from '../src/map/stage';

describe('getting about', () => {
  const grid = new ReachGrid(NAV, JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData);
  const can = (x: number, z: number): boolean => grid.has(x, z);
  const B = NAV.bounds;
  const inside = (x: number, z: number): boolean => x > B.minX + 4 && x < B.maxX - 4 && z > B.minZ + 4 && z < B.maxZ - 4;
  it('every named street inside the map can be ridden into', () => {
    for (const e of NAV.roads.edges) {
      if (!e.name) continue;
      for (let i = 0; i + 1 < e.points.length; i++) {
        const x = (e.points[i]![0] + e.points[i + 1]![0]) / 2;
        const z = (e.points[i]![1] + e.points[i + 1]![1]) / 2;
        if (!inside(x, z)) continue;
        expect([[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([dx, dz]) => can(x + dx!, z + dz!)), `${e.name} at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(true);
      }
    }
  });
  it('so can every spawn, shop door, stash and pickup', () => {
    const { g } = makeGame();
    for (const s of NAV.spawns) expect(can(s.x, s.z)).toBe(true);
    for (const v of NAV.venues) expect(can(v.x, v.z), v.name).toBe(true);
    for (const k of ['steak', 'fashion']) expect(NAV.venues.filter((v) => v.kind === k && can(v.x, v.z)), k).toHaveLength(3);
    for (const d of tubeDoors(NAV)) expect(can(d.x, d.z), d.name).toBe(true);
    for (const s of g.stashes) expect([[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([dx, dz]) => can(s.x + dx!, s.z + dz!)), s.name).toBe(true);
    for (const p of g.pickups) expect([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => can(p.x + dx!, p.z + dz!)), `can at ${p.x}, ${p.z}`).toBe(true);
  });
});

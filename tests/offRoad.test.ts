import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drawnRoad } from '../scripts/lib/drawnRoad';
import { offRoad } from '../scripts/lib/offRoad';
import { BAKE } from '../src/config';
import type { Pt } from '../src/map/geom2d';
import { CUT_LIST } from '../src/map/cuts';
import { EDGE_PLAN, edgeDepth } from '../src/map/edge';
import { STAGE } from '../src/map/stage';
import type { CollisionData, NavData } from '../src/map/types';
import { inRing } from '../src/slice/over';

// GFX-MAP, step 97: ninety-odd trees, cycle racks, post boxes and phone boxes stood in the road.
describe('what stands in the street stands on the pavement', () => {
  // A road 6 m wide running north, its outline with the road on its left.
  const ring: Pt[] = [[-3, -50], [3, -50], [3, 50], [-3, 50]];
  const edges = ring.map((a, i) => ({ a, b: ring[(i + 1) % 4]! }));
  const free = (): boolean => false;
  const body = (type: string): number => BAKE.offRoad.body[type] ?? BAKE.offRoad.least;
  it('steps over the nearer kerb, no further than it must, all of it clear of the road', () => {
    const got = offRoad([{ type: 'post_box', x: 2, z: 5 }], edges, free);
    expect(got.gone).toHaveLength(0);
    const p = got.kept[0]!;
    expect(p.x).toBeGreaterThanOrEqual(3 + body('post_box') - 0.01);
    expect(p.x).toBeLessThan(3 + body('post_box') + 0.4);
    expect(Math.abs(p.z - 5)).toBeLessThan(0.6);
  });
  it('is left where it is if it is off the road, and on an island whatever stands there', () => {
    const was = [{ type: 'tree', x: 6, z: 0 }, { type: 'keepleft', x: 0, z: 0 }];
    expect(offRoad(was.map((p) => ({ ...p })), edges, free).kept).toEqual(was);
  });
  it('goes round what is there already, a wall or another thing', () => {
    const wall = offRoad([{ type: 'bin', x: 2.5, z: 0 }], edges, (p) => p[0] > 0);
    expect(wall.kept[0]!.x).toBeLessThan(-3);
    const { kept } = offRoad([{ type: 'bike_rack', x: 2.8, z: 0 }, { type: 'bike_rack', x: 2.9, z: 0.1 }, { type: 'lamp', x: 3.6, z: 0 }], edges, free);
    for (const [i, a] of kept.entries()) for (const b of kept.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.7);
  });
  it('is left out if there is no pavement in reach, and is the same object when it moves', () => {
    expect(offRoad([{ type: 'tree', x: 0, z: 0 }], edges, () => true).gone).toHaveLength(1);
    const p = { type: 'tree', x: 2, z: 0 };
    expect(offRoad([p], edges, free).kept[0]).toBe(p);
  });

  // Step 354: crossing lights, a bus stop, cycle racks and post boxes stood inside houses, where nobody saw them.
  it('comes out of the wall it is mapped in, and is left out if it is deep in the house', () => {
    const walled = (p: Pt): boolean => p[0] > 5;
    const { kept, gone } = offRoad([{ type: 'bus_stop', x: 5.4, z: 0 }, { type: 'bike_rack', x: 14, z: 0 }], edges, (p, b) => p[0] + b > 5, walled);
    expect(gone.map((p) => p.type)).toEqual(['bike_rack']);
    expect(kept[0]!.x).toBeLessThanOrEqual(5 - body('bus_stop'));
    expect(kept[0]!.x).toBeGreaterThanOrEqual(3 + body('bus_stop') - 0.01);
  });

  it.skipIf(!existsSync(`public/${STAGE.mapDir}/nav.json`))('is in no house on the map', () => {
    const nav = JSON.parse(readFileSync(`public/${STAGE.mapDir}/nav.json`, 'utf8')) as NavData;
    const { walls } = JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData;
    const houses = walls.filter((w) => !w.hand && w.y0 < 1.5 && w.y1 > 2);
    const bad = nav.props.filter((p) => houses.some((w) => inRing(w.ring, p.x, p.z)));
    expect(bad.map((p) => `${p.type} ${p.x}, ${p.z}`)).toEqual([]);
  });

  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('all over the map', () => {
    const nav = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    const road = drawnRoad(`public/${STAGE.mapDir}/city.glb`);
    expect(road.triangles).toBeGreaterThan(1000);
    // Step 242: and the posts of the ways through, and what of the closures stands on the pavement (planned apart from the bake).
    const planned = [...CUT_LIST.flatMap((c) => c.signs.map((s) => ({ type: `post of ${c.name}`, x: s.x, z: s.z }))), ...[...EDGE_PLAN.signs, ...EDGE_PLAN.panels].filter((s) => s.y > 0.1).map((s) => ({ type: 'closure', x: s.x, z: s.z }))];
    const bad = [...nav.props.filter((p) => p.type !== 'keepleft' && edgeDepth(nav.bounds, p.x, p.z) > -8), ...planned].filter((p) => road.at(p.x, p.z));
    expect(bad.map((p) => `${p.type} ${p.x}, ${p.z}`)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GFX } from '../src/config';
import { PAV, marketRect } from '../src/map/marketPlan';
import { marketLights } from '../src/map/porticoLights';
import type { CollisionWall, NavData, NavProp } from '../src/map/types';
import { wallLights } from '../src/map/wallLights';
import { lightBelow } from '../src/render/Dressing';
import { FINE_PROPS } from '../src/slice/fineList';

// GFX-MAP, step 361: the courts and back lanes no street lamp reaches were black by night: only the rider's own lamp showed them.
const W = GFX.wallLamp;
const box = (x0: number, z0: number, x1: number, z1: number, y1 = 12): CollisionWall => ({ y0: 0, y1, ring: [x0, z0, x1, z0, x1, z1, x0, z1] });
/** A lane 5 m wide along z = 0, with houses on both sides. */
const houses = [box(-60, 2.5, 60, 12), box(-60, -12, 60, -2.5)];
const lane = (props: NavProp[] = [], more: object = {}): NavData =>
  ({ props, shops: [], bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, roads: { nodes: [], edges: [] }, pavements: { nodes: [], edges: [{ a: 0, b: 1, points: [[-50, 0], [50, 0]], kind: 'footway' }] }, ...more }) as unknown as NavData;

describe('lamps on the walls of dark lanes', () => {
  const lights = wallLights(lane(), houses);
  it('hang on the houses beside it, facing it, and leave no part of it dark', () => {
    expect(lights.length).toBeGreaterThan(3);
    for (const p of lights) {
      expect(Math.abs(p.z)).toBeCloseTo(2.5, 1);
      expect(-Math.cos(p.h!) * Math.sign(p.z)).toBeCloseTo(-1, 3);
      expect(p.y).toBeGreaterThan(3);
      for (const q of lights) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(W.apart * 0.7);
    }
    for (let x = -48; x <= 48; x += 2) expect(Math.min(...lights.map((p) => Math.hypot(p.x - x, p.z)))).toBeLessThan(W.dark + 1);
  });
  it('but not where a street lamp or a shop window lights it already, unless there is a wall between', () => {
    const by = (l: NavProp[], x: number): number => Math.min(...l.map((p) => Math.abs(p.x - x)));
    const lamp = { type: 'lamp', x: 0, z: 1.8, h: 0 };
    expect(by(wallLights(lane([lamp]), houses), 0)).toBeGreaterThan(W.dark - 2);
    const shop = [2, 2.5, -2, 2.5, 'cafe', null, 0];
    expect(by(wallLights(lane([], { shops: [shop] }), houses), 0)).toBeGreaterThan(3);
    // One in the next street.
    expect(wallLights(lane([{ type: 'lamp', x: 0, z: 14, h: 0 }]), houses).length).toBe(lights.length);
  });
  it('nor along the pavement of a street, which has its own, nor past the edge of the map', () => {
    const street = { points: [[-50, -1.5], [50, -1.5]], width: 6 };
    const lamp = (x: number): NavProp => ({ type: 'lamp', x, z: 1.8, h: 0 });
    expect(wallLights(lane([-45, -15, 15, 45].map(lamp), { roads: { nodes: [], edges: [street] } }), houses)).toEqual([]);
    // One with no lamp in it at all is as dark as a lane.
    expect(wallLights(lane([], { roads: { nodes: [], edges: [street] } }), houses).length).toBeGreaterThan(3);
    expect(wallLights(lane([], { roads: { nodes: [], edges: [{ ...street, alley: true }] } }), houses).length).toBeGreaterThan(3);
    expect(wallLights(lane([], { bounds: { minX: -100, maxX: 0, minZ: -50, maxZ: 50 } }), houses).every((p) => p.x < 0)).toBe(true);
  });
  it('nor on a garden wall, nor out in the open, nor within a house', () => {
    expect(wallLights(lane(), [box(-60, 2.5, 60, 3, 2.4)])).toEqual([]);
    expect(wallLights(lane(), [])).toEqual([]);
    expect(wallLights(lane(), [box(-60, -12, 60, 12)])).toEqual([]);
  });
  // Step 527: they hung across the windows of the market hall and in the church's brickwork, by its outline on the map.
  it('nor on what is built by hand, whose walls are not where the map has them', () => {
    expect(wallLights(lane(), houses.map((w) => ({ ...w, hand: 'market' })))).toEqual([]);
    for (const p of wallLights(lane(), [houses[0]!, { ...houses[1]!, hand: 'market' }])) expect(p.z).toBeCloseTo(2.5, 1);
  });
  it('the market\'s corner lodges have one beside each window', () => {
    const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
    const r = marketRect(nav)!;
    const own = marketLights(nav).filter((p) => p.type === 'wall_lamp');
    expect(own).toHaveLength(8);
    for (const p of own) {
      const [dx, dz] = [p.x - r.c[0], p.z - r.c[1]];
      const [x, z] = [dx * r.u[0] + dz * r.u[1], dz * r.u[0] - dx * r.u[1]];
      const end = Math.abs(Math.abs(x) - r.L / 2) < 0.02;
      expect(end || Math.abs(Math.abs(z) - r.W / 2) < 0.02).toBe(true);
      // Clear of the window and its stone, and of the corner.
      const off = Math.abs(end ? r.W / 2 - Math.abs(z) - PAV / 2 : r.L / 2 - Math.abs(x) - PAV / 2);
      expect(off).toBeGreaterThan(GFX.market.lodge.wide / 2 + 0.5);
      expect(off).toBeLessThan(PAV / 2 - 0.9);
      // Facing out.
      expect(Math.sin(p.h!) * dx - Math.cos(p.h!) * dz).toBeGreaterThan(20);
    }
  });
  it('nor only to the side: a court is lit from the wall at the end of the way into it', () => {
    const at = wallLights(lane([], { pavements: { nodes: [], edges: [{ a: 0, b: 1, points: [[0, 0], [40, 0]], kind: 'footway' }] } }), [box(48, -20, 60, 20)]);
    expect(at.map((p) => p.x)).toEqual([48]);
    expect(Math.sin(at[0]!.h!)).toBeCloseTo(-1, 3);
  });
  it('light the ground before them, and have a fine model', () => {
    const l = lightBelow('wall_lamp', undefined, 3, 4, 0)!;
    expect(l.x).toBe(3);
    expect(l.z).toBeLessThan(4);
    expect(FINE_PROPS.has('wall_lamp')).toBe(true);
  });
});

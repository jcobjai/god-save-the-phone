import { beforeAll, describe, expect, it } from 'vitest';
import { BIKE, SIM, TRAFFIC, TRAFFIC_MODEL } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavGraph, RoadEdge } from '../src/map/types';
import type { VehicleKind } from '../src/map/tiles';
import { PhysicsWorld, RAPIER } from '../src/physics/PhysicsWorld';
import { Bike } from '../src/sim/Bike';
import { NEUTRAL_INPUT } from '../src/sim/bikeModel';
import { Traffic } from '../src/sim/Traffic';

const DT = 1 / SIM.hz;
const graph: NavGraph<RoadEdge> = { nodes: [[-400, 0], [400, 0]], edges: [{ a: 0, b: 1, points: [[-400, 0], [400, 0]], name: 'r', class: 'primary', width: 12, oneway: false }] };

/** One vehicle heading east at (x, lane), and nobody else. */
function one(kind: VehicleKind, x: number, speed: number): Traffic {
  const t = new Traffic(graph, new Rng(2), 1);
  Object.assign(t.cars[0]!, { active: true, kind, edge: 0, dist: 400 + x, dir: 1, speed, heading: Math.PI / 2, x, z: -TRAFFIC.laneOffset, px: x, pz: -TRAFFIC.laneOffset, pheading: Math.PI / 2 });
  return t;
}
/** How far a point is inside a vehicle's body (negative outside). */
function inside(t: Traffic, x: number, z: number): number {
  const c = t.cars[0]!;
  const k = TRAFFIC_MODEL.kinds[c.kind];
  const fx = Math.sin(c.heading);
  const fz = -Math.cos(c.heading);
  return Math.min(k.length / 2 - Math.abs((x - c.x) * fx + (z - c.z) * fz), k.width / 2 - Math.abs((x - c.x) * fz - (z - c.z) * fx));
}

describe('vehicles are solid', () => {
  const worlds: PhysicsWorld[] = [];
  beforeAll(async () => {
    for (let i = 0; i < 24; i++) worlds.push(await PhysicsWorld.create(DT));
  });

  /** The real bike, on a slab, ridden at a vehicle. */
  const rig = (x: number, z: number, heading: number, wall?: { x: number; z: number; hx: number; hz: number }) => {
    const physics = worlds.pop()!;
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1, 0).setCollisionGroups((BIKE.groundGroup << 16) | 0xffff));
    if (wall) physics.world.createCollider(RAPIER.ColliderDesc.cuboid(wall.hx, 3, wall.hz).setTranslation(wall.x, 3, wall.z));
    physics.step();
    const bike = new Bike(physics, { minX: -450, maxX: 450, minZ: -450, maxZ: 450 }, { x, z, heading });
    return { physics, bike };
  };
  const tick = (t: Traffic, bike: Bike, physics: PhysicsWorld, throttle: number): void => {
    bike.step({ ...NEUTRAL_INPUT, throttle }, DT);
    t.step(DT, { x: bike.curr.x, z: bike.curr.z, vx: bike.motion.vx, vz: bike.motion.vz });
    if (t.contact) bike.shove(t.contact);
    physics.step();
  };

  it('cannot be ridden into, from the front, the back or the side, however long you lean on them', () => {
    for (const kind of ['car', 'cab', 'van', 'bus'] as const)
      for (const [x, z, heading] of [[16, -TRAFFIC.laneOffset, -Math.PI / 2], [-16, -TRAFFIC.laneOffset, Math.PI / 2], [1, 10, 0], [0.5, -14, Math.PI]] as const) {
        const { physics, bike } = rig(x, z, heading);
        const t = one(kind, 0, 0);
        let most = -9;
        for (let i = 0; i < 60 * 6; i++) {
          // Held where it is: what matters is that the bike is kept out.
          t.cars[0]!.speed = 0;
          tick(t, bike, physics, 1);
          most = Math.max(most, inside(t, bike.curr.x, bike.curr.z));
        }
        expect(most, `${kind} from ${x},${z}`).toBeLessThan(0.05);
      }
  });

  it('stop short of a rider sitting in the road', () => {
    for (const kind of ['car', 'cab', 'van', 'bus'] as const) {
      const { physics, bike } = rig(40, -TRAFFIC.laneOffset, Math.PI / 2);
      const t = one(kind, 0, TRAFFIC.speed);
      for (let i = 0; i < 60 * 12; i++) tick(t, bike, physics, 0);
      expect(inside(t, bike.curr.x, bike.curr.z), kind).toBeLessThan(-2);
      expect(t.cars[0]!.speed).toBe(0);
      expect(Math.hypot(bike.curr.x - 40, bike.curr.z + TRAFFIC.laneOffset), kind).toBeLessThan(0.05);
    }
  });

  it('have their brake lamps on while they stop and wait for a rider, and off on a clear road (GFX-MAP, step 22)', () => {
    const { physics, bike } = rig(40, -TRAFFIC.laneOffset, Math.PI / 2);
    const t = one('car', 0, TRAFFIC.speed);
    tick(t, bike, physics, 0);
    expect(t.cars[0]!.braking).toBe(false);
    for (let i = 0; i < 60 * 12; i++) tick(t, bike, physics, 0);
    expect(t.cars[0]!.braking).toBe(true);
  });

  it('one that is on top of you puts you out to the side, and never through a wall', () => {
    const { physics, bike } = rig(1, -TRAFFIC.laneOffset + 0.6, 0);
    const t = one('bus', 0, 0);
    for (let i = 0; i < 60; i++) tick(t, bike, physics, 0);
    expect(inside(t, bike.curr.x, bike.curr.z)).toBeLessThan(0.05);
    const pinned = rig(1, 0.4, 0, { x: 0, z: 1.5, hx: 30, hz: 0.5 });
    const u = one('bus', 0, TRAFFIC.speed);
    for (let i = 0; i < 120; i++) tick(u, pinned.bike, pinned.physics, 0);
    expect(pinned.bike.curr.z).toBeLessThan(1);
  });

  it('queue without overlapping', () => {
    for (const kind of ['car', 'van', 'bus'] as const) {
      const t = new Traffic(graph, new Rng(2), 2);
      for (const [i, x] of [0, 60].entries()) Object.assign(t.cars[i]!, { active: true, kind, edge: 0, dist: 400 + x, dir: 1, speed: i ? 0 : TRAFFIC.speed, heading: Math.PI / 2, x, z: -TRAFFIC.laneOffset, px: x, pz: -TRAFFIC.laneOffset, pheading: Math.PI / 2 });
      for (let i = 0; i < 60 * 12; i++) {
        // The one in front has stopped for somebody.
        t.step(DT, { x: 60 + TRAFFIC_MODEL.kinds[kind].length / 2 + 3, z: -TRAFFIC.laneOffset, vx: 0, vz: 0 });
      }
      expect(t.cars[1]!.x - t.cars[0]!.x, kind).toBeGreaterThan(TRAFFIC_MODEL.kinds[kind].length + 0.5);
    }
  });

  it('say so once for each time you hit them', () => {
    const { physics, bike } = rig(-16, -TRAFFIC.laneOffset, Math.PI / 2);
    const t = one('van', 0, 0);
    let hits = 0;
    for (let i = 0; i < 60 * 6; i++) {
      t.cars[0]!.speed = 0;
      tick(t, bike, physics, 1);
      hits += t.crashes.length;
    }
    expect(hits).toBe(1);
  });
});

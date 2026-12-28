import { beforeAll, describe, expect, it } from 'vitest';
import { BIKE, SIM } from '../src/config';
import { PhysicsWorld, RAPIER } from '../src/physics/PhysicsWorld';
import { Bike } from '../src/sim/Bike';
import { type BikeInput, NEUTRAL_INPUT, angleDelta, createMotion, forwardSpeed, lateralSpeed, shouldReset, stepMotion } from '../src/sim/bikeModel';
import { mapBikeInput, type RawControls } from '../src/sim/controls';

const DT = 1 / SIM.hz;
const input = (over: Partial<BikeInput>): BikeInput => ({ ...NEUTRAL_INPUT, ...over });

/** Integrate the pure model on open ground, returning the path's end point. */
function run(m: ReturnType<typeof createMotion>, inp: BikeInput, seconds: number, pos = { x: 0, z: 0 }): { x: number; z: number } {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    stepMotion(m, inp, DT, true);
    pos.x += m.vx * DT;
    pos.z += m.vz * DT;
  }
  return pos;
}

describe('bike handling model', () => {
  it('accelerates north (-Z) from heading 0 and tops out at max speed', () => {
    const m = createMotion(0);
    const p = run(m, input({ throttle: 1 }), 8);
    expect(p.z).toBeLessThan(-50);
    expect(Math.abs(p.x)).toBeLessThan(1e-6);
    expect(forwardSpeed(m)).toBeCloseTo(BIKE.maxSpeed, 1);
  });

  it('steering right turns clockwise: heading grows and the bike moves east', () => {
    const m = createMotion(0);
    run(m, input({ throttle: 1 }), 1);
    const p = run(m, input({ throttle: 1, steer: 1 }), 1);
    expect(m.heading).toBeGreaterThan(0.5);
    expect(p.x).toBeGreaterThan(0.5);
    expect(m.lean).toBeGreaterThan(0.05);
  });

  it('steering left is the mirror image', () => {
    const a = createMotion(0);
    const b = createMotion(0);
    run(a, input({ throttle: 1 }), 1);
    run(b, input({ throttle: 1 }), 1);
    const pa = run(a, input({ throttle: 1, steer: 1 }), 1.5);
    const pb = run(b, input({ throttle: 1, steer: -1 }), 1.5);
    expect(b.heading).toBeCloseTo(-a.heading, 6);
    expect(pb.x).toBeCloseTo(-pa.x, 6);
    expect(b.lean).toBeCloseTo(-a.lean, 6);
  });

  it('cannot spin on the spot', () => {
    const m = createMotion(1);
    run(m, input({ steer: 1 }), 1);
    expect(m.heading).toBe(1);
  });

  it('brakes to a stop, then reverses slowly', () => {
    const m = createMotion(0);
    run(m, input({ throttle: 1 }), 4);
    run(m, input({ brake: 1 }), 1.2);
    expect(Math.abs(forwardSpeed(m))).toBeLessThan(BIKE.maxReverseSpeed + 0.01);
    run(m, input({ brake: 1 }), 3);
    expect(forwardSpeed(m)).toBeCloseTo(-BIKE.maxReverseSpeed, 2);
  });

  it('grips in a gentle turn but breaks traction at full lock near top speed, then recovers', () => {
    const m = createMotion(0);
    run(m, input({ throttle: 1 }), 8);
    run(m, input({ throttle: 1, steer: 0.4 }), 1);
    expect(m.sliding).toBe(false);
    run(m, input({ throttle: 1, steer: 1 }), 0.6);
    expect(m.sliding).toBe(true);
    expect(Math.abs(lateralSpeed(m))).toBeGreaterThan(1);
    run(m, input({ throttle: 1 }), 1.5);
    expect(m.sliding).toBe(false);
    expect(Math.abs(lateralSpeed(m))).toBeLessThan(0.2);
  });

  it('boost lifts the top speed for a short while, then needs a recharge', () => {
    const m = createMotion(0);
    run(m, input({ throttle: 1 }), 8);
    run(m, input({ throttle: 1, boost: true }), BIKE.boostTank - 0.1);
    expect(forwardSpeed(m)).toBeGreaterThan(BIKE.maxSpeed + 2);
    expect(forwardSpeed(m)).toBeLessThanOrEqual(BIKE.boostMaxSpeed + 1e-6);
    run(m, input({ throttle: 1, boost: true }), 1.5);
    expect(m.boosting).toBe(false);
    expect(m.charge).toBeLessThan(BIKE.boostTank);
    expect(forwardSpeed(m)).toBeLessThan(BIKE.maxSpeed + 0.5);
  });

  it('is deterministic', () => {
    const a = createMotion(0.3);
    const b = createMotion(0.3);
    const script: BikeInput[] = [input({ throttle: 1 }), input({ throttle: 1, steer: -1 }), input({ handbrake: true, steer: 1 }), input({ brake: 1 })];
    for (const s of script) {
      run(a, s, 0.7);
      run(b, s, 0.7);
    }
    expect(a).toEqual(b);
  });
});

describe('reset rule', () => {
  const bounds = { minX: -100, maxX: 100, minZ: -50, maxZ: 50 };
  it('keeps a bike that is inside the bounds and on the ground', () => {
    expect(shouldReset(0, 0, 0, bounds)).toBe(false);
    expect(shouldReset(99, 0.14, -49, bounds)).toBe(false);
  });
  it('resets when under the world, outside the bbox, or NaN', () => {
    expect(shouldReset(0, BIKE.fallResetY - 1, 0, bounds)).toBe(true);
    expect(shouldReset(100 + BIKE.outOfBoundsMargin + 1, 0, 0, bounds)).toBe(true);
    expect(shouldReset(0, 0, -50 - BIKE.outOfBoundsMargin - 1, bounds)).toBe(true);
    expect(shouldReset(Number.NaN, 0, 0, bounds)).toBe(true);
  });
});

describe('control mapping', () => {
  const raw: RawControls = { up: false, down: false, left: false, right: false, handbrake: false, shift: false, stickX: 0, rt: 0, lt: 0, padA: 0, padBoost: 0 };
  it('maps keyboard', () => {
    expect(mapBikeInput({ ...raw, up: true, right: true, handbrake: true })).toEqual({ throttle: 1, brake: 0, steer: 1, handbrake: true, boost: false });
    expect(mapBikeInput({ ...raw, down: true, left: true, shift: true })).toEqual({ throttle: 0, brake: 1, steer: -1, handbrake: false, boost: true });
  });
  it('maps a gamepad with analogue triggers and stick', () => {
    expect(mapBikeInput({ ...raw, rt: 0.6, lt: 0.2, stickX: -0.5, padA: 1, padBoost: 1 })).toEqual({
      throttle: 0.6,
      brake: 0.2,
      steer: -0.5,
      handbrake: true,
      boost: true,
    });
  });
});

describe('angleDelta', () => {
  it('takes the short way round', () => {
    expect(angleDelta(0.1, -0.1)).toBeCloseTo(0.2);
    expect(angleDelta(-3.1, 3.1)).toBeCloseTo(2 * Math.PI - 6.2);
    expect(Math.abs(angleDelta(7 * Math.PI, 0))).toBeCloseTo(Math.PI);
  });
});

describe('bike against Rapier colliders', () => {
  let physics: PhysicsWorld;
  const bounds = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 };
  const KERB = 0.14;

  beforeAll(async () => {
    physics = await PhysicsWorld.create(DT);
    const w = physics.world;
    // Ground with its top at y = 0, but only out to x = 100: beyond that is a hole in the world.
    w.createCollider(RAPIER.ColliderDesc.cuboid(100, 1, 200).setTranslation(0, -1, 0).setCollisionGroups((BIKE.groundGroup << 16) | 0xffff));
    // A building face across the road 40 m north of the origin.
    w.createCollider(RAPIER.ColliderDesc.cuboid(30, 10, 1).setTranslation(0, 10, -41));
    // A raised pavement (kerb) to the east, as a trimesh like the baked one: top quad + kerb face.
    const x0 = 20;
    const verts = new Float32Array([x0, KERB, -30, 60, KERB, -30, 60, KERB, 30, x0, KERB, 30, x0, 0, -30, x0, 0, 30]);
    w.createCollider(RAPIER.ColliderDesc.trimesh(verts, new Uint32Array([0, 2, 1, 0, 3, 2, 4, 5, 3, 4, 3, 0])).setCollisionGroups((BIKE.groundGroup << 16) | 0xffff));
    physics.step();
  });

  const ride = (bike: Bike, inp: BikeInput, seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      bike.step(inp, DT);
      physics.step();
    }
  };

  it('rests on the road without sinking or drifting', () => {
    const bike = new Bike(physics, bounds, { x: 0, z: 0, heading: 0 });
    ride(bike, NEUTRAL_INPUT, 1);
    expect(bike.grounded).toBe(true);
    expect(bike.curr.y).toBeCloseTo(0, 1);
    expect(Math.hypot(bike.curr.x, bike.curr.z)).toBeLessThan(0.01);
    bike.dispose();
  });

  it('is stopped by a building at full boost instead of tunnelling', () => {
    const bike = new Bike(physics, bounds, { x: 0, z: 0, heading: 0 });
    ride(bike, input({ throttle: 1, boost: true }), 6);
    // Wall face is at z = -40; the capsule must stay on the south side of it.
    expect(bike.curr.z).toBeGreaterThan(-40);
    expect(bike.curr.z).toBeLessThan(-39);
    expect(Math.abs(bike.speed)).toBeLessThan(0.5);
    expect(bike.resets).toBe(0);
    bike.dispose();
  });

  it('hops up a kerb and turns over, and is back on its wheels (STUNTS)', () => {
    const bike = new Bike(physics, bounds, { x: 0, z: 20, heading: Math.PI / 2 });
    ride(bike, input({ throttle: 1 }), 1.9);
    ride(bike, input({ throttle: 1, stunt: true }), 0.1);
    let top = 0;
    for (let i = 0; i < 90; i++) {
      ride(bike, input({ brake: i > 6 && i < 14 ? 1 : 0 }), DT);
      top = Math.max(top, bike.curr.air ?? 0);
      expect(bike.motion.stunt.note?.what).not.toBe('fell');
    }
    expect(top).toBeGreaterThan(1);
    expect(bike.curr).toMatchObject({ air: 0, flip: 0, wheelie: 0 });
    expect(bike.curr.x).toBeGreaterThan(20);
    expect(bike.curr.y).toBeCloseTo(KERB, 2);
    // Put somewhere else with the button still down: nothing until it is pressed again.
    bike.placeAt({ x: 0, z: 20, heading: Math.PI / 2 });
    ride(bike, input({ throttle: 1, stunt: true }), 2);
    expect(bike.motion.stunt.mode).toBe('ride');
    bike.dispose();
  });

  it('slides along a wall hit at an angle', () => {
    const bike = new Bike(physics, bounds, { x: -10, z: -20, heading: 0.6 });
    ride(bike, input({ throttle: 1 }), 4);
    expect(bike.curr.z).toBeGreaterThan(-40);
    expect(bike.curr.x).toBeGreaterThan(5);
    bike.dispose();
  });

  it('mounts a kerb and drops back off it', () => {
    const bike = new Bike(physics, bounds, { x: 10, z: 0, heading: Math.PI / 2 });
    ride(bike, input({ throttle: 1 }), 2.2);
    expect(bike.curr.x).toBeGreaterThan(25);
    expect(bike.curr.y).toBeCloseTo(KERB, 1);
    expect(bike.grounded).toBe(true);
    // Brake, then reverse back down onto the road.
    ride(bike, input({ brake: 1 }), 8);
    expect(bike.curr.x).toBeLessThan(19);
    expect(bike.curr.y).toBeCloseTo(0, 1);
    bike.dispose();
  });

  it('takes a kerb in one clean step: no hop, no dip, no air, at any speed or angle, up or down', () => {
    for (const speed of [3, 6, 10, 15, 25])
      for (const turn of [0, 0.5, 1, 1.35])
        for (const way of [1, -1]) {
          const heading = (way > 0 ? Math.PI / 2 : -Math.PI / 2) + turn;
          const bike = new Bike(physics, bounds, { x: way > 0 ? 19 : 21, z: 0, heading, y: way > 0 ? 0 : KERB });
          bike.motion.vx = Math.sin(heading) * speed;
          bike.motion.vz = -Math.cos(heading) * speed;
          let steps = 0;
          for (let i = 0; i < 90; i++) {
            const v = Math.hypot(bike.motion.vx, bike.motion.vz);
            bike.step(NEUTRAL_INPUT, DT);
            expect(bike.grounded).toBe(true);
            expect(Math.min(Math.abs(bike.curr.y), Math.abs(bike.curr.y - KERB))).toBeLessThan(0.001);
            if (Math.abs(bike.curr.y - bike.prev.y) > 0.01) steps++;
            else if (way < 0 && Math.abs(bike.curr.x - 20) < 2) expect(Math.hypot(bike.motion.vx, bike.motion.vz)).toBeGreaterThan(v - 0.35);
          }
          expect(steps, `${speed} ${turn} ${way}`).toBeLessThanOrEqual(1);
          bike.dispose();
        }
  });

  it('resets to the spawn after riding off the edge of the world', () => {
    const spawn = { x: 80, z: 100, heading: Math.PI / 2 };
    const bike = new Bike(physics, bounds, spawn);
    ride(bike, input({ throttle: 1 }), 6);
    expect(bike.resets).toBeGreaterThanOrEqual(1);
    expect(bike.curr.y).toBeGreaterThan(BIKE.fallResetY);
    expect(bike.curr.x).toBeLessThan(105);
    bike.dispose();
  });
});

describe('corner slip (FB-1211-6)', () => {
  let physics: PhysicsWorld;
  const bounds = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 };

  beforeAll(async () => {
    physics = await PhysicsWorld.create(DT);
    const w = physics.world;
    w.createCollider(RAPIER.ColliderDesc.cuboid(100, 1, 100).setTranslation(0, -1, 0).setCollisionGroups((BIKE.groundGroup << 16) | 0xffff));
    // A run of fronts along the north side of the street, face at z = -5; from x = 0 the next one stands 0.5 m proud.
    w.createCollider(RAPIER.ColliderDesc.cuboid(30, 10, 2).setTranslation(-30, 10, -7));
    w.createCollider(RAPIER.ColliderDesc.cuboid(30, 10, 2).setTranslation(30, 10, -6.5));
    physics.step();
  });

  const ride = (bike: Bike, inp: BikeInput, seconds: number): number => {
    let slowest = Infinity;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      bike.step(inp, DT);
      physics.step();
      if (i * DT > 1.5) slowest = Math.min(slowest, Math.abs(bike.speed));
    }
    return slowest;
  };

  it('eases round a front that stands a little proud instead of stopping dead on its corner', () => {
    // Hugging the fronts, nose a touch into them.
    const bike = new Bike(physics, bounds, { x: -12, z: -4.5, heading: Math.PI / 2 - 0.05 });
    const slowest = ride(bike, input({ throttle: 1 }), 3);
    // Past the corner at x = 0, outside the proud front, and never down to a crawl.
    expect(bike.curr.x).toBeGreaterThan(5);
    expect(bike.curr.z).toBeGreaterThan(-4.5);
    expect(slowest).toBeGreaterThan(4);
    bike.dispose();
  });

  it('still stops square on into a front', () => {
    const bike = new Bike(physics, bounds, { x: 10, z: 10, heading: 0 });
    ride(bike, input({ throttle: 1 }), 3);
    expect(Math.abs(bike.speed)).toBeLessThan(0.5);
    expect(bike.curr.z).toBeGreaterThan(-4.5);
    bike.dispose();
  });
});

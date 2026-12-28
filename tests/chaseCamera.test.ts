import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BIKE, CHASE_CAM, PHONE_PICTURE, SIM } from '../src/config';
import type { Input } from '../src/core/Input';
import { overhead } from '../src/map/overhead';
import { PhysicsWorld, RAPIER } from '../src/physics/PhysicsWorld';
import { ChaseCamera } from '../src/render/ChaseCamera';

const DT = 1 / SIM.hz;
/** What the lens has on a computer's screen (FB-1226-8): the numbers of `CHASE_CAM.wide`. */
const WIDE = CHASE_CAM.wide;
const still = { consumeMouseDelta: () => ({ dx: 0, dy: 0 }), getLook: () => ({ x: 0, y: 0 }), isDown: () => false, padButton: () => 0 } as unknown as Input;

// Leo, 24 December 2026: "會有畫面glitch". Coming round a corner the lens was inside the house on it for several frames: the
// orbit was only eased in towards the wall, and one thin ray looked for it.
describe('the chase camera and walls', () => {
  let physics: PhysicsWorld;
  let block: { x: number; y: number; z: number; hx: number; hy: number; hz: number }[] = [];
  beforeAll(async () => {
    physics = await PhysicsWorld.create(DT);
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1, 0).setCollisionGroups((BIKE.groundGroup << 16) | 0xffff));
    // A street 7 m wide going north, into one going east: a house on each corner, and one across the end.
    block = [
      { x: 28.5, y: 6, z: 20, hx: 25, hy: 6, hz: 20 },
      { x: -28.5, y: 6, z: 0, hx: 25, hy: 6, hz: 60 },
      { x: 0, y: 6, z: -32, hx: 90, hy: 6, hz: 25 },
    ];
    for (const b of block) physics.world.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z));
    physics.step();
  });
  const clear = (p: THREE.Vector3): number => Math.min(...block.map((b) => Math.hypot(Math.max(0, Math.abs(p.x - b.x) - b.hx), Math.max(0, Math.abs(p.y - b.y) - b.hy), Math.max(0, Math.abs(p.z - b.z) - b.hz))));

  /** Ridden up the street and round into the other at `v` m/s, passing `by` m from the corner in a turn of `r` m. */
  function ride(v: number, by: number, r: number): { clear: number; most: number; back: number } {
    const view = new THREE.PerspectiveCamera(65, 1.6, 0.2, 900);
    const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const cam = new ChaseCamera(view, still, physics, body);
    const off = r - (r - by) / Math.SQRT2;
    // The middle of the turn is inside the inner house's corner (3.5, 0).
    const [cx, cz] = [3.5 - off + r, r - off];
    let s = -20;
    const at = (d: number): { x: number; z: number; h: number } => {
      const arc = (Math.PI / 2) * r;
      if (d < 0) return { x: cx - r, z: cz - d, h: 0 };
      if (d > arc) return { x: cx + (d - arc), z: cz - r, h: Math.PI / 2 };
      const a = d / r;
      return { x: cx - Math.cos(a) * r, z: cz - Math.sin(a) * r, h: a };
    };
    const target = (): Parameters<ChaseCamera['snap']>[0] => {
      const p = at(s);
      return { x: p.x, y: 0, z: p.z, heading: p.h, steer: s > 0 && s < 1.57 * r ? 0.7 : 0, vx: Math.sin(p.h) * v, vz: -Math.cos(p.h) * v, speed: v };
    };
    cam.snap(target());
    const out = { clear: Infinity, most: 0, back: 0 };
    let was = cam.distance;
    for (; s < 30; s += v * DT) {
      cam.update(target(), DT);
      out.clear = Math.min(out.clear, clear(view.position));
      out.most = Math.max(out.most, Math.abs(cam.distance - was));
      was = cam.distance;
    }
    out.back = cam.distance;
    physics.world.removeRigidBody(body);
    return out;
  }

  for (const [v, by, r] of [[8, 0.6, 3], [12, 0.8, 4], [16, 1, 6], [6, 0.5, 2]] as const)
    it(`is never in the house on the corner, nor against it (${v} m/s, ${by} m by, ${r} m turn)`, () => {
      const o = ride(v, by, r);
      // (Mouldings and shopfronts stand a little out from the wall that is felt; the near plane is 0.2 m off.)
      expect(o.clear).toBeGreaterThan(0.3);
      // It is out again afterwards, and gets in without a jump of half its distance in one frame.
      expect(o.back).toBeGreaterThan(WIDE.distance - 0.5);
      expect(o.most).toBeLessThan(1.6);
    });

  it('looks straight ahead along a wall, and stays well back', () => {
    const view = new THREE.PerspectiveCamera(65, 1.6, 0.2, 900);
    const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const cam = new ChaseCamera(view, still, physics, body);
    for (let i = 0, z = 55; i < 150; i++, z -= 0.2) {
      const t = { x: -3.5 + 0.8, y: 0, z, heading: 0, steer: 0, vx: 0, vz: -12, speed: 12 };
      if (!i) cam.snap(t);
      else cam.update(t, DT);
      expect(Math.abs(cam.yaw)).toBeLessThan(0.03);
      if (i > 60) expect(cam.distance).toBeGreaterThan(WIDE.distance * 0.8);
    }
  });

  it('ducks under a house built over the way, and does not come up inside it (step 633)', () => {
    // As the map has it: the walls of what is overhead, and its underside.
    const over = { x: 0, y: 8, z: 200, hx: 3.4, hy: 5, hz: 9 };
    const c = physics.world.createCollider(RAPIER.ColliderDesc.trimesh(...overhead([{ ring: [-3.4, 191, 3.4, 191, 3.4, 209, -3.4, 209], y0: 13 }], 10)));
    physics.step();
    const view = new THREE.PerspectiveCamera(65, 1.6, 0.2, 900);
    const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const cam = new ChaseCamera(view, still, physics, body);
    let was = 0;
    for (let z = 235; z > 165; z -= 0.2) {
      const t = { x: 0.3, y: 0, z, heading: 0, steer: 0, vx: 0, vz: -12, speed: 12 };
      if (was) cam.update(t, DT);
      else cam.snap(t);
      const p = view.position;
      const near = Math.hypot(Math.max(0, Math.abs(p.x - over.x) - over.hx), Math.max(0, Math.abs(p.y - over.y) - over.hy), Math.max(0, Math.abs(p.z - over.z) - over.hz));
      expect(near).toBeGreaterThan(0.25);
      if (was) expect(Math.abs(cam.distance - was)).toBeLessThan(0.5);
      expect(cam.distance).toBeGreaterThan(4);
      was = cam.distance;
    }
    // ... and it is back up where it belongs.
    expect(view.position.y).toBeGreaterThan(WIDE.targetHeight + Math.sin(WIDE.elevation) * WIDE.distance * 0.95);
    physics.world.removeCollider(c, false);
    physics.step();
  });

  it('is not in a wall the rider has backed up against', () => {
    const view = new THREE.PerspectiveCamera(65, 1.6, 0.2, 900);
    const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const cam = new ChaseCamera(view, still, physics, body);
    cam.snap({ x: -3.5 + 0.55, y: 0, z: 10, heading: Math.PI / 2, steer: 0, vx: 0, vz: 0, speed: 0 });
    expect(clear(view.position)).toBeGreaterThan(0.1);
  });

  // Leo, 26 December 2026, on a 16:9 screen: "主角佔畫面太細 ... 會無咗重點".
  describe('how large the rider is', () => {
    /** Someone 1.75 m tall on open ground, `v` m/s for three seconds: how much of the picture's height they take, and where they stand in it (0 top, 1 bottom). */
    function rider(aspect: number, v: number, near = 1): { tall: number; head: number; feet: number; fov: number; distance: number } {
      const view = new THREE.PerspectiveCamera(65, aspect, 0.2, 900);
      const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
      const cam = new ChaseCamera(view, still, physics, body);
      cam.near = near;
      let z = 480;
      const t = (): Parameters<ChaseCamera['snap']>[0] => ({ x: 300, y: 0, z, heading: 0, steer: 0, vx: 0, vz: -v, speed: v });
      cam.snap(t());
      for (let i = 0; i < 180; i++, z -= v * DT) cam.update(t(), DT);
      view.updateMatrixWorld();
      const at = (y: number): number => (1 - new THREE.Vector3(300, y, z).project(view).y) / 2;
      physics.world.removeRigidBody(body);
      return { tall: at(0) - at(1.75), head: at(1.75), feet: at(0), fov: view.fov, distance: cam.distance };
    }

    for (const [name, aspect] of [['16:9', 16 / 9], ['16:10', 1.6], ['21:9', 21 / 9]] as const)
      it(`on a ${name} screen the rider is what the picture is of, at rest and at speed`, () => {
        const [rest, fast] = [rider(aspect, 0), rider(aspect, BIKE.maxSpeed)];
        expect(rest.tall).toBeGreaterThan(0.28);
        // (Even flat out they are larger than they used to be standing still: 0.186.)
        expect(fast.tall).toBeGreaterThan(0.19);
        // ... with the road ahead above them, and their wheels in the picture.
        for (const r of [rest, fast]) {
          expect(r.head).toBeGreaterThan(0.42);
          expect(r.feet).toBeLessThan(0.86);
        }
      });

    // Leo, the same day: more detail and life in it: out as the rider picks up speed, back to the usual as they slow, and plain to see ("要做得明顯少少").
    it('draws back as the rider picks up speed, more than it did, and eases in again as they slow', () => {
      const view = new THREE.PerspectiveCamera(65, 16 / 9, 0.2, 900);
      const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
      const cam = new ChaseCamera(view, still, physics, body);
      let z = 480;
      let step = 0;
      /** How far off the lens is, and how wide, after `seconds` at `v`. */
      const after = (v: number, seconds: number): [number, number] => {
        const t = (): Parameters<ChaseCamera['snap']>[0] => ({ x: 300, y: 0, z, heading: 0, steer: 0, vx: 0, vz: -v, speed: v });
        for (let i = 0; i < seconds * SIM.hz; i++, z -= v * DT) {
          const was = cam.distance;
          cam.update(t(), DT);
          step = Math.max(step, Math.abs(cam.distance - was));
        }
        return [cam.distance, view.fov];
      };
      cam.snap({ x: 300, y: 0, z, heading: 0, steer: 0, vx: 0, vz: 0, speed: 0 });
      const rest = after(0, 1);
      const [soon, fast] = [after(BIKE.maxSpeed, 0.25), after(BIKE.maxSpeed, 3)];
      const [slowing, slow] = [after(0, 0.25), after(0, 4)];
      physics.world.removeRigidBody(body);
      const [was, wasFov] = [CHASE_CAM.speedDistance / CHASE_CAM.distance, CHASE_CAM.speedFovDeg];
      for (const k of [0, 1] as const) {
        // Neither way at once, and all the way back.
        expect(soon[k]).toBeLessThan(rest[k] + (fast[k] - rest[k]) * 0.5);
        expect(slowing[k]).toBeGreaterThan(rest[k] + (fast[k] - rest[k]) * 0.5);
        expect(slow[k]).toBeCloseTo(rest[k], 1);
      }
      // Plainer than it was, and without a jerk in it.
      expect(fast[0] / rest[0] - 1).toBeGreaterThan(was * 1.5);
      expect(fast[1] - rest[1]).toBeGreaterThan(wasFov * 1.4);
      expect(step).toBeLessThan(0.05);
    });

    it('a phone held upright has the picture it had', () => {
      const r = rider(390 / 844, 0);
      expect(r.distance).toBeCloseTo(CHASE_CAM.distance, 2);
      expect(r.fov).toBeCloseTo(CHASE_CAM.fovDeg + PHONE_PICTURE.fov * (1 - 390 / 844), 1);
    });

    it('nor do the tutorial\'s own pictures change', () => {
      const r = rider(16 / 9, 0, 0.8);
      expect(r.distance).toBeCloseTo(CHASE_CAM.distance * 0.8, 2);
      expect(r.fov).toBeCloseTo(CHASE_CAM.fovDeg, 1);
    });
  });
});

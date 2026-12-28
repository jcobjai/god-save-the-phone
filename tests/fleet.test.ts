import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { POLICE_MODEL, TRAFFIC_MODEL, VEHICLES } from '../src/config';
import { Fleet } from '../src/render/Fleet';
import { RIDES } from '../src/render/rides';
import { farMoped, forkGeometry, frameGeometry, wheelGeometry } from '../src/render/scooter';
import { BUILDS, GLASS, kindOf, PAINT, roadWheel, vehicleGeometry } from '../src/render/vehicles';

const tris = (g: THREE.BufferGeometry): number => g.getAttribute('position').count / 3;
const size = (b: (typeof BUILDS)[number]) => TRAFFIC_MODEL.kinds[kindOf(b)];

describe('vehicle models', () => {
  it('keep to the polygon bands, near and far', () => {
    for (const b of BUILDS) {
      const wheels = 4 * tris(roadWheel(size(b).wheel.rim));
      const near = tris(vehicleGeometry(b, 'near')) + wheels;
      expect(near, b).toBeGreaterThanOrEqual(b === 'bus' ? 2000 : 1500);
      expect(near, b).toBeLessThanOrEqual(b === 'bus' ? 4000 : 3000);
      expect(tris(vehicleGeometry(b, 'far')), b).toBeLessThanOrEqual(400);
    }
    const moped = tris(frameGeometry(POLICE_MODEL.moped)) + tris(forkGeometry(POLICE_MODEL.moped)) + 2 * tris(wheelGeometry());
    expect(moped).toBeGreaterThanOrEqual(800);
    expect(moped).toBeLessThanOrEqual(2000);
    expect(tris(farMoped(POLICE_MODEL.moped))).toBeLessThanOrEqual(400);
    for (const id of Object.keys(VEHICLES) as (keyof typeof RIDES)[]) {
      const n = tris(RIDES[id].frame()) + tris(RIDES[id].fork()) + 2 * tris(RIDES[id].wheel());
      expect(n, id).toBeGreaterThanOrEqual(800);
      expect(n, id).toBeLessThan(2000);
    }
  });

  it('fit the size the rules use, on the ground, with paint and glass marked and no broken normals', () => {
    for (const b of BUILDS)
      for (const d of ['near', 'far'] as const) {
        const g = vehicleGeometry(b, d);
        g.computeBoundingBox();
        const box = g.boundingBox!;
        const k = size(b);
        expect(box.max.z - box.min.z, b).toBeLessThan(k.length + 0.6);
        expect(box.max.z - box.min.z, b).toBeGreaterThan(k.length - 0.1);
        expect(box.max.x, b).toBeLessThan(k.width / 2 + 0.45); // mirrors
        expect(box.max.y, b).toBeLessThan(k.height + TRAFFIC_MODEL.clearance + 0.35);
        expect(box.min.y, b).toBeGreaterThan(d === 'far' ? -0.01 : 0.1);
        const flags = new Set<number>();
        const tile = g.getAttribute('aTile');
        const n = g.getAttribute('normal');
        for (let i = 0; i < tile.count; i++) {
          flags.add(tile.getY(i));
          expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 3);
        }
        expect(flags.has(PAINT) && flags.has(GLASS), `${b} ${d}`).toBe(true);
      }
  });
});

describe('fleet', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.2, 2000);
  camera.position.set(0, 2, 12);
  const mesh = (f: Fleet, name: string): THREE.InstancedMesh => f.root.children.find((c) => c.name === name) as THREE.InstancedMesh;
  const draw = (f: Fleet, z: number, heading = 0, x = 0): void => {
    f.begin(camera);
    f.add('a', 'car', x, 0, z, heading, 0xff0000);
    f.end();
  };
  /** Where a point on the tread of wheel `i` (0 front right, 1 front left) is, once drawn. */
  const tread = (f: Fleet, i: number): THREE.Vector3 => {
    const m = new THREE.Matrix4();
    mesh(f, 'fleet_wheel_alloy').getMatrixAt(i, m);
    return new THREE.Vector3(0, 1, 0).applyMatrix4(m);
  };

  it('rolls the wheels forward by how far the car went, the same on both sides', () => {
    const f = new Fleet(4);
    draw(f, 0);
    const r = TRAFFIC_MODEL.kinds.car.wheel.radius;
    draw(f, -0.2); // forwards is -z
    const front = (TRAFFIC_MODEL.kinds.car.wheel.at[0] - 0.5) * TRAFFIC_MODEL.kinds.car.length;
    for (const i of [0, 1]) {
      const p = tread(f, i);
      // The top of the wheel has gone forward of the axle by the roll.
      expect(p.z - (-0.2 + front)).toBeCloseTo(-Math.sin(0.2 / r) * r, 2);
      expect(p.y).toBeCloseTo(r + Math.cos(0.2 / r) * r, 2);
    }
  });

  it('draws the full model near, the plain one far, and nothing behind the camera', () => {
    const f = new Fleet(4);
    draw(f, 0);
    expect(mesh(f, 'fleet_car_near').count).toBe(1);
    expect(mesh(f, 'fleet_wheel_alloy').count).toBe(4);
    draw(f, -80);
    expect(mesh(f, 'fleet_car_far').count).toBe(1);
    expect(mesh(f, 'fleet_wheel_alloy').count).toBe(0);
    draw(f, 60);
    expect(mesh(f, 'fleet_car_near').count + mesh(f, 'fleet_car_far').count).toBe(0);
    // FB-1210-1: across the band both are drawn, so each pixel can go from one to the other; never a swap in one frame.
    const [from, to] = TRAFFIC_MODEL.dissolve.near;
    for (let z = 0; z > -80; z -= 1) {
      draw(f, z);
      const d = 12 - z;
      const near = mesh(f, 'fleet_car_near').count;
      const far = mesh(f, 'fleet_car_far').count;
      expect(near + far, `${d} m`).toBeGreaterThan(0);
      if (d >= from && d <= to) expect(near + far, `${d} m`).toBe(2);
      expect(mesh(f, 'fleet_wheel_alloy').count, `${d} m`).toBe(near * 4);
    }
  });

  it('draws the detailed model and the full one together across the band between them', () => {
    const f = new Fleet(4);
    const put: number[] = [];
    f.fine = { reach: 38, band: 4, begin: () => {}, put: () => void put.push(1), putMoped: () => false, hasMoped: false, seat: () => ({ x: 0, z: 0, hip: 0 }), end: () => {} };
    const [from, to] = TRAFFIC_MODEL.dissolve.fine;
    for (let z = 0; z > -60; z -= 1) {
      put.length = 0;
      draw(f, z);
      const d = 12 - z;
      const near = mesh(f, 'fleet_car_near').count;
      expect(put.length + near + mesh(f, 'fleet_car_far').count, `${d} m`).toBeGreaterThan(0);
      if (d >= from && d <= to) expect(put.length + near, `${d} m`).toBe(2);
      if (d < from - TRAFFIC_MODEL.dissolve.slack - TRAFFIC_MODEL.kinds.car.length / 2) expect(near, `${d} m`).toBe(0);
    }
  });

  it('gives the Patrol moped the same bands: always one model, two across each band', () => {
    const f = new Fleet(4);
    f.fine = { reach: 38, band: 4, begin: () => {}, put: () => {}, putMoped: () => true, hasMoped: true, seat: () => ({ x: 0, z: 0, hip: 0 }), end: () => {} };
    f.begin(camera);
    const { fine, near } = TRAFFIC_MODEL.dissolve;
    for (let d = 0; d < 120; d += 0.5) {
      const t = f.mopedTiers(0, 12 - d, 1);
      expect(t.fine || t.near || t.far, `${d} m`).toBe(true);
      if (d >= fine[0] && d <= fine[1]) expect(t.fine && t.near, `${d} m`).toBe(true);
      if (d >= near[0] && d <= near[1]) expect(t.near && t.far, `${d} m`).toBe(true);
    }
    expect(f.mopedTiers(0, 12, 1)).toEqual({ fine: true, near: false, far: false });
    expect(f.mopedTiers(0, -100, 1)).toEqual({ fine: false, near: false, far: true });
    // Before the detailed moped is built, the full one is drawn up close, whole.
    f.fine = { ...f.fine!, hasMoped: false };
    expect(f.mopedTiers(0, 12, 1)).toEqual({ fine: false, near: true, far: false });
    expect(f.bands.mopedNear.in.value.toArray()).toEqual([...TRAFFIC_MODEL.dissolve.always]);
  });

  it('leaves out a vehicle the lens is inside, and no other', () => {
    const f = new Fleet(4);
    const total = (): number => mesh(f, 'fleet_bus_near').count;
    const bus = (z: number, x = 0): number => {
      f.begin(camera);
      f.add('b', 'bus', x, 0, z, 0, 0xffffff);
      f.end();
      return total();
    };
    expect(bus(10)).toBe(0); // the camera is at z 12, 2 m up
    expect(bus(4)).toBe(1);
    expect(bus(10, 3)).toBe(1);
  });

  it('turns the front wheels into a bend', () => {
    const f = new Fleet(4);
    let x = 0;
    let z = 0;
    let h = 0;
    draw(f, z, h, x);
    for (let i = 0; i < 30; i++) {
      h += 0.02; // to the right
      x += Math.sin(h) * 0.15;
      z -= Math.cos(h) * 0.15;
      draw(f, z, h, x);
    }
    const m = new THREE.Matrix4();
    mesh(f, 'fleet_wheel_alloy').getMatrixAt(0, m);
    const axle = new THREE.Vector3(1, 0, 0).transformDirection(m);
    // Axle of a wheel steered right of the car's own heading points further round (towards +z) than the car's side does.
    expect(Math.atan2(axle.z, axle.x)).toBeGreaterThan(h + 0.1);
  });
});

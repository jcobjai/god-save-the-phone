import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TRAFFIC_MODEL } from '../src/config';
import { Fleet } from '../src/render/Fleet';
import { Bank, Sway } from '../src/render/springs';

// GFX-MAP, step 213: a cab stopped dead with its body as level as a table.
describe('a body on its springs', () => {
  const S = TRAFFIC_MODEL.sway;
  const drive = (speeds: (t: number) => number, turn: (t: number) => number, s: number, dt = 1 / 60): { pitch: number[]; roll: number[] } => {
    const b = new Sway();
    const [pitch, roll]: [number[], number[]] = [[], []];
    for (let t = 0; t < s; t += dt) {
      b.step(dt, speeds(t), turn(t));
      pitch.push(b.pitch);
      roll.push(b.roll);
    }
    return { pitch, roll };
  };
  const stop = (t: number): number => Math.max(0, 8.5 - Math.max(0, t - 1) * 14);
  it('dips its nose as it brakes, rocks back as it stops, and settles', () => {
    const { pitch } = drive(stop, () => 0, 5);
    expect(Math.min(...pitch)).toBeLessThan(-0.012);
    expect(Math.min(...pitch)).toBeGreaterThanOrEqual(-S.most);
    expect(Math.max(...pitch.slice(60))).toBeGreaterThan(0.001);
    expect(Math.abs(pitch.at(-1)!)).toBeLessThan(0.001);
  });
  it('sits level at an even speed, and squats a little as it pulls away', () => {
    expect(Math.max(...drive(() => 8, () => 0, 3).pitch.map(Math.abs))).toBe(0);
    expect(Math.max(...drive((t) => Math.min(8, t * 5), () => 0, 2).pitch)).toBeGreaterThan(0.004);
  });
  it('leans out of a corner', () => {
    expect(Math.max(...drive(() => 5, () => 1, 2).roll)).toBeGreaterThan(0.01);
    expect(Math.min(...drive(() => 5, () => -1, 2).roll)).toBeLessThan(-0.01);
  });
  it('is the same at 30 frames a second as at 120, and does not blow up on a long frame', () => {
    const at = (dt: number): number => Math.min(...drive(stop, () => 0, 4, dt).pitch);
    expect(at(1 / 30) / at(1 / 120)).toBeGreaterThan(0.8);
    expect(at(1 / 30) / at(1 / 120)).toBeLessThan(1.25);
    expect(Math.max(...drive(stop, () => 0, 20, 0.25).pitch.map(Math.abs))).toBeLessThanOrEqual(S.most);
  });
  it('moves the body and leaves the wheels on the road', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.2, 2000);
    camera.position.set(0, 2, 12);
    const f = new Fleet(4);
    let z = 0;
    let v = 8.5;
    for (let i = 0; i < 30; i++) {
      if (i > 12) v = Math.max(0, v - 14 / 60);
      z -= v / 60;
      f.begin(camera, 1 / 60);
      f.add('a', 'cab', 0, 0, z, 0, 0xffffff);
      f.end();
    }
    const at = (name: string): THREE.Matrix4 => {
      const m = new THREE.Matrix4();
      (f.root.children.find((c) => c.name === name) as THREE.InstancedMesh).getMatrixAt(0, m);
      return m;
    };
    const nose = new THREE.Vector3(0, 0.5, -2.3).applyMatrix4(at('fleet_cab_near'));
    const tail = new THREE.Vector3(0, 0.5, 2.3).applyMatrix4(at('fleet_cab_near'));
    expect(nose.y).toBeLessThan(tail.y - 0.03);
    expect(new THREE.Vector3().applyMatrix4(at('fleet_wheel_steel')).y).toBeCloseTo(TRAFFIC_MODEL.kinds.cab.wheel.radius, 5);
  });
});

// Step 214: the Patrol's mopeds and the creators went round corners bolt upright.
describe('two wheels in a corner', () => {
  const round = (v: number, turn: number, s: number, dt = 1 / 60): number[] => {
    const b = new Bank();
    const out: number[] = [];
    let [x, z, h] = [0, 0, 0];
    for (let t = 0; t < s; t += dt) {
      h += turn * dt;
      x += Math.sin(h) * v * dt;
      z -= Math.cos(h) * v * dt;
      out.push(b.step(dt, x, z, h));
    }
    return out;
  };
  it('leans into it, the more the faster, never past the most', () => {
    expect(round(10, 0.4, 2).at(-1)).toBeGreaterThan(0.2);
    expect(round(10, -0.4, 2).at(-1)).toBeLessThan(-0.2);
    expect(round(5, 0.4, 2).at(-1)!).toBeLessThan(round(10, 0.4, 2).at(-1)!);
    expect(Math.max(...round(20, 3, 2))).toBeLessThanOrEqual(TRAFFIC_MODEL.bank.most);
  });
  it('comes to it gradually, stays up on the straight, and starts afresh when put elsewhere', () => {
    const lean = round(10, 1, 1);
    for (let i = 1; i < lean.length; i++) expect(Math.abs(lean[i]! - lean[i - 1]!)).toBeLessThan(0.06);
    expect(Math.max(...round(12, 0, 1).map(Math.abs))).toBe(0);
    const b = new Bank();
    b.step(1 / 60, 0, 0, 0);
    expect(b.step(1 / 60, 200, 0, 2)).toBe(0);
  });
  it('the wheels of a moped drawn twice in a frame, where one model hands over to the other, still turn', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.2, 2000);
    const f = new Fleet(2);
    f.fine = { reach: 38, band: 4, begin: () => {}, put: () => {}, putMoped: () => true, hasMoped: true, seat: () => ({ x: 0, z: 0, hip: 0 }), end: () => {} };
    const m = new THREE.Matrix4();
    for (let i = 0; i < 5; i++) {
      f.begin(camera, 1 / 60);
      f.fineMoped('p', 0, 0, -i * 0.1, 0, [-0.6, 0.6], 0.3, 0.2);
      f.mopedWheels('p', 0, 0, -i * 0.1, 0, [-0.6, 0.6], 0.3, 0.2);
      f.end();
    }
    (f.root.children.find((c) => c.name === 'fleet_wheel_moped') as THREE.InstancedMesh).getMatrixAt(0, m);
    expect(Math.abs(m.elements[6]!)).toBeGreaterThan(0.5);
    // Leaning right: the top of the wheel is to the right (+x) of its foot.
    expect(new THREE.Vector3(0, 0, 0).applyMatrix4(m).x).toBeGreaterThan(0.03);
  });
});

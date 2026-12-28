import * as THREE from 'three';
import { BIKE_MODEL, GFX, POLICE_MODEL, type VehicleId } from '../config';
import { lampLit } from '../render/lampMap';
import { FORK_Z, GRIP } from '../render/scooter';
import { curve, wheel as carWheel } from './cars';
import { fleetMaterials, vehicleLights } from './fleet';
import { Kit, type V3 } from './kit';
import { panel } from './slice';

/**
 * The player's four rides and the Patrol moped to the studied stretch's standard. Same places for wheels, grips, seat and
 * pedals as the old models (src/render/rides.ts), so the rider fits as before. Model space: ground between the wheels, nose
 * towards -z; fork parts relative to the fork pivot; wheels about their axle, along x.
 */

type Ring = readonly [z: number, w: number, y0: number, y1: number, p?: number];

/** A smooth hull through rings across z: superellipse sections, ends closed. */
function loft(k: Kit, mat: string, rings: readonly Ring[], color: number, n = 28, steps = 36): void {
  const z0 = rings[0]![0];
  const z1 = rings[rings.length - 1]![0];
  const at = (i: number) => (z: number): number => curve(rings.map((r) => [r[0], (r[i] as number | undefined) ?? 2.6] as const), z);
  const [W, Y0, Y1, P] = [at(1), at(2), at(3), at(4)];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const point = (z: number, j: number): V3 => {
    const a = (j / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const e = 2 / P(z);
    const h = (Y1(z) - Y0(z)) / 2;
    return [W(z) * Math.sign(c) * Math.abs(c) ** e, (Y0(z) + Y1(z)) / 2 + h * Math.sign(s) * Math.abs(s) ** e, z];
  };
  for (let i = 0; i <= steps; i++) {
    const z = z0 + ((z1 - z0) * i) / steps;
    for (let j = 0; j <= n; j++) {
      pos.push(...point(z, j));
      uv.push(z, j / n);
    }
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      const b = a + n + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add(mat, g, color);
  for (const [z, front] of [[z0, true], [z1, false]] as const) {
    const ring = Array.from({ length: n }, (_, j) => point(z, j));
    const c: V3 = [0, (Y0(z) + Y1(z)) / 2, z];
    for (let j = 0; j < n; j++) {
      const p = ring[j]!;
      const q = ring[(j + 1) % n]!;
      k.poly(mat, front ? [c, q, p] : [c, p, q], color);
    }
  }
}

const v3 = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);
/** A bent tube through points. */
function pipe(k: Kit, mat: string, pts: readonly V3[], r: number, color: number, n = 10, closed = false): void {
  const c = new THREE.CatmullRomCurve3(pts.map(v3), closed);
  k.add(mat, new THREE.TubeGeometry(c, Math.max(12, pts.length * 10), r, n, closed), color);
}
/** A cylinder about x. */
const drum = (r: number, w: number, n = 24, open = false): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, w, n, 1, open).rotateZ(Math.PI / 2);
/** A ring about x (a tyre, a rim), `arc` of it from the front going up and over. */
const hoop = (R: number, t: number, arc = Math.PI * 2, seg = 64, tube = 10): THREE.BufferGeometry => new THREE.TorusGeometry(R, t, tube, seg, arc).rotateY(Math.PI / 2);
/** Mudguard: a strip of cylinder about x, from `a0` to `a1` (0 straight back, pi/2 on top, pi in front). */
const guard = (r: number, w: number, a0: number, a1: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, w, 28, 1, true, a0, a1 - a0).rotateZ(Math.PI / 2);
/** A coil spring from a to b. */
function spring(k: Kit, a: V3, b: V3, r: number, turns: number, wire: number, color: number): void {
  const A = v3(a);
  const d = v3(b).sub(A);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= turns * 16; i++) {
    const t = i / (turns * 16);
    const a2 = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a2) * r, t * len, Math.sin(a2) * r).applyQuaternion(q).add(A));
  }
  k.add('chrome', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 16, wire, 6), color);
}
/** A round lamp facing -z: shell, rim, lens. */
function lamp(k: Kit, x: number, y: number, z: number, r: number, shell: number, deep = 0.08): void {
  k.add('chrome', new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, deep / r).translate(x, y, z), shell);
  k.add('chrome', new THREE.TorusGeometry(r, r * 0.12, 8, 28).translate(x, y, z), 0xd6d9dc);
  k.add('headlamp', new THREE.SphereGeometry(r * 0.96, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.25).translate(x, y, z), 0xffffff);
}

/** A bicycle wheel: tyre with a tan wall, rim, hub, 32 spokes crossing. */
function spokedWheel(k: Kit, R: number, t: number, rim: number, spokes = 32, gum = true): void {
  k.add('tyre', hoop(R - t, t, Math.PI * 2, 72, 12), 0x18181a);
  if (gum) for (const x of [-1, 1]) k.add('tyre', hoop(R - t * 1.6, t * 0.45, Math.PI * 2, 72, 6).translate(x * t * 0.55, 0, 0), 0x9a7a52);
  k.add('chrome', hoop(R - t * 2.1, t * 0.5, Math.PI * 2, 72, 8), rim);
  k.add('chrome', drum(R - t * 2.3, t * 1.2, 72, true), rim);
  k.add('chrome', drum(0.022, 0.1, 16), 0x9a9da2);
  for (const x of [-1, 1]) k.add('chrome', drum(0.034, 0.006, 20).translate(x * 0.035, 0, 0), 0xb0b3b8);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const side = i % 2 ? 1 : -1;
    const b = a + side * 0.42;
    k.rod('chrome', [side * 0.035, Math.sin(a) * 0.03, Math.cos(a) * 0.03], [0, Math.sin(b) * (R - t * 2.3), Math.cos(b) * (R - t * 2.3)], 0.0016, 0xc8ccd0, 3);
  }
}

export interface RideParts {
  frame: THREE.Group;
  fork: THREE.Group;
  wheels: [THREE.Group, THREE.Group];
  /** Turns with the pedals, at the crank, if there is one. */
  crank?: THREE.Group;
  crankAt?: V3;
}

type Mats = ReadonlyMap<string, THREE.Material>;
const parts = (mats: Mats, frame: (k: Kit) => void, fork: (k: Kit) => void, wheel: (k: Kit) => void, crank?: (k: Kit) => void, crankAt?: V3): RideParts => {
  const build = (f: (k: Kit) => void): THREE.Group => {
    const k = new Kit();
    f(k);
    const g = k.build(mats);
    for (const o of g.children) {
      o.castShadow = true;
      if (o instanceof THREE.Mesh) lampLit(o.material as THREE.Material);
    }
    return g;
  };
  return { frame: build(frame), fork: build(fork), wheels: [build(wheel), build(wheel)], crank: crank && build(crank), crankAt };
};

// ---------------------------------------------------------------- bicycle: a town bike with a basket and a useless lock
const BICYCLE_TEAL = 0x2f7f86;
/** The town bicycle; and (D-029) with `electric`, the e-bike: battery on the down tube, motor in the rear hub, a display, dark fat tyres, no basket. */
function bicycle(mats: Mats, electric = false): RideParts {
  const TEAL = electric ? BIKE_MODEL.colors.body : BICYCLE_TEAL;
  const R = 0.34;
  const crank: V3 = [0, 0.31, 0.04];
  return parts(
    mats,
    (k) => {
      const P = 'ridePaint';
      k.rod(P, [0, 0.62, -0.43], [0, 0.88, -0.405], 0.024, TEAL, 16);
      pipe(k, P, [[0, 0.66, -0.42], [0, 0.5, -0.24], [0, 0.34, 0.02]], 0.025, TEAL, 14);
      pipe(k, P, [[0, 0.84, -0.41], [0, 0.82, -0.1], [0, 0.8, 0.19]], 0.02, TEAL, 14);
      k.rod(P, crank, [0, 0.87, 0.205], 0.021, TEAL, 14);
      for (const x of [-1, 1]) {
        pipe(k, P, [[x * 0.02, 0.31, 0.06], [x * 0.06, 0.33, 0.3], [x * 0.065, 0.34, 0.51]], 0.011, TEAL, 10);
        pipe(k, P, [[x * 0.015, 0.81, 0.19], [x * 0.05, 0.6, 0.36], [x * 0.065, 0.35, 0.51]], 0.01, TEAL, 10);
      }
      k.add(P, drum(0.032, 0.085, 20).translate(...crank), TEAL);
      if (electric) {
        // The battery, clipped along the down tube, with its charge lights and its lock; the motor in the rear hub.
        loft(k, 'trim', [[-0.34, 0.036, 0.555, 0.655, 6], [-0.3, 0.042, 0.52, 0.64, 6], [-0.1, 0.042, 0.395, 0.515, 6], [-0.05, 0.036, 0.385, 0.48, 6]], 0x17181a);
        for (let i = 0; i < 4; i++) k.box('taillamp', 0.043, 0.575 - i * 0.012, -0.27 + i * 0.019, 0.004, 0.008, 0.012, i < 3 ? 0x5fe06a : 0x24262a);
        k.add('chrome', drum(0.012, 0.012, 12).translate(-0.043, 0.45, -0.1), 0xb0b3b8);
        k.add('trim', drum(0.075, 0.1, 28).translate(0, R, 0.52), 0x26282b);
        k.add('chrome', drum(0.078, 0.012, 28).translate(0, R, 0.52), 0x8d9096);
        pipe(k, 'trim', [[-0.03, 0.4, -0.04], [-0.035, 0.33, 0.2], [-0.06, 0.34, 0.5]], 0.004, 0x1a1b1d, 4);
      }
      // Seat post, sprung saddle.
      k.rod('chrome', [0, 0.86, 0.2], [0, 0.935, 0.235], 0.014, 0xc4c7cb, 12);
      loft(k, 'saddle', [[0.13, 0.025, 0.94, 0.965], [0.2, 0.04, 0.938, 0.975], [0.29, 0.085, 0.935, 0.985], [0.36, 0.1, 0.935, 0.98], [0.385, 0.08, 0.94, 0.975]], 0x4a2e1c);
      for (const x of [-0.055, 0.055]) spring(k, [x, 0.89, 0.34], [x, 0.935, 0.34], 0.016, 5, 0.003, 0x9a9da2);
      k.rod('chrome', [-0.055, 0.89, 0.34], [0, 0.935, 0.235], 0.006, 0x9a9da2);
      k.rod('chrome', [0.055, 0.89, 0.34], [0, 0.935, 0.235], 0.006, 0x9a9da2);
      // Chain: round the ring and the sprocket. Chainring and sprocket.
      k.add('chrome', new THREE.CylinderGeometry(0.1, 0.1, 0.006, 40).rotateZ(Math.PI / 2).translate(0.055, crank[1], crank[2]), 0x8d9096);
      k.add('trim', drum(0.06, 0.008, 5).translate(0.056, crank[1], crank[2]), 0x2a2b2d);
      k.add('chrome', drum(0.045, 0.006, 24).translate(0.06, 0.34, 0.52), 0x8d9096);
      const chain: V3[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI / 2 + (i / 10) * Math.PI;
        chain.push([0.058, crank[1] + Math.sin(a) * 0.102, crank[2] + Math.cos(a) * 0.102]);
      }
      for (let i = 0; i <= 8; i++) {
        const a = -Math.PI / 2 + (i / 8) * Math.PI;
        chain.push([0.06, 0.34 + Math.sin(a) * 0.047, 0.52 + Math.cos(a) * 0.047]);
      }
      pipe(k, 'trim', chain, 0.004, 0x3a3b3e, 4, true);
      // Chain guard.
      loft(k, P, [[-0.07, 0.006, 0.36, 0.43, 4], [0.04, 0.007, 0.35, 0.44, 4], [0.3, 0.006, 0.35, 0.4, 4], [0.5, 0.004, 0.34, 0.37, 4]], TEAL);
      // Rear mudguard, rack, lamp, reflector, stand.
      k.add('ridePaint', guard(R + 0.035, 0.07, -0.2, 2.2).translate(0, R, 0.52), 0x1f2326);
      for (const x of [-1, 1]) {
        k.rod('chrome', [x * 0.075, 0.76, 0.28], [x * 0.075, 0.76, 0.72], 0.008, 0x9a9da2, 8);
        k.rod('chrome', [x * 0.075, 0.76, 0.66], [x * 0.068, 0.35, 0.53], 0.007, 0x9a9da2, 8);
        k.rod('chrome', [x * 0.075, 0.76, 0.3], [x * 0.02, 0.8, 0.2], 0.006, 0x9a9da2, 8);
      }
      for (const z of [0.36, 0.46, 0.56, 0.66]) k.rod('chrome', [-0.075, 0.762, z], [0.075, 0.762, z], 0.006, 0x9a9da2, 6);
      k.box('taillamp', 0, 0.71, 0.735, 0.08, 0.05, 0.035, 0xc01820, 0.01);
      k.box('trim', 0, 0.47, 0.64, 0.06, 0.04, 0.01, 0xc01820, 0.005);
      k.rod('trim', [0.07, 0.33, 0.38], [0.11, 0.03, 0.46], 0.01, 0x2a2b2d, 8);
      // A D-lock on the seat tube, rated for nothing in particular.
      if (!electric) k.add('chrome', new THREE.TorusGeometry(0.075, 0.008, 8, 24, Math.PI).rotateY(Math.PI / 2).translate(-0.04, 0.62, 0.1), 0xd8a93a);
      if (!electric) k.rod('trim', [-0.04, 0.62, 0.025], [-0.04, 0.62, 0.175], 0.014, 0x1a1b1d, 10);
      // Bottle-dynamo wire, a bell's worth of cable.
      pipe(k, 'trim', [[0.03, 0.7, 0.62], [0.03, 0.78, 0.25], [0.02, 0.82, -0.2], [0.02, 0.86, -0.38]], 0.003, 0x1a1b1d, 4);
    },
    (k) => {
      const P = 'ridePaint';
      k.add('chrome', drum(0.03, 0.02, 16).rotateZ(Math.PI / 2).translate(0, 0.9, 0.0), 0xb0b3b8);
      k.add(P, new THREE.CylinderGeometry(0.022, 0.025, 0.05, 16).translate(0, 0.6, 0.0), TEAL);
      for (const x of [-1, 1]) pipe(k, P, [[x * 0.03, 0.6, 0.0], [x * 0.05, 0.5, -0.025], [x * 0.05, 0.38, -0.07], [x * 0.05, R, -0.1]], 0.012, TEAL, 10);
      k.rod('chrome', [0, 0.88, 0.0], [0, 0.96, -0.01], 0.014, 0xc4c7cb, 12);
      k.rod('chrome', [0, 0.955, -0.01], [0, 0.995, -0.1], 0.016, 0xc4c7cb, 12);
      pipe(k, 'chrome', [[-0.31, 1.0, -0.02], [-0.2, 1.0, -0.06], [-0.08, 0.998, -0.11], [0, 0.997, -0.115], [0.08, 0.998, -0.11], [0.2, 1.0, -0.06], [0.31, 1.0, -0.02]], 0.011, 0xc4c7cb, 10);
      for (const x of [-1, 1]) {
        k.add('trim', drum(0.017, 0.11, 12).translate(x * 0.265, 1.0, -0.035), 0x3b2a1d);
        k.rod('chrome', [x * 0.16, 1.004, -0.08], [x * 0.24, 0.99, -0.13], 0.006, 0xb0b3b8, 6);
        pipe(k, 'trim', [[x * 0.16, 1.0, -0.09], [x * 0.1, 0.96, -0.17], [x * 0.03, 0.82, -0.08], [x * 0.03, 0.62, -0.02]], 0.003, 0x1a1b1d, 4);
      }
      // Bell.
      k.add('chrome', new THREE.SphereGeometry(0.026, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(-0.15, 1.015, -0.07), 0xd6d9dc);
      // Lamp on the crown, mudguard.
      lamp(k, 0, 0.66, -0.06, 0.035, 0x1a1b1d, 0.05);
      k.add(P, guard(R + 0.035, 0.065, 0.15, 2.15).translate(0, R, -0.1), 0x1f2326);
      if (electric) {
        // The display: speed, charge, and an assist level nobody changes.
        k.box('trim', 0, 1.022, -0.1, 0.075, 0.014, 0.05, 0x111214, 0.004);
        k.box('taillamp', 0, 1.03, -0.1, 0.06, 0.002, 0.036, 0x6fd0e0);
        return;
      }
      // A wicker basket with nothing in it. Nothing at all.
      const bx = 0.17;
      const by0 = 0.74;
      const by1 = 0.96;
      const bz = -0.25;
      const bd = 0.12;
      const wall = (a: V3, b: V3, c: V3, d: V3): void => k.poly('wicker', [a, b, c, d], 0xffffff, [[0, 0], [Math.hypot(b[0] - a[0], b[2] - a[2]) * 6, 0], [Math.hypot(b[0] - a[0], b[2] - a[2]) * 6, (c[1] - b[1]) * 6], [0, (c[1] - b[1]) * 6]]);
      const lo = (sx: number, sz: number): V3 => [sx * bx * 0.8, by0, bz + sz * bd * 0.8];
      const hi = (sx: number, sz: number): V3 => [sx * bx, by1, bz + sz * bd];
      wall(lo(-1, -1), lo(1, -1), hi(1, -1), hi(-1, -1));
      wall(lo(1, 1), lo(-1, 1), hi(-1, 1), hi(1, 1));
      wall(lo(1, -1), lo(1, 1), hi(1, 1), hi(1, -1));
      wall(lo(-1, 1), lo(-1, -1), hi(-1, -1), hi(-1, 1));
      k.poly('wicker', [lo(-1, -1), lo(1, -1), lo(1, 1), lo(-1, 1)], 0xb08850);
      pipe(k, 'wicker', [hi(-1, -1), hi(1, -1), hi(1, 1), hi(-1, 1)], 0.011, 0x9a7444, 8, true);
      for (const x of [-0.06, 0.06]) k.rod('chrome', [x, 0.72, -0.02], [x, by0, bz + bd * 0.8], 0.006, 0x9a9da2, 6);
    },
    (k) => (electric ? spokedWheel(k, R, 0.028, 0x24262a, 28, false) : spokedWheel(k, R, 0.02, 0xc4c7cb)),
    (k) => {
      for (const s of [-1, 1]) {
        k.move(s * 0.085, 0, 0, () => {
          k.rod('chrome', [0, 0, 0], [0, 0, -s * 0.16], 0.011, 0xb0b3b8, 8);
          k.box('trim', s * 0.035, -0.012, -s * 0.16 - 0.035, 0.09, 0.024, 0.07, 0x1d1e20, 0.006);
          k.box('chrome', s * 0.035, -0.006, -s * 0.16 - 0.035, 0.1, 0.012, 0.075, 0x8d9096);
        });
      }
    },
    crank,
  );
}

// ---------------------------------------------------------------- e-scooter: a rental, docked nowhere
const SC = { dark: 0x24262a, lime: 0x9be03a, grey: 0x55585e };
function scooter(mats: Mats): RideParts {
  const R = 0.13;
  return parts(
    mats,
    (k) => {
      loft(k, 'ridePaint', [[-0.38, 0.06, 0.1, 0.15, 3], [-0.3, 0.095, 0.085, 0.165, 4], [0.28, 0.095, 0.085, 0.165, 4], [0.36, 0.07, 0.1, 0.16, 3]], SC.dark);
      k.box('gripTape', 0, 0.164, -0.0, 0.17, 0.004, 0.58, 0xffffff, 0.01);
      for (const x of [-1, 1]) k.box('beaconLime', x * 0.097, 0.12, 0.0, 0.004, 0.012, 0.6, 0xffffff);
      loft(k, 'trim', [[-0.28, 0.07, 0.055, 0.1, 3], [0.22, 0.07, 0.055, 0.1, 3]], 0x2b2d30);
      // Neck up to the head, rear forks and fender, stand, lamp, a QR code nobody scans.
      loft(k, 'ridePaint', [[-0.44, 0.03, 0.3, 0.36, 2.2], [-0.4, 0.04, 0.2, 0.32, 2.4], [-0.32, 0.05, 0.11, 0.17, 3]], SC.dark);
      for (const x of [-1, 1]) k.rod('ridePaint', [x * 0.05, 0.13, 0.34], [x * 0.05, R, 0.45], 0.018, SC.dark, 10);
      k.add('ridePaint', guard(R + 0.035, 0.09, -0.3, 2.0).translate(0, R, 0.45), SC.dark);
      k.box('taillamp', 0, 0.19, 0.6, 0.07, 0.025, 0.02, 0xc01820, 0.008);
      k.add('chrome', drum(0.06, 0.05, 24).translate(0.05, R, 0.45), 0xb9bdc2);
      k.rod('trim', [-0.09, 0.09, 0.12], [-0.17, 0.01, 0.22], 0.01, SC.grey, 8);
      const brand = new THREE.PlaneGeometry(0.34, 0.045);
      for (const x of [-1, 1]) k.add('scootBrand', brand.clone().rotateY((x * Math.PI) / 2).translate(x * 0.098, 0.124, 0.02));
    },
    (k) => {
      k.rod('ridePaint', [0, 0.3, -0.03], [0, 1.05, 0.085], 0.026, SC.dark, 16);
      k.rod('ridePaint', [0, 0.18, -0.05], [0, 0.32, -0.03], 0.03, SC.dark, 16);
      for (const x of [-1, 1]) k.rod('ridePaint', [x * 0.045, 0.2, -0.045], [x * 0.045, R, -0.07], 0.016, SC.grey, 10);
      k.add('ridePaint', guard(R + 0.03, 0.08, 0.4, 2.3).translate(0, R, -0.07), SC.dark);
      k.add('chrome', drum(0.07, 0.07, 24).translate(0, R, -0.07), 0x3a3c40);
      // Bars, grips, display, bell, lever, lamp, the green stripe.
      k.rod('ridePaint', [-0.26, 1.1, 0.09], [0.26, 1.1, 0.09], 0.014, SC.dark, 12);
      k.box('ridePaint', 0, 1.07, 0.085, 0.1, 0.06, 0.06, SC.dark, 0.015);
      k.box('scootScreen', 0, 1.1, 0.085, 0.07, 0.004, 0.045, 0xffffff);
      for (const x of [-1, 1]) {
        k.add('trim', drum(0.019, 0.1, 12).translate(x * 0.22, 1.1, 0.09), 0x1a1b1d);
        k.rod('chrome', [x * 0.12, 1.11, 0.07], [x * 0.21, 1.1, 0.03], 0.005, 0x8d9096, 6);
      }
      k.add('chrome', new THREE.SphereGeometry(0.018, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(-0.1, 1.115, 0.09), 0xd6d9dc);
      lamp(k, 0, 0.95, 0.015, 0.03, SC.dark, 0.04);
      k.rod('beaconLime', [0, 0.5, -0.018], [0, 0.85, 0.036], 0.016, 0xffffff, 12);
      pipe(k, 'trim', [[0.12, 1.1, 0.07], [0.05, 1.0, 0.11], [0.03, 0.6, 0.06], [0.04, 0.25, -0.03]], 0.004, 0x111111, 4);
    },
    (k) => {
      k.add('tyre', hoop(R - 0.025, 0.025, Math.PI * 2, 48, 10), 0x1a1a1b);
      k.add('chrome', drum(R - 0.045, 0.04, 40), 0x8d9096);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        k.rod('chrome', [0.018, Math.sin(a) * 0.02, Math.cos(a) * 0.02], [0.018, Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05)], 0.008, 0x9a9da2, 6);
      }
    },
  );
}

// ---------------------------------------------------------------- e-bike: a moped in all but the engine; also the Patrol's
type MopedColors = { body: number; accent: number; trim: number; tail: number };
function moped(mats: Mats, c: MopedColors, patrol: boolean): RideParts {
  const R = BIKE_MODEL.wheelRadius;
  const front = FORK_Z - 0.12 - FORK_Z;
  return parts(
    mats,
    (k) => {
      // Cowl swelling over the rear wheel, raised tail; floorboard and tunnel; leg shield.
      loft(k, 'ridePaint', [[0.1, 0.12, 0.34, 0.6, 2.4], [0.26, 0.2, 0.3, 0.7, 2.6], [0.56, 0.235, 0.27, 0.72, 2.6], [0.82, 0.19, 0.36, 0.72, 2.6], [0.97, 0.09, 0.5, 0.7, 2.4]], c.body, 32, 40);
      loft(k, 'trim', [[-0.42, 0.16, 0.22, 0.3, 4], [-0.1, 0.2, 0.21, 0.29, 4], [0.18, 0.18, 0.23, 0.33, 4]], 0x3a3c40);
      for (const x of [-0.1, -0.035, 0.035, 0.1]) k.box('trim', x, 0.29, -0.12, 0.028, 0.012, 0.46, 0x141516, 0.004);
      loft(k, 'ridePaint', [[-0.46, 0.06, 0.28, 0.52, 2.4], [-0.32, 0.07, 0.25, 0.44, 2.4], [-0.2, 0.05, 0.25, 0.32, 2.4]], c.body);
      // Shield: a bowed sheet, colour in front and dark behind, a chrome edge.
      const rows = [[0.3, 0.1, 0.07], [0.5, 0.19, 0.05], [0.72, 0.215, 0.075], [0.9, 0.15, 0.1]] as const;
      const zs = (z: number): number => FORK_Z + z;
      for (let i = 0; i + 1 < rows.length; i++)
        for (let j = -4; j < 4; j++) {
          const P = (r: (typeof rows)[number], t: number): V3 => [t * r[1], r[0], zs(r[2] + 0.07 * t * t)];
          const a = rows[i]!;
          const b = rows[i + 1]!;
          const q = [P(a, j / 4), P(a, (j + 1) / 4), P(b, (j + 1) / 4), P(b, j / 4)];
          k.poly('ridePaint', q, c.body);
          k.poly('trim', q.map((p): V3 => [p[0], p[1], p[2] + 0.02]), c.trim);
        }
      pipe(k, 'chrome', rows.map((r): V3 => [r[1], r[0], zs(r[2] + 0.07)]).concat([[0, 0.93, zs(0.1)]]).concat([...rows].reverse().map((r): V3 => [-r[1], r[0], zs(r[2] + 0.07)])), 0.008, 0xd0d3d6, 6);
      k.box('ridePaint', 0, 0.42, zs(0.05), 0.1, 0.38, 0.012, c.accent, 0.004);
      // Seat, piped, and its rail.
      loft(k, 'saddle', [[0.04, 0.1, 0.7, 0.77], [0.16, 0.16, 0.69, 0.81], [0.46, 0.165, 0.7, 0.81], [0.56, 0.16, 0.72, 0.86], [0.8, 0.13, 0.72, 0.85]], 0x2a2018);
      pipe(k, 'chrome', [[-0.15, 0.8, 0.66], [-0.15, 0.82, 0.9], [0, 0.82, 0.95], [0.15, 0.82, 0.9], [0.15, 0.8, 0.66]], 0.011, 0xc9ccd0, 8);
      // Engine and exhaust; stand; a coach line down each cowl.
      loft(k, 'chrome', [[0.3, 0.07, 0.17, 0.33, 3], [0.6, 0.08, 0.17, 0.34, 3], [0.75, 0.06, 0.2, 0.3, 3]], 0x6a6d72);
      k.move(-0.14, 0, 0, () => loft(k, 'chrome', [[0.3, 0.05, 0.17, 0.33, 3], [0.62, 0.06, 0.17, 0.34, 3]], 0x6a6d72));
      pipe(k, 'chrome', [[0.06, 0.24, 0.25], [0.16, 0.22, 0.4], [0.21, 0.26, 0.6]], 0.022, 0xb9bdc2, 10);
      k.move(0.21, 0.27, 0.78, () => loft(k, 'chrome', [[-0.2, 0.04, -0.04, 0.04], [0.0, 0.055, -0.055, 0.055], [0.2, 0.045, -0.045, 0.045]], 0xc9ccd0));
      k.rod('trim', [-0.14, 0.24, 0.3], [-0.2, 0.02, 0.38], 0.014, 0x2b2d30, 8);
      for (const x of [-1, 1]) pipe(k, 'ridePaint', [[x * 0.2, 0.5, 0.3], [x * 0.236, 0.52, 0.55], [x * 0.2, 0.55, 0.8]], 0.006, c.accent, 6);
      // Tail lamp, indicators, plate, grab rail.
      k.box('taillamp', 0, 0.58, 0.955, 0.16, 0.07, 0.04, 0xc01820, 0.012);
      for (const x of [-0.16, 0.16]) k.box('amber', x, 0.6, 0.92, 0.05, 0.05, 0.04, 0xff9a30, 0.012);
      k.add('plateBR', new THREE.PlaneGeometry(0.22, 0.11).translate(0, 0.46, 0.985));
      if (patrol) {
        for (const x of [-0.27, 0.27]) {
          k.box('ridePaint', x, 0.42, 0.66, 0.14, 0.26, 0.36, 0xeceff1, 0.03);
          const e = x + Math.sign(x) * 0.0705;
          const strip = new THREE.PlaneGeometry(0.32, 0.12).rotateY((Math.sign(x) * Math.PI) / 2);
          k.add('chequer', strip.translate(e, 0.55, 0.66));
        }
        k.box('ridePaint', 0, 0.82, 0.86, 0.36, 0.16, 0.3, 0xeceff1, 0.04);
        k.box('beaconBlue', 0, 0.98, 0.94, 0.06, 0.07, 0.06, 0xffffff, 0.015);
        k.rod('trim', [0, 0.82, 0.94], [0, 0.98, 0.94], 0.012, 0x2b2d30, 8);
      }
    },
    (k) => {
      // Trailing-link fork, mudguard, headset with lamp and speedo, bars, mirrors.
      for (const x of [-0.085, 0.085]) {
        k.rod('chrome', [x, 0.62, 0.02], [x, 0.34, front + 0.08], 0.022, 0x9da1a6, 10);
        k.rod('trim', [x, 0.34, front + 0.08], [x, R, front], 0.02, 0x3a3c40, 10);
      }
      k.add('ridePaint', guard(R + 0.05, 0.17, 0.4, 2.6).translate(0, R, front), c.body);
      k.add('chrome', drum(0.1, 0.03, 28).translate(-0.07, R, front), 0x9da1a6);
      loft(k, 'ridePaint', [[-0.07, 0.1, 0.92, 1.06, 2.4], [0.06, 0.16, 0.9, 1.08, 2.6], [0.17, 0.12, 0.92, 1.04, 2.4]], c.body);
      k.rod('trim', [0, 0.45, 0.04], [0, 0.93, 0.04], 0.035, c.trim, 14);
      lamp(k, 0, 0.985, -0.075, 0.075, c.body, 0.06);
      k.add('dial', new THREE.CircleGeometry(0.045, 24).rotateX(-0.9).translate(0, 1.085, 0.08));
      k.rod('chrome', [-GRIP.x - 0.05, GRIP.y - 0.02, GRIP.z - 0.03], [GRIP.x + 0.05, GRIP.y - 0.02, GRIP.z - 0.03], 0.013, 0xb9bdc2, 10);
      for (const x of [-1, 1]) {
        k.add('trim', drum(0.022, 0.12, 14).translate(x * GRIP.x, GRIP.y - 0.02, GRIP.z - 0.03), 0x1a1b1d);
        k.rod('chrome', [x * 0.2, GRIP.y - 0.005, GRIP.z - 0.05], [x * (GRIP.x + 0.02), GRIP.y - 0.02, GRIP.z - 0.11], 0.006, 0xb0b3b8, 6);
        k.rod('chrome', [x * 0.24, GRIP.y, GRIP.z - 0.04], [x * 0.27, GRIP.y + 0.22, GRIP.z - 0.06], 0.008, 0xb9bdc2, 6);
        k.add('chrome', new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24).rotateX(Math.PI / 2).translate(x * 0.27, GRIP.y + 0.25, GRIP.z - 0.06), 0xb9bdc2);
        k.add('mirror', new THREE.CircleGeometry(0.054, 24).translate(x * 0.27, GRIP.y + 0.25, GRIP.z - 0.049));
        k.box('amber', x * 0.17, 0.95, 0.06, 0.05, 0.05, 0.06, 0xff9a30, 0.012);
      }
      if (patrol) k.box('beaconBlue', 0, 1.09, 0.0, 0.2, 0.04, 0.05, 0xffffff, 0.01);
    },
    (k) => carWheel(k, 0, 0, 0, R, 1, false),
  );
}

// ---------------------------------------------------------------- motorbike: a navy roadster, twin pipes, gold wheels
const NAVY = 0x1f2d52;
function motorbike(mats: Mats): RideParts {
  const R = 0.33;
  return parts(
    mats,
    (k) => {
      // Tank with knee pads and a cream stripe; seat; tail; side covers.
      loft(k, 'ridePaint', [[-0.47, 0.06, 0.66, 0.8, 2.2], [-0.34, 0.15, 0.62, 0.95, 2.4], [-0.1, 0.19, 0.62, 0.99, 2.6], [0.1, 0.16, 0.64, 0.92, 2.4], [0.2, 0.1, 0.66, 0.84, 2.2]], NAVY, 32, 40);
      for (const x of [-1, 1]) k.box('saddle', x * 0.175, 0.7, 0.0, 0.02, 0.12, 0.18, 0x141414, 0.01);
      k.box('cream', 0, 0.985, -0.12, 0.05, 0.012, 0.42, 0xe9dfc6, 0.005);
      k.add('chrome', new THREE.CylinderGeometry(0.045, 0.045, 0.02, 20).translate(0, 0.985, -0.05), 0xc9ccd0);
      loft(k, 'saddle', [[0.12, 0.11, 0.73, 0.83, 2.6], [0.35, 0.15, 0.73, 0.85, 3], [0.62, 0.14, 0.76, 0.88, 3], [0.84, 0.1, 0.8, 0.9, 2.6]], 0x1a1717);
      for (let z = 0.2; z < 0.8; z += 0.08) k.box('trim', 0, 0.86 + (z > 0.55 ? 0.025 : 0), z, 0.25, 0.004, 0.006, 0x0c0c0c);
      loft(k, 'ridePaint', [[0.78, 0.09, 0.76, 0.88, 2.4], [0.92, 0.1, 0.8, 0.93, 2.4], [1.0, 0.06, 0.84, 0.94, 2.2]], NAVY);
      for (const x of [-1, 1]) k.box('ridePaint', x * 0.15, 0.6, 0.24, 0.03, 0.16, 0.24, NAVY, 0.03);
      // Engine: crankcase, two finned barrels leaning forward, heads; air boxes.
      loft(k, 'trim', [[-0.32, 0.14, 0.24, 0.5, 2.4], [-0.05, 0.2, 0.22, 0.54, 2.8], [0.28, 0.15, 0.24, 0.5, 2.4]], 0x8a8d92, 28, 30);
      for (const x of [-0.08, 0.08])
        k.move(x, 0.52, -0.16, () => {
          for (let i = 0; i < 7; i++) k.box('chrome', 0, i * 0.03, 0, 0.13, 0.012, 0.15, 0x8d9096, 0.004);
          k.box('chrome', 0, 0.21, 0, 0.11, 0.05, 0.13, 0x6a6d72, 0.02);
        }, 0, -0.3);
      for (const x of [-1, 1]) k.add('chrome', drum(0.07, 0.04, 20).translate(x * 0.21, 0.36, -0.02), 0xb9bdc2);
      // Cradle frame, swing arm, shocks, chain, sprocket.
      pipe(k, 'trim', [[0, 0.92, -0.45], [0, 0.62, -0.38], [0, 0.26, -0.3], [0, 0.2, 0.0], [0, 0.26, 0.24]], 0.018, 0x1a1b1d, 10);
      pipe(k, 'trim', [[0, 0.88, -0.43], [0, 0.84, -0.1], [0, 0.78, 0.3], [0, 0.82, 0.86]], 0.02, 0x1a1b1d, 10);
      for (const x of [-1, 1]) {
        k.rod('trim', [x * 0.09, 0.34, 0.2], [x * 0.11, R, 0.72], 0.022, 0x1a1b1d, 10);
        spring(k, [x * 0.12, 0.42, 0.62], [x * 0.12, 0.76, 0.42], 0.03, 7, 0.006, 0xd8231c);
        k.rod('chrome', [x * 0.12, 0.4, 0.63], [x * 0.12, 0.78, 0.41], 0.012, 0xc9ccd0, 8);
        // Twin pipes: headers round the front, down and back to the silencers.
        pipe(k, 'chrome', [[x * 0.08, 0.56, -0.24], [x * 0.12, 0.42, -0.38], [x * 0.17, 0.25, -0.3], [x * 0.2, 0.25, -0.05], [x * 0.21, 0.29, 0.3]], 0.024, 0xc9ccd0, 12);
        k.move(x * 0.215, 0.32, 0.62, () => loft(k, 'chrome', [[-0.33, 0.035, -0.035, 0.035], [-0.25, 0.055, -0.055, 0.055], [0.3, 0.06, -0.06, 0.06], [0.34, 0.045, -0.045, 0.045]], 0xd6d9dc), 0, -0.1);
        k.rod('trim', [x * 0.12, 0.4, 0.28], [x * 0.27, 0.39, 0.28], 0.016, 0x1a1b1d, 8);
        k.box('trim', x * 0.24, 0.39, 0.28, 0.08, 0.03, 0.04, 0x2a2a2c, 0.01);
      }
      k.add('chrome', drum(0.11, 0.008, 36).translate(0.105, R, 0.72), 0x8d9096);
      const chain: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI / 2 + (i / 8) * Math.PI;
        chain.push([0.1, 0.36 + Math.sin(a) * 0.05, 0.16 + Math.cos(a) * 0.05]);
      }
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI;
        chain.push([0.105, R + Math.sin(a) * 0.112, 0.72 + Math.cos(a) * 0.112]);
      }
      pipe(k, 'trim', chain, 0.006, 0x2a2b2e, 4, true);
      // Rear guard, lamp, indicators, plate, stand.
      k.add('ridePaint', guard(R + 0.06, 0.15, 0.2, 1.6).translate(0, R, 0.72), NAVY);
      k.box('taillamp', 0, 0.84, 1.0, 0.12, 0.06, 0.05, 0xc01820, 0.015);
      for (const x of [-0.17, 0.17]) {
        k.rod('trim', [x * 0.5, 0.85, 0.92], [x, 0.84, 0.94], 0.008, 0x1a1b1d, 6);
        k.box('amber', x, 0.82, 0.94, 0.05, 0.045, 0.05, 0xff9a30, 0.012);
      }
      k.add('plateBR', new THREE.PlaneGeometry(0.22, 0.12).translate(0, 0.66, 1.0));
      k.rod('trim', [-0.12, 0.26, 0.05], [-0.24, 0.02, 0.12], 0.014, 0x2b2d30, 8);
    },
    (k) => {
      // Fork: chrome stanchions into black legs, two yokes, gaiters; lamp, clocks, bars, mirrors, discs.
      for (const x of [-0.1, 0.1]) {
        k.rod('chrome', [x, 0.98, 0.04], [x, 0.56, -0.13], 0.024, 0xd6d9dc, 14);
        k.rod('trim', [x, 0.58, -0.125], [x, R, -0.24], 0.03, 0x1a1b1d, 14);
        k.add('chrome', new THREE.TorusGeometry(0.1, 0.018, 4, 40).scale(1, 1, 0.3).rotateY(Math.PI / 2).translate(x * 0.75, R, -0.24), 0xd0d3d6);
        k.box('trim', x * 0.78, R + 0.1, -0.15, 0.04, 0.09, 0.06, 0x2a2b2d, 0.01);
      }
      for (const y of [0.84, 0.97]) k.box('trim', 0, y, 0.01 - (0.97 - y) * 0.3, 0.27, 0.035, 0.07, 0x2a2b2d, 0.012);
      lamp(k, 0, 0.9, -0.17, 0.09, 0xc9ccd0, 0.1);
      for (const x of [-0.06, 0.06]) {
        k.add('trim', new THREE.CylinderGeometry(0.042, 0.042, 0.05, 20).rotateX(-0.5).translate(x, 1.03, 0.02), 0x1a1b1d);
        k.add('dial', new THREE.CircleGeometry(0.036, 24).rotateX(-0.5).translate(x, 1.045, 0.035));
      }
      pipe(k, 'chrome', [[-0.38, 1.0, 0.13], [-0.2, 1.0, 0.1], [0, 0.99, 0.08], [0.2, 1.0, 0.1], [0.38, 1.0, 0.13]], 0.012, 0xb9bdc2, 10);
      for (const x of [-1, 1]) {
        k.add('trim', drum(0.022, 0.13, 14).translate(x * 0.31, 1.0, 0.12), 0x1a1b1d);
        k.rod('chrome', [x * 0.22, 1.005, 0.09], [x * 0.32, 0.99, 0.04], 0.006, 0xb0b3b8, 6);
        k.rod('trim', [x * 0.22, 1.0, 0.08], [x * 0.3, 1.18, 0.02], 0.008, 0x1a1b1d, 6);
        k.box('trim', x * 0.32, 1.15, 0.01, 0.14, 0.08, 0.025, 0x1a1b1d, 0.01);
        k.add('mirror', new THREE.PlaneGeometry(0.12, 0.06).rotateY(Math.PI).translate(x * 0.32, 1.19, 0.024));
        k.rod('trim', [x * 0.12, 0.9, -0.12], [x * 0.25, 0.9, -0.12], 0.009, 0x1a1b1d, 6);
        k.box('amber', x * 0.27, 0.9, -0.12, 0.05, 0.045, 0.05, 0xff9a30, 0.012);
      }
      k.add('ridePaint', guard(R + 0.05, 0.12, 0.7, 2.5).translate(0, R, -0.24), NAVY);
    },
    (k) => {
      spokedWheel(k, R, 0.05, 0xd8a93a, 36, false);
      k.add('chrome', drum(0.06, 0.12, 20), 0x8d9096);
    },
  );
}

/** What the fine rides need on top of the stretch's (and the fine fleet's) materials. */
function rideMaterials(base: Mats): Map<string, THREE.Material> {
  const m = new Map(base);
  const paint = (base.get('fleetPaint') as THREE.MeshPhysicalMaterial).clone();
  m.set('ridePaint', paint);
  m.set('saddle', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.6 }));
  m.set('wicker', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, map: panel(64, 64, (g, w, h) => {
    g.fillStyle = '#a07a44';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 16) {
      const o = (y / 8) % 2 ? 8 : 0;
      g.fillStyle = '#c99c5c';
      g.fillRect((x + o) % w, y + 1, 10, 6);
      g.fillStyle = '#6a4f30';
      g.fillRect((x + o + 11) % w, y, 2, 8);
    }
  }, true) }));
  m.set('gripTape', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0x161718 }));
  m.set('beaconLime', new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x9be03a, emissive: 0x9be03a, emissiveIntensity: 0.35, roughness: 0.35 }));
  const decal = (name: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, glow = 0): void => {
    const map = panel(w, h, draw);
    m.set(name, new THREE.MeshStandardMaterial({ map, roughness: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) }));
  };
  const SANS = "'Gill Sans', 'Gill Sans MT', 'Helvetica Neue', Arial, sans-serif";
  decal('scootBrand', 512, 68, (g, w, h) => {
    g.fillStyle = '#24262a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9be03a';
    g.font = `bold 46px ${SANS}`;
    g.textBaseline = 'middle';
    g.fillText('KERBSIDE', 14, h / 2 + 2);
    g.fillStyle = '#cfd2d6';
    g.font = `24px ${SANS}`;
    g.fillText('No. 4471  ·  Park nicely', 270, h / 2 + 2);
  });
  decal('scootScreen', 128, 80, (g, w, h) => {
    g.fillStyle = '#05140a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9be03a';
    g.font = `bold 40px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('15', w / 2, h / 2);
  }, 0.8);
  decal('dial', 128, 128, (g, w, h) => {
    g.fillStyle = '#f2efe6';
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 3;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      g.beginPath();
      g.moveTo(w / 2 + Math.cos(a) * 44, h / 2 + Math.sin(a) * 44);
      g.lineTo(w / 2 + Math.cos(a) * 56, h / 2 + Math.sin(a) * 56);
      g.stroke();
    }
    g.strokeStyle = '#c01820';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.lineTo(w / 2 - 30, h / 2 + 26);
    g.stroke();
  }, 0.3);
  return m;
}

/**
 * GFX-MAP, step 64: a ride's lamps are lit as the vehicles' are (`vehicleLights`), battery lights and speedo with them.
 * `plain`: what each stands in for, for a ride that is parked.
 */
export function rideLights(m: Map<string, THREE.Material>): { lights: THREE.Material[]; plain: Map<THREE.Material, THREE.Material> } {
  const lit = new Map<string, THREE.Material>();
  vehicleLights(lit);
  const plain = new Map<THREE.Material, THREE.Material>();
  for (const [part, from] of [['headlamp', 'frontlamp'], ['taillamp', 'taillamp']] as const) {
    plain.set(lit.get(from)!, m.get(part)!);
    m.set(part, lit.get(from)!);
  }
  return { lights: [...plain.keys()], plain };
}

export const RIDE_MODELS: Record<VehicleId, (mats: Mats) => RideParts> = {
  bicycle: (mats) => bicycle(mats),
  scooter,
  ebike: (mats) => bicycle(mats, true),
  motorbike,
};

/**
 * GFX-MAP, step 69: lights the red of a ride's tail lamp when it brakes (its material also has the battery lights and the
 * speedo). The shape is shared with whatever else is made from this ride, so this one takes its own the first time.
 */
export function stopLamp(frame: THREE.Group): (on: boolean) => void {
  const mesh = frame.children.find((o): o is THREE.Mesh<THREE.BufferGeometry> => o.name === 'slice_taillamp' && o instanceof THREE.Mesh);
  let lit = false;
  let dim: ArrayLike<number> | null = null;
  return (on) => {
    if (!mesh || on === lit) return;
    lit = on;
    if (!dim) {
      dim = (mesh.geometry.getAttribute('color') as THREE.BufferAttribute).array.slice();
      mesh.geometry = mesh.geometry.clone();
    }
    const c = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < c.count; i++) {
      const [r, g, b] = [dim[i * 3]!, dim[i * 3 + 1]!, dim[i * 3 + 2]!];
      const k = on && r > 3 * g && r > 3 * b ? GFX.brake.lens : UNLIT;
      c.setXYZ(i, r * k[0], g * k[1], b * k[2]);
    }
    c.needsUpdate = true;
  };
}
const UNLIT = [1, 1, 1] as const;

/** The player's rides, built when first ridden. */
export function fineRides(materials: Mats): { parts: (id: VehicleId) => RideParts; tint: (color: number) => void; brake: (id: VehicleId, on: boolean) => void; patrolMoped: () => RideParts; plainMoped: (c: MopedColors) => RideParts; paint: THREE.Material } & ReturnType<typeof rideLights> {
  const mats = rideMaterials(fleetMaterials(materials));
  const lamps = rideLights(mats);
  const made = new Map<VehicleId, RideParts>();
  const stops = new Map<VehicleId, (on: boolean) => void>();
  return {
    parts: (id) => {
      let p = made.get(id);
      if (!p) {
        made.set(id, (p = RIDE_MODELS[id](mats)));
        stops.set(id, stopLamp(p.frame));
      }
      return p;
    },
    tint: (color) => void (mats.get('ridePaint') as THREE.MeshPhysicalMaterial).color.set(color),
    brake: (id, on) => stops.get(id)?.(on),
    /** A moped that is nobody's in particular (the courier's mate rides one), in its own paint. */
    plainMoped: (c) => moped(new Map([...mats, ['ridePaint', mats.get('ridePaint')!.clone()]]), c, false),
    /** The player's paint: what is not theirs (a shop's row outside) takes a copy. */
    paint: mats.get('ridePaint')!,
    ...lamps,
    patrolMoped: () => moped(new Map([...mats, ['ridePaint', mats.get('fleetPaint')!]]), POLICE_MODEL.moped, true),
  };
}


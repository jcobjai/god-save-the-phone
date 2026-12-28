import type * as THREE from 'three';
import { BIKE_MODEL, PEDAL_GEAR, type VehicleId } from '../config';
import { type P2, type P3, TileSoup, smoothNormals } from './tileSoup';

/** Everything the rider view needs to know about a vehicle. Model space as in BikeView: nose towards -z. */
export interface Ride {
  frame: () => THREE.BufferGeometry;
  /** Relative to the fork pivot. */
  fork: () => THREE.BufferGeometry;
  wheel: () => THREE.BufferGeometry;
  wheelRadius: number;
  forkZ: number;
  rearZ: number;
  /** Front axle, relative to the fork pivot. */
  axleZ: number;
  grip: { x: number; y: number; z: number };
  /** How far over the grip the wrist is held (m): less for whoever stands over the bar and reaches down to it. */
  wrist?: number;
  hip: { y: number; z: number };
  foot: { x: number; y: number; z: number };
  lean: number;
  /** Where its lamps are: height and how far back of the middle (m), for the glow round them (`lampAt`). */
  lamps: { tail: readonly [number, number]; head: readonly [number, number]; /** Size of the glow, to a car's. */ glow: number };
  /** Crank centre and radius: the legs go round. */
  pedal?: { y: number; z: number; r: number; /** Radians of crank a metre ridden. */ gear: number };
}

/** Where one of a ride's lamps is in the world, the ride standing at (x, y, z), leant `lean` to the right. Written to `out`. */
export function lampAt(out: { x: number; y: number; z: number }, x: number, y: number, z: number, heading: number, lean: number, [up, back]: readonly [number, number]): void {
  const side = Math.sin(lean) * up;
  out.x = x + Math.cos(heading) * side - Math.sin(heading) * back;
  out.y = y + Math.cos(lean) * up;
  out.z = z + Math.sin(heading) * side + Math.cos(heading) * back;
}

const make = (f: (s: TileSoup) => void): THREE.BufferGeometry => {
  const s = new TileSoup();
  s.frame(0, 0, 0);
  f(s);
  return smoothNormals(s.geometry(), 48);
};

/** Eight-sided bar between two points. */
function rod(s: TileSoup, a: P3, b: P3, r: number, color: number, tile = 'prop_white', r2 = r): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const len = Math.hypot(...d) || 1;
  const u = [d[0] / len, d[1] / len, d[2] / len] as const;
  const ref: P3 = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const p = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]] as const;
  const pl = Math.hypot(...p);
  const v: P3 = [p[0] / pl, p[1] / pl, p[2] / pl];
  const w: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const ring = (c: P3, rr: number): P3[] => Array.from({ length: 8 }, (_, i): P3 => {
    const k = (i / 8) * Math.PI * 2;
    const cs = Math.cos(k) * rr;
    const sn = Math.sin(k) * rr;
    return [c[0] + v[0] * cs + w[0] * sn, c[1] + v[1] * cs + w[1] * sn, c[2] + v[2] * cs + w[2] * sn];
  });
  s.skin([ring(a, r), ring(b, r2)], tile, color, (k, i): P2 => [i / 8, k]);
}

/** A run of bars through points. */
const pipe = (s: TileSoup, pts: readonly P3[], r: number, color: number): void => {
  for (let i = 0; i + 1 < pts.length; i++) rod(s, pts[i]!, pts[i + 1]!, r, color);
};
/** A disc about x, both faces: chainrings, brake discs. */
function disc(s: TileSoup, x: number, y: number, z: number, r: number, hole: number, color: number, n = 14): void {
  for (let i = 0; i < n; i++) {
    const at = (k: number, rr: number): P3 => [x, y + Math.sin((k / n) * Math.PI * 2) * rr, z + Math.cos((k / n) * Math.PI * 2) * rr];
    s.quad(at(i, hole), at(i + 1, hole), at(i + 1, r), at(i, r), 'prop_white', color, [0.43, 0.95, 0.4301, 0.9501]);
  }
}
/** Mudguard: an arc round an axle, `a0` to `a1` in radians from straight back over the top. */
function guard(s: TileSoup, y: number, z: number, r: number, w: number, a0: number, a1: number, n: number, color: number, tile = 'prop_white'): void {
  const at = (i: number, x: number, rr: number): P3 => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [x, y + Math.sin(a) * rr, z + Math.cos(a) * rr];
  };
  const rows = Array.from({ length: n + 1 }, (_, i): P3[] => [at(i, -w, r - 0.022), at(i, -w * 0.75, r), at(i, w * 0.75, r), at(i, w, r - 0.022)]);
  s.skin(rows, tile, color, (k, i): P2 => [i / 3, 0.75 + (k / n) * 0.2], false);
}
/** Round lamp facing forward. */
function beam(s: TileSoup, y: number, z: number, r: number, shell: number, n = 12): void {
  const ring = (rr: number, zz: number): P3[] => Array.from({ length: n }, (_, i): P3 => [Math.sin((i / n) * Math.PI * 2) * rr, y + Math.cos((i / n) * Math.PI * 2) * rr, zz]);
  s.skin([ring(r * 0.35, z + r * 1.25), ring(r * 0.85, z + r * 0.7), ring(r * 1.08, z), ring(r, z - 0.012)], 'prop_white', shell, (k, i): P2 => [i / n, k / 3]);
  const lens = ring(r, z - 0.012);
  for (let i = 0; i < n; i++) s.tri([0, y, z - 0.03], lens[i]!, lens[(i + 1) % n]!, [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'glow_white', 0xfff2b0);
}

/** A thin-tyred spoked wheel, axle along x. */
function spoked(radius: number, width: number, n: number, rim: number, spokes: number): THREE.BufferGeometry {
  return make((s) => {
    const at = (x: number, r: number): P3[] => Array.from({ length: n }, (_, i): P3 => [x, Math.sin((i / n) * Math.PI * 2) * r, Math.cos((i / n) * Math.PI * 2) * r]);
    s.skin([at(-width * 0.6, radius * 0.86), at(-width, radius * 0.95), at(0, radius), at(width, radius * 0.95), at(width * 0.6, radius * 0.86)], 'moped_tyre', 0xffffff, (k, i): P2 => [(i / n) * 5, k / 4]);
    s.skin([at(width * 0.6, radius * 0.86), at(-width * 0.6, radius * 0.86)], 'prop_white', rim, (k, i): P2 => [i / n, k]);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const t = 0.5 / radius;
      const end = (k: number): P3 => [0, Math.sin(a + k * t * 0.03) * radius * 0.88, Math.cos(a + k * t * 0.03) * radius * 0.88];
      s.tri([i % 2 ? 0.03 : -0.03, 0, 0], end(-1), end(1), [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'moped_metal', 0xc9ccd0);
      s.tri([i % 2 ? 0.03 : -0.03, 0, 0], end(1), end(-1), [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'moped_metal', 0xc9ccd0);
    }
    rod(s, [-0.05, 0, 0], [0.05, 0, 0], 0.03, 0x8d9096);
  });
}

const lamps = (s: TileSoup, y: number, z: number): void => s.box(0, y, z, 0.07, 0.06, 0.04, 0xd8231c, 'glow_white', 'glow_white');

/** A bicycle, and (D-029) the e-bike: the same machine with a battery on the down tube and a motor in the rear hub. */
const pedalBike = (paint: number, electric: boolean): Ride => ({
  wheelRadius: 0.34,
  wheel: () => spoked(0.34, 0.022, 24, 0xb9bdc2, 16),
  forkZ: -0.42,
  rearZ: 0.52,
  axleZ: -0.1,
  grip: { x: 0.25, y: 1.0, z: -0.04 },
  hip: { y: 1.02, z: 0.22 },
  foot: { x: 0.12, y: 0.3, z: 0.02 },
  lean: 0.62,
  // (The bicycle's lamp is on the fork's crown under the basket, the e-bike's under its bars.)
  lamps: { tail: [0.72, 0.76], head: electric ? [0.945, -0.55] : [0.695, -0.62], glow: 0.42 },
  pedal: { y: 0.31, z: 0.04, r: 0.16, gear: electric ? PEDAL_GEAR.ebike : PEDAL_GEAR.bicycle },
  frame: () =>
    make((s) => {
      if (electric) {
        rod(s, [0, 0.6, -0.33], [0, 0.4, -0.06], 0.05, 0x17181a);
        rod(s, [-0.05, 0.34, 0.52], [0.05, 0.34, 0.52], 0.075, 0x26282b);
        rod(s, [-0.035, 1.02, -0.07], [0.035, 1.02, -0.07], 0.03, 0x111214);
      }
      const crank: P3 = [0, 0.31, 0.04];
      const seat: P3 = [0, 0.84, 0.21];
      const head: P3 = [0, 0.84, -0.4];
      const low: P3 = [0, 0.7, -0.43];
      rod(s, crank, seat, 0.022, paint);
      rod(s, head, [0, 0.8, 0.2], 0.022, paint);
      rod(s, low, crank, 0.026, paint);
      rod(s, low, head, 0.028, paint);
      for (const x of [-0.06, 0.06]) {
        rod(s, crank, [x, 0.34, 0.52], 0.014, paint);
        rod(s, [0, 0.8, 0.2], [x, 0.34, 0.52], 0.012, paint);
      }
      rod(s, seat, [0, 0.95, 0.245], 0.016, 0xb9bdc2);
      shell(s, [[0.1, 0.02, 0.955, 0.985], [0.22, 0.045, 0.95, 0.99], [0.32, 0.085, 0.945, 1.0], [0.4, 0.07, 0.955, 0.995]], 'moped_seat', 0xffffff);
      for (const x of [-0.04, 0.04]) rod(s, [x, 0.955, 0.26], [x, 0.93, 0.36], 0.008, 0xb9bdc2);
      disc(s, 0.05, 0.31, 0.04, 0.095, 0.055, 0x8d9096);
      disc(s, 0.052, 0.34, 0.52, 0.04, 0.012, 0x8d9096, 10);
      rod(s, [-0.075, 0.31, 0.04], [0.075, 0.31, 0.04], 0.024, 0x3a3c40);
      // Chain guard, rack, and a lock that would not stop anyone.
      s.quad([0.062, 0.4, -0.05], [0.062, 0.4, 0.3], [0.062, 0.44, 0.26], [0.062, 0.44, -0.02], 'prop_white', paint);
      for (const x of [-0.07, 0.07]) {
        rod(s, [x, 0.74, 0.3], [x, 0.74, 0.72], 0.009, 0x22252a);
        rod(s, [x, 0.74, 0.62], [x * 0.9, 0.36, 0.53], 0.007, 0x22252a);
      }
      for (const z of [0.36, 0.5, 0.64]) rod(s, [-0.07, 0.742, z], [0.07, 0.742, z], 0.007, 0x22252a);
      pipe(s, [[0.03, 0.66, 0.15], [0.05, 0.6, 0.12], [0.05, 0.5, 0.09], [0.03, 0.45, 0.07]], 0.018, 0xd8a93a);
      rod(s, [0.04, 0.4, 0.04], [0.05, 0.37, 0.52], 0.008, 0x2a2a2c);
      rod(s, [0.04, 0.22, 0.04], [0.05, 0.3, 0.52], 0.008, 0x2a2a2c);
      guard(s, 0.34, 0.52, 0.375, 0.035, -0.1, 2.3, 10, 0x22252a);
      lamps(s, 0.72, 0.74);
    }),
  fork: () =>
    make((s) => {
      for (const x of [-0.05, 0.05]) rod(s, [x * 0.6, 0.7, 0], [x, 0.34, -0.1], 0.014, paint);
      rod(s, [0, 0.7, 0], [0, 0.98, 0.04], 0.018, 0xb9bdc2);
      rod(s, [0, 0.98, 0.04], [0, 1.0, -0.06], 0.016, 0xb9bdc2);
      rod(s, [-0.27, 1.0, -0.04], [0.27, 1.0, -0.04], 0.014, 0xb9bdc2);
      for (const x of [-1, 1]) rod(s, [x * 0.2, 1.0, -0.04], [x * 0.29, 1.0, -0.03], 0.02, 0x1a1b1d);
      beam(s, 0.7, -0.17, 0.04, 0xb9bdc2, 10);
      guard(s, 0.34, -0.1, 0.375, 0.035, 0.7, 2.6, 8, 0x22252a);
      for (const x of [-1, 1]) {
        rod(s, [x * 0.16, 1.0, -0.04], [x * 0.24, 0.985, -0.1], 0.008, 0xb9bdc2);
        pipe(s, [[x * 0.16, 1.0, -0.06], [x * 0.1, 0.96, -0.14], [x * 0.02, 0.86, -0.06]], 0.006, 0x1a1b1d);
      }
      s.tube(0.1, -0.04, 8, 1.005, 0.03, 1.04, 0.012, 0xb9bdc2, 'prop_white', 1, true);
      if (electric) return;
      // A wicker basket with nothing in it. Nothing at all.
      const rim = (y: number, w: number, d: number): P3[] => [[-w, y, -0.24 - d], [w, y, -0.24 - d], [w, y, -0.24 + d], [-w, y, -0.24 + d]];
      s.skin([rim(0.75, 0.13, 0.09), rim(0.97, 0.18, 0.13)], 'fig_straw', 0xc79a5e, (k, i): P2 => [i, k * 0.45]);
      s.skin([rim(0.97, 0.172, 0.122), rim(0.755, 0.124, 0.084)], 'fig_straw', 0x7a5c38, (k, i): P2 => [i, k * 0.45]);
      const [b0, b1, b2, b3] = rim(0.757, 0.125, 0.085);
      s.quad(b3!, b2!, b1!, b0!, 'fig_straw', 0x6a4f30);
      const lip = rim(0.97, 0.178, 0.128);
      for (let i = 0; i < 4; i++) rod(s, lip[i]!, lip[(i + 1) % 4]!, 0.013, 0x9a7444);
    }),
});
const BICYCLE = pedalBike(0x2f7f86, false);

const SCOOTER: Ride = {
  wheelRadius: 0.13,
  wheel: () => spoked(0.13, 0.035, 18, 0x8d9096, 8),
  forkZ: -0.42,
  rearZ: 0.45,
  axleZ: -0.07,
  grip: { x: 0.23, y: 1.1, z: 0.09 },
  wrist: -0.035,
  hip: { y: 1.02, z: 0.2 },
  foot: { x: 0.07, y: 0.24, z: 0.12 },
  lean: 0.14,
  lamps: { tail: [0.2, 0.62], head: [0.95, -0.43], glow: 0.42 },
  frame: () =>
    make((s) => {
      s.box(0, 0.13, 0.02, 0.2, 0.05, 0.8, 0x24262a, 'moped_metal', 'moped_tyre', 0x3a3c40);
      s.box(0, 0.135, 0.02, 0.215, 0.02, 0.78, 0x9be03a, 'glow_white', 'prop_white');
      shell(s, [[-0.4, 0.05, 0.1, 0.2], [-0.3, 0.09, 0.09, 0.19], [0.3, 0.1, 0.09, 0.15], [0.42, 0.06, 0.1, 0.17]], 'prop_white', 0x24262a);
      rod(s, [0, 0.16, -0.34], [0, 0.36, -0.43], 0.04, 0x24262a);
      rod(s, [-0.06, 0.36, -0.42], [0.06, 0.36, -0.42], 0.03, 0x9be03a);
      for (const x of [-0.055, 0.055]) rod(s, [x, 0.14, 0.34], [x, 0.13, 0.46], 0.02, 0x24262a);
      guard(s, 0.13, 0.45, 0.165, 0.05, 0.1, 2.2, 8, 0x24262a);
      disc(s, 0.042, 0.13, 0.45, 0.07, 0.03, 0xb9bdc2);
      pipe(s, [[-0.1, 0.12, 0.1], [-0.16, 0.06, 0.2], [-0.2, 0.02, 0.24]], 0.012, 0x55585e);
      for (const x of [-0.104, 0.104]) s.box(x, 0.13, -0.2, 0.012, 0.04, 0.1, 0xd98a1f);
      lamps(s, 0.24, 0.6);
    }),
  fork: () =>
    make((s) => {
      for (const x of [-0.05, 0.05]) rod(s, [x, 0.13, -0.07], [x * 0.6, 0.34, -0.03], 0.018, 0x55585e);
      rod(s, [0, 0.3, -0.03], [0, 1.1, 0.09], 0.026, 0x24262a);
      rod(s, [-0.25, 1.1, 0.09], [0.25, 1.1, 0.09], 0.016, 0x24262a);
      for (const x of [-1, 1]) rod(s, [x * 0.17, 1.1, 0.09], [x * 0.27, 1.1, 0.09], 0.023, 0x1a1b1d);
      s.box(0, 1.1, 0.09, 0.08, 0.05, 0.07, 0x9be03a, 'glow_white', 'glow_white');
      beam(s, 0.96, 0.02, 0.042, 0x1a1b1d, 12);
      guard(s, 0.13, -0.07, 0.165, 0.05, 0.9, 2.9, 8, 0x24262a);
      disc(s, 0.045, 0.13, -0.07, 0.07, 0.03, 0xb9bdc2);
      rod(s, [0, 0.28, -0.035], [0, 0.4, -0.02], 0.034, 0x9be03a);
      for (const x of [-1, 1]) {
        rod(s, [x * 0.15, 1.095, 0.06], [x * 0.24, 1.08, 0.03], 0.008, 0x55585e);
        pipe(s, [[x * 0.14, 1.09, 0.07], [x * 0.07, 1.02, 0.02], [x * 0.02, 0.84, 0.02], [x * 0.02, 0.42, -0.06]], 0.006, 0x1a1b1d);
      }
      s.quad([0.03, 1.155, 0.12], [-0.03, 1.155, 0.12], [-0.03, 1.155, 0.07], [0.03, 1.155, 0.07], 'glow_white', 0xd8ffb0);
    }),
};

const EBIKE = pedalBike(BIKE_MODEL.colors.body, true);

/** Elliptical hull along z: [z, half width, bottom, top]. */
function shell(s: TileSoup, rings: readonly (readonly [number, number, number, number])[], tile: string, color: number): void {
  const n = 10;
  const pts = rings.map(([z, w, y0, y1]): P3[] => Array.from({ length: n }, (_, i): P3 => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * w, (y0 + y1) / 2 + Math.cos(a) * ((y1 - y0) / 2), z];
  }));
  s.skin(pts, tile, color, (r, i): P2 => [r / (rings.length - 1), i / n]);
  for (const k of [0, pts.length - 1]) {
    const ring = pts[k]!;
    for (let i = 1; i + 1 < n; i++) {
      s.tri(ring[0]!, ring[i]!, ring[i + 1]!, [0, 0], [1, 0], [1, 1], tile, color);
      s.tri(ring[0]!, ring[i + 1]!, ring[i]!, [0, 0], [1, 0], [1, 1], tile, color);
    }
  }
}

const MOTORBIKE: Ride = {
  wheelRadius: 0.33,
  wheel: () => spoked(0.33, 0.085, 24, 0xd8a93a, 10),
  forkZ: -0.5,
  rearZ: 0.72,
  axleZ: -0.24,
  grip: { x: 0.31, y: 1.0, z: 0.12 },
  hip: { y: 0.86, z: 0.3 },
  foot: { x: 0.2, y: 0.4, z: 0.28 },
  // (Far enough forward for the hands to close on the grips.)
  lean: 0.78,
  lamps: { tail: [0.84, 1.05], head: [0.895, -0.79], glow: 0.7 },
  frame: () =>
    make((s) => {
      const paint = 0x1f2d52;
      shell(s, [[-0.48, 0.06, 0.62, 0.8], [-0.3, 0.17, 0.62, 0.96], [0, 0.19, 0.64, 0.98], [0.18, 0.12, 0.64, 0.84]], 'moped_panel', paint); // tank
      shell(s, [[0.1, 0.11, 0.7, 0.82], [0.35, 0.15, 0.7, 0.82], [0.62, 0.13, 0.74, 0.9], [0.95, 0.07, 0.84, 0.98]], 'moped_seat', 0xffffff); // seat and tail
      shell(s, [[-0.32, 0.15, 0.24, 0.6], [-0.05, 0.2, 0.22, 0.64], [0.28, 0.16, 0.24, 0.6]], 'moped_metal', 0x55585e); // engine
      for (let k = 0; k < 5; k++) s.box(0, 0.44 + k * 0.045, -0.12, 0.44, 0.02, 0.26, 0x8d9096, 'moped_metal');
      for (const x of [-1, 1]) {
        rod(s, [x * 0.08, 0.5, 0.2], [x * 0.11, 0.33, 0.72], 0.03, 0x22252a);
        rod(s, [x * 0.12, 0.74, 0.36], [x * 0.12, 0.36, 0.7], 0.025, 0xd8231c);
        rod(s, [x * 0.19, 0.26, 0.0], [x * 0.21, 0.3, 0.42], 0.04, 0xc9ccd0);
        rod(s, [x * 0.21, 0.3, 0.42], [x * 0.22, 0.35, 0.95], 0.052, 0xc9ccd0, 'prop_white', 0.064);
        rod(s, [x * 0.12, 0.4, 0.28], [x * 0.27, 0.39, 0.28], 0.016, 0x1a1b1d);
        rod(s, [x * 0.13, 0.84, 0.84], [x * 0.2, 0.83, 0.88], 0.01, 0x22252a);
      }
      rod(s, [0, 0.9, -0.44], [0, 0.4, 0.1], 0.03, 0x22252a);
      pipe(s, [[0.1, 0.5, -0.3], [0.13, 0.36, -0.42], [0.18, 0.25, -0.24], [0.19, 0.26, 0.0]], 0.032, 0xc9ccd0);
      pipe(s, [[-0.1, 0.5, -0.3], [-0.13, 0.36, -0.42], [-0.18, 0.25, -0.24], [-0.19, 0.26, 0.0]], 0.032, 0xc9ccd0);
      rod(s, [0.09, 0.4, 0.16], [0.1, 0.37, 0.72], 0.012, 0x2a2a2c);
      rod(s, [0.09, 0.28, 0.16], [0.1, 0.29, 0.72], 0.012, 0x2a2a2c);
      disc(s, 0.1, 0.33, 0.72, 0.1, 0.06, 0x8d9096);
      guard(s, 0.33, 0.72, 0.385, 0.1, 0.35, 1.7, 8, paint);
      for (const x of [-0.155, 0.155]) s.box(x, 0.62, 0.22, 0.03, 0.14, 0.22, paint);
      s.box(0, 0.6, 0.98, 0.2, 0.12, 0.02, 0xe6c83a);
      lamps(s, 0.86, 0.96);
      for (const x of [-0.22, 0.22]) s.box(x, 0.8, 0.88, 0.06, 0.06, 0.06, 0xd98a1f);
    }),
  fork: () =>
    make((s) => {
      for (const x of [-0.1, 0.1]) rod(s, [x, 0.33, -0.24], [x, 0.98, 0.04], 0.03, 0xd8a93a);
      shell(s, [[-0.2, 0.05, 0.84, 0.98], [-0.12, 0.13, 0.8, 1.04], [0.02, 0.12, 0.82, 1.02]], 'moped_panel', 0x1f2d52);
      beam(s, 0.93, -0.22, 0.095, 0xc9ccd0, 14);
      for (const x of [-0.06, 0.06]) {
        s.tube(x, -0.02, 10, 1.02, 0.045, 1.07, 0.045, 0x22252a, 'prop_white', 1, true);
        rod(s, [x * 3, 0.9, -0.1], [x * 4.2, 0.9, -0.1], 0.01, 0x22252a);
        s.box(x * 4.4, 0.875, -0.1, 0.05, 0.05, 0.05, 0xd98a1f);
      }
      for (const x of [-0.07, 0.07]) disc(s, x, 0.33, -0.24, 0.15, 0.07, 0xb9bdc2);
      rod(s, [-0.34, 1.0, 0.1], [0.34, 1.0, 0.1], 0.018, 0x22252a);
      for (const x of [-1, 1]) {
        rod(s, [x * 0.24, 1.0, 0.12], [x * 0.37, 1.0, 0.12], 0.025, 0x1a1b1d);
        rod(s, [x * 0.24, 1.0, 0.08], [x * 0.32, 1.17, 0.02], 0.01, 0x22252a);
        s.box(x * 0.34, 1.14, 0.0, 0.15, 0.09, 0.03, 0x22252a);
      }
      guard(s, 0.33, -0.24, 0.385, 0.1, 0.7, 2.7, 10, 0x1f2d52);
    }),
};

export const RIDES: Record<VehicleId, Ride> = { bicycle: BICYCLE, scooter: SCOOTER, ebike: EBIKE, motorbike: MOTORBIKE };

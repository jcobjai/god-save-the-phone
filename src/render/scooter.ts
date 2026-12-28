import type * as THREE from 'three';
import { BIKE_MODEL } from '../config';
import { type P2, type P3, TileSoup, smoothNormals } from './tileSoup';

const M = BIKE_MODEL;
export const FRONT_Z = -M.wheelbase / 2;
export const REAR_Z = M.wheelbase / 2;
/** The fork pivots about a vertical axis here; fork geometry is relative to it. */
export const FORK_Z = FRONT_Z + 0.12;
/** Grip centres, relative to the fork pivot. */
export const GRIP = { x: 0.3, y: 1.02, z: 0.13 } as const;

export interface ScooterColors {
  body: number;
  accent: number;
  trim: number;
  light: number;
  tail: number;
}

const make = (f: (s: TileSoup) => void): THREE.BufferGeometry => {
  const s = new TileSoup();
  s.frame(0, 0, 0);
  f(s);
  return smoothNormals(s.geometry(), 58);
};

/** Eight-sided cross-section in the x / y plane at depth z: half width, bottom, top. */
const section = (z: number, w: number, y0: number, y1: number): P3[] => {
  const c = Math.min(w, (y1 - y0) / 2) * 0.45;
  return [[-w + c, y0, z], [w - c, y0, z], [w, y0 + c, z], [w, y1 - c, z], [w - c, y1, z], [-w + c, y1, z], [-w, y1 - c, z], [-w, y0 + c, z]];
};
/** Loft along z, front to back. Sides take the tile by height, so coach lines run the length of the body. */
function hull(s: TileSoup, rings: P3[][], tile: string, color: number, yLo: number, yHi: number): void {
  const z0 = rings[0]![0]![2];
  const z1 = rings[rings.length - 1]![0]![2];
  const uv = (r: number, i: number): P2 => {
    const p = rings[r]![i % 8]!;
    return [(p[2] - z0) / (z1 - z0), (p[1] - yLo) / (yHi - yLo)];
  };
  // Rings listed back to front so the outside faces out.
  const rev = [...rings].reverse();
  s.skin(rev, tile, color, (r, i) => uv(rings.length - 1 - r, i));
  for (const [ring, flip] of [[rings[0]!, true], [rings[rings.length - 1]!, false]] as const)
    for (let i = 1; i < 7; i++) {
      const t = (k: number): P2 => [0.1 + ring[k]![0] * 0.3, (ring[k]![1] - yLo) / (yHi - yLo)];
      if (flip) s.tri(ring[0]!, ring[i + 1]!, ring[i]!, t(0), t(i + 1), t(i), tile, color);
      else s.tri(ring[0]!, ring[i]!, ring[i + 1]!, t(0), t(i), t(i + 1), tile, color);
    }
}

/** Tyre, rim and hub, axle along x through the origin. */
export const wheelGeometry = (): THREE.BufferGeometry =>
  make((s) => {
    const n = M.wheelSegments;
    const r = M.wheelRadius;
    const w = M.wheelWidth / 2;
    const at = (x: number, rr: number): P3[] => Array.from({ length: n }, (_, i): P3 => [x, Math.sin((i / n) * Math.PI * 2) * rr, Math.cos((i / n) * Math.PI * 2) * rr]);
    const tyre = [at(-w * 0.8, r * 0.62), at(-w, r * 0.86), at(-w * 0.5, r), at(w * 0.5, r), at(w, r * 0.86), at(w * 0.8, r * 0.62)];
    s.skin(tyre, 'moped_tyre', 0xffffff, (k, i): P2 => [(i / n) * 4, k / 5]);
    for (const side of [-1, 1]) {
      const rim = at(side * w * 0.7, r * 0.62);
      const hub: P3 = [side * w * 1.1, 0, 0];
      for (let i = 0; i < n; i++) {
        const a = rim[i]!;
        const b = rim[(i + 1) % n]!;
        // Alternate light and dark wedges read as cast spokes when the wheel turns.
        const color = i % 2 ? 0x3c3f45 : 0xd2d6da;
        if (side > 0) s.tri(hub, b, a, [0.5, 0.5], [0.4, 0.1], [0.1, 0.1], 'prop_white', color);
        else s.tri(hub, a, b, [0.5, 0.5], [0.1, 0.1], [0.4, 0.1], 'prop_white', color);
      }
    }
  });

/** Everything that does not steer. */
export const frameGeometry = (c: ScooterColors): THREE.BufferGeometry =>
  make((s) => {
    // Tail: engine cowls swelling over the rear wheel, then a raised tail.
    hull(s, [section(0.12, 0.13, 0.34, 0.6), section(0.26, 0.2, 0.3, 0.7), section(0.56, 0.235, 0.27, 0.72), section(0.82, 0.19, 0.36, 0.72), section(0.96, 0.1, 0.5, 0.7)], 'moped_panel', c.body, 0.25, 0.74);
    // Floorboard and the tunnel up to the leg shield.
    hull(s, [section(-0.4, 0.17, 0.24, 0.31), section(-0.1, 0.2, 0.22, 0.29), section(0.2, 0.18, 0.24, 0.33)], 'moped_metal', 0x55585e, 0.2, 0.4);
    hull(s, [section(-0.44, 0.09, 0.28, 0.5), section(-0.3, 0.08, 0.26, 0.42)], 'moped_panel', c.body, 0.2, 0.6);
    // Seat: stepped, with a little kick at the back.
    hull(s, [section(0.06, 0.11, 0.7, 0.78), section(0.16, 0.16, 0.69, 0.8), section(0.46, 0.165, 0.7, 0.8), section(0.56, 0.16, 0.72, 0.86), section(0.8, 0.13, 0.72, 0.85)], 'moped_seat', 0xffffff, 0.68, 0.88);
    // Grab rail, number plate, exhaust, engine, stand.
    s.box(0, 0.8, 0.92, 0.26, 0.04, 0.05, c.trim);
    s.quad([-0.1, 0.4, 1.0], [0.1, 0.4, 1.0], [0.1, 0.5, 0.985], [-0.1, 0.5, 0.985], 'prop_white', 0xe6c83a, [0, 0, 0.3, 0.2]);
    s.box(0, 0.36, 0.9, 0.12, 0.2, 0.06, c.trim);
    hull(s, [section(0.2, 0.035, 0.21, 0.28), section(0.5, 0.06, 0.2, 0.32), section(0.98, 0.05, 0.24, 0.34)].map((r) => r.map((p): P3 => [p[0] + 0.21, p[1], p[2]])), 'prop_white', 0xc9ccd0, 0.18, 0.36);
    s.box(-0.14, 0.2, 0.5, 0.14, 0.2, 0.34, 0x8a8d92, 'moped_metal');
    // Tail light and indicators.
    s.box(0, 0.6, 0.945, 0.16, 0.07, 0.05, c.tail, 'glow_white', 'glow_white');
    for (const x of [-0.16, 0.16]) s.box(x, 0.6, 0.91, 0.06, 0.06, 0.05, 0xd98a1f);
    // Rubber strips to stand on, a luggage rail round the seat, a side stand, and a bright line along each cowl.
    for (const x of [-0.1, -0.033, 0.033, 0.1]) s.box(x, 0.292, -0.1, 0.03, 0.012, 0.44, 0x1a1b1d);
    for (const x of [-0.15, 0.15]) {
      s.box(x, 0.82, 0.78, 0.025, 0.025, 0.3, 0xc9ccd0);
      s.box(x, 0.74, 0.9, 0.025, 0.09, 0.025, 0xc9ccd0);
      s.box(x * 1.58, 0.5, 0.54, 0.012, 0.025, 0.5, c.accent);
      s.box(x * 1.2, 0.26, 0.5, 0.03, 0.05, 0.1, 0x2b2d30);
    }
    s.box(-0.17, 0.21, 0.36, 0.025, 0.03, 0.26, 0x55585e);
  });

/** The leg shield, foot to top: height, half width, and how far back of the fork pivot. */
const SHIELD = [[0.3, 0.1, 0.07], [0.5, 0.19, 0.05], [0.72, 0.215, 0.075], [0.88, 0.15, 0.1]] as const;

/** A whole moped from too far off to tell: cowl, shield, seat, bars, box, two wheels. */
export const farMoped = (c: ScooterColors): THREE.BufferGeometry =>
  make((s) => {
    hull(s, [section(0.12, 0.13, 0.34, 0.6), section(0.56, 0.235, 0.27, 0.72), section(0.96, 0.1, 0.5, 0.7)], 'moped_panel', c.body, 0.25, 0.74);
    s.box(0, 0.7, 0.42, 0.28, 0.1, 0.7, 0x2a2018);
    s.box(0, 0.24, -0.1, 0.34, 0.06, 0.6, 0x55585e);
    // Leg shield, and the chequers on the panniers: the full model's own (`forkGeometry`, `PoliceView`), without the bow.
    s.skin(SHIELD.map(([y, w, z]): P3[] => [[w, y, FORK_Z + z + 0.04], [-w, y, FORK_Z + z + 0.04]]), 'moped_panel', c.body, (r, i): P2 => [i, r / 3], false);
    s.box(0, 0.2, FORK_Z - 0.12, 0.09, 0.42, 0.06, c.body);
    s.box(0, 0.9, FORK_Z + 0.04, 0.24, 0.16, 0.24, c.body);
    s.box(0, 1.0, FORK_Z + 0.1, 0.66, 0.04, 0.04, c.trim);
    s.box(0, 0.94, FORK_Z - 0.1, 0.14, 0.12, 0.04, c.light, 'glow_white', 'glow_white');
    s.box(0, 0.6, 0.95, 0.16, 0.07, 0.04, c.tail, 'glow_white', 'glow_white');
    s.box(0, 0.82, 0.86, 0.36, 0.14, 0.3, c.body);
    for (const x of [-0.27, 0.27]) {
      s.box(x, 0.42, 0.66, 0.14, 0.26, 0.36, c.body);
      const e = x + Math.sign(x) * 0.072;
      const [l, r] = x < 0 ? [0.5, 0.82] : [0.82, 0.5];
      s.quad([e, 0.46, l], [e, 0.46, r], [e, 0.64, r], [e, 0.64, l], 'veh_patrol_side', 0xffffff, [0, 0.37, 0.25, 0.57]);
    }
    for (const z of [FORK_Z - 0.12, REAR_Z])
      for (const x of [-0.05, 0.05]) {
        const at = (i: number): P3 => [x, M.wheelRadius + Math.sin((i / 8) * Math.PI * 2) * M.wheelRadius, z + Math.cos((i / 8) * Math.PI * 2) * M.wheelRadius];
        for (let i = 1; i + 1 < 8; i++) s.tri(at(0), at(i), at(i + 1), [0.4, 0.9], [0.45, 0.9], [0.45, 0.95], 'prop_white', 0x1c1d1f);
      }
  });

/** Fork, leg shield, bars, headlight and mirrors, relative to the fork pivot. */
export const forkGeometry = (c: ScooterColors): THREE.BufferGeometry =>
  make((s) => {
    for (const x of [-0.085, 0.085]) s.box(x, 0.24, -0.1, 0.035, 0.36, 0.05, 0xa8acb2);
    // Mudguard arched over the wheel.
    const arch = (z: number, y: number): P3[] => [[-0.085, y, z], [0.085, y, z]];
    const pts = [[-0.385, 0.36], [-0.36, 0.43], [-0.31, 0.5], [-0.23, 0.555], [-0.13, 0.578], [-0.04, 0.565], [0.04, 0.525], [0.1, 0.46]] as const;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = arch(pts[i]![0], pts[i]![1]);
      const [d, e] = arch(pts[i + 1]![0], pts[i + 1]![1]);
      s.quad(d!, e!, b!, a!, 'moped_panel', c.body, [0.1, 0.8, 0.4, 0.95]);
      s.quad([a![0], a![1] - 0.07, a![2]], [d![0], d![1] - 0.07, d![2]], d!, a!, 'moped_panel', c.body, [0.1, 0.3, 0.4, 0.5]);
      s.quad([e![0], e![1] - 0.07, e![2]], [b![0], b![1] - 0.07, b![2]], b!, e!, 'moped_panel', c.body, [0.1, 0.3, 0.4, 0.5]);
    }
    // Leg shield: a bowed sheet, coloured in front and dark behind.
    const shield = SHIELD.map(([y, w, z]): P3[] => [[w, y, z + 0.07], [w * 0.55, y, z], [-w * 0.55, y, z], [-w, y, z + 0.07]]);
    s.skin(shield, 'moped_panel', c.body, (r, i): P2 => [i / 3, r / 3], false);
    s.skin(shield.map((r) => [...r].reverse().map((p): P3 => [p[0], p[1], p[2] + 0.025])), 'moped_panel', c.trim, (r, i): P2 => [i / 3, r / 3], false);
    s.quad([0.05, 0.42, 0.048], [-0.05, 0.42, 0.048], [-0.05, 0.8, 0.058], [0.05, 0.8, 0.058], 'prop_white', c.accent, [0, 0, 0.2, 0.6]);
    // Headset, headlight, bars, grips, mirrors.
    hull(s, [section(-0.06, 0.1, 0.92, 1.06), section(0.06, 0.16, 0.9, 1.08), section(0.17, 0.12, 0.92, 1.04)], 'moped_panel', c.body, 0.88, 1.1);
    s.tube(0, 0, 4, 0.45, 0.04, 0.95, 0.04, c.trim);
    const lens: P3[] = Array.from({ length: 8 }, (_, i): P3 => [Math.sin((i / 8) * Math.PI * 2) * 0.078, 0.985 + Math.cos((i / 8) * Math.PI * 2) * 0.07, -0.075]);
    for (let i = 0; i < 8; i++) s.tri([0, 0.985, -0.095], lens[i]!, lens[(i + 1) % 8]!, [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'glow_white', c.light);
    s.box(0, GRIP.y - 0.02, GRIP.z - 0.03, 0.66, 0.035, 0.035, c.trim);
    for (const x of [-1, 1]) {
      s.box(x * GRIP.x, GRIP.y - 0.025, GRIP.z - 0.03, 0.13, 0.05, 0.05, 0x1a1b1d);
      s.box(x * 0.25, GRIP.y + 0.02, GRIP.z - 0.06, 0.02, 0.2, 0.02, c.trim);
      // Round mirrors, levers, and indicators on the headset.
      const face = (r: number, z: number): P3[] => Array.from({ length: 10 }, (_, i): P3 => [x * 0.27 + Math.sin((i / 10) * Math.PI * 2) * r, GRIP.y + 0.25 + Math.cos((i / 10) * Math.PI * 2) * r * 0.9, GRIP.z - 0.06 + z]);
      s.skin([face(0.02, -0.045), face(0.06, -0.02), face(0.066, 0)], 'prop_white', 0x23262a, (k, i): P2 => [i / 10, k / 2]);
      const glass = face(0.06, 0.004);
      for (let i = 1; i + 1 < 10; i++) s.tri(glass[0]!, glass[i + 1]!, glass[i]!, [0.4, 0.9], [0.45, 0.9], [0.45, 0.95], 'prop_white', 0x8fa2b0);
      s.box(x * GRIP.x * 0.85, GRIP.y - 0.02, GRIP.z - 0.09, 0.14, 0.015, 0.02, 0x8d9094);
      s.box(x * 0.165, 0.95, 0.04, 0.04, 0.05, 0.07, 0xd98a1f);
    }
  });

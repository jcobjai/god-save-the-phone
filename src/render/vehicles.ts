import type * as THREE from 'three';
import { TRAFFIC_MODEL } from '../config';
import type { VehicleKind } from '../map/tiles';
import { FLEET_SPECS } from '../slice/fleetSpecs';
import { type P2, type P3, TileSoup, smoothNormals } from './tileSoup';

/**
 * Traffic, built in code: a shell with real wheel arches and a glasshouse, lamps, plates and trim, in two levels of detail.
 * Nose towards -z, right is +x, on the ground at y = 0. Nobody's marque: proportions only, and every word on them is ours.
 */
export type Detail = 'near' | 'far';
/** What can be built: the four kinds of traffic, three more car bodies and a box truck (VEHICLES-REAL), and the Patrol's. */
export type Build = VehicleKind | 'saloon' | 'suv' | 'estate' | 'truck' | 'patrol';
export const BUILDS: readonly Build[] = ['car', 'saloon', 'suv', 'estate', 'cab', 'van', 'truck', 'bus', 'patrol'];
const KINDS: Record<Build, VehicleKind> = { car: 'car', saloon: 'car', suv: 'car', estate: 'car', patrol: 'car', cab: 'cab', van: 'van', truck: 'van', bus: 'bus' };
/** The kind the rules know it as: its size, and how it drives. */
export const kindOf = (b: Build): VehicleKind => KINDS[b];

export const PAINT = 1;
export const GLASS = 2;
const TAU = Math.PI * 2;

/** Bits of the old painted vehicle tiles, as [u0, v0, u1, v1]. */
type Rect = readonly [number, number, number, number];
const cut = (x0: number, y0: number, x1: number, y1: number): Rect => [x0 / 128, 1 - y1 / 128, x1 / 128, 1 - y0 / 128];
const PLATE = cut(42, 100, 86, 112);
const GRILLE = cut(35, 77, 93, 95);
const BLIND_FRONT = cut(22, 54, 106, 66);
const BLIND_BACK = cut(38, 54, 90, 65);
const LOUVRES = cut(22, 66, 106, 93);
const ADVERT = cut(16, 52.5, 108, 64);
const CHEQUERS = cut(0, 55, 128, 80.5);
const PATROL = cut(30, 83, 98, 97.5);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Piecewise straight line through [x, y] points. */
const curve = (pts: readonly (readonly [number, number])[], x: number): number => {
  if (x <= pts[0]![0]) return pts[0]![1];
  for (let i = 0; i + 1 < pts.length; i++) if (x <= pts[i + 1]![0]) return lerp(pts[i]![1], pts[i + 1]![1], (x - pts[i]![0]) / (pts[i + 1]![0] - pts[i]![0]));
  return pts[pts.length - 1]![1];
};

/** How each build is finished; its shape is the detailed fleet's (`FLEET_SPECS`, src/slice/fleetSpecs.ts). */
interface Style {
  kind: VehicleKind;
  /** Paintwork before the vehicle's tint (the detailed model's body colour). */
  paint: number;
  bumper: number;
  lamp: 'round' | 'oblong';
  chrome: number;
}

const STYLES: Record<Exclude<Build, 'bus'>, Style> = {
  car: { kind: 'car', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
  saloon: { kind: 'car', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
  suv: { kind: 'car', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
  estate: { kind: 'car', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
  cab: { kind: 'cab', paint: 0x16181a, bumper: 0xd8d8d8, lamp: 'round', chrome: 0xdddddd },
  van: { kind: 'van', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
  truck: { kind: 'van', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
  patrol: { kind: 'car', paint: 0xffffff, bumper: 0x1b1c1f, lamp: 'oblong', chrome: 0x2b2d30 },
};

/** The window tile keeps a little light of its own for night, and a gradient that reads as depth: the dark card behind the glass. */
const PANE: Rect = cut(40, 13, 62, 50);
const BUS_PANE: Rect = cut(28, 15, 41, 41);
/** One flat speck of the plain tile: paint is smooth, whatever the size of the panel. */
const FLAT: Rect = [0.43, 0.95, 0.4301, 0.9501];

/** Heights (share of the glasshouse) that everything in it is cut at, so the pieces meet. */
const RAILS = [0, 0.06, 0.4, 0.93, 1];

/** Wraps a soup with the two surfaces everything is made of. */
class Coach {
  readonly s = new TileSoup();
  constructor(
    /** Things face away from this line through the body. */
    private readonly mid: number,
    readonly paint: number,
  ) {
    this.s.frame(0, 0, 0);
  }
  /** A patch facing out of the body, whichever way round it was listed. */
  quad(a: P3, b: P3, c: P3, d: P3, tile: string, color: number, uv: Rect = FLAT, flag = 0): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2 - this.mid, cz = (a[2] + c[2]) / 2;
    this.s.flag = flag;
    if (nx * cx * 2 + ny * cy * 2 + nz * cz * 0.35 >= 0) this.s.quad(a, b, c, d, tile, color, uv);
    else this.s.quad(b, a, d, c, tile, color, [uv[2], uv[1], uv[0], uv[3]]);
    this.s.flag = 0;
  }
  body(a: P3, b: P3, c: P3, d: P3, color = this.paint): void {
    this.quad(a, b, c, d, 'prop_white', color, FLAT, PAINT);
  }
  /** Listed bottom-left, bottom-right, top-right, top-left. */
  glass(a: P3, b: P3, c: P3, d: P3, tile = 'veh_car_side', rect: Rect = PANE): void {
    this.quad(a, b, c, d, tile, 0xffffff, rect, GLASS);
  }
  /** A picture on something that faces along x: `s` is the side, z runs front to back. */
  sticker(side: 1 | -1, x: number, y0: number, y1: number, z0: number, z1: number, tile: string, r: Rect, color = 0xffffff): void {
    const X = side * x;
    // Read from outside, left to right: towards the tail on the left, towards the nose on the right.
    const [l, rr] = side < 0 ? [z0, z1] : [z1, z0];
    this.s.quad([X, y0, l], [X, y0, rr], [X, y1, rr], [X, y1, l], tile, color, r);
  }
  /** A picture on the nose (-1) or tail (1). */
  badge(end: 1 | -1, z: number, x0: number, x1: number, y0: number, y1: number, tile: string, r: Rect, color = 0xffffff): void {
    const [l, rr] = end < 0 ? [x1, x0] : [x0, x1];
    this.s.quad([l, y0, z], [rr, y0, z], [rr, y1, z], [l, y1, z], tile, color, r);
  }
  /** Thin dark line down a side (a door shut). */
  line(a: P3, b: P3, w: number, color: number): void {
    this.s.quad([a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [b[0], b[1], b[2] + w], [b[0], b[1], b[2] - w], 'prop_white', color, [0.4, 0.94, 0.41, 0.95]);
  }
  /** A round lens facing along z. */
  lens(x: number, y: number, z: number, r: number, end: 1 | -1, n: number, color: number, rim: number): void {
    const at = (i: number, k: number, zz: number): P3 => [x + Math.sin((i / n) * TAU) * r * k, y + Math.cos((i / n) * TAU) * r * k, zz];
    for (let i = 0; i < n; i++) {
      this.s.quad(at(i, 1.18, z), at(i + 1, 1.18, z), at(i + 1, 1.0, z + end * 0.03), at(i, 1.0, z + end * 0.03), 'prop_white', rim, [0.4, 0.94, 0.46, 0.98]);
      this.s.tri([x, y, z + end * 0.05], at(i, 1, z + end * 0.03), at(i + 1, 1, z + end * 0.03), [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'glow_white', color);
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, tile = 'prop_white'): void {
    this.s.box(x, y, z, w, h, d, color, tile, tile);
  }
}

const LAMP = 0xfff4d8;
const RED = 0xb81c16;
const AMBER = 0xe08a1e;
const BLACK = 0x17181a;

/**
 * Cars, cabs and vans. FB-1211-18: cut from the detailed model's own numbers (plan, belt, deck, cabin, pillars, axles), so
 * the full and simple models are that car with fewer faces, not another car.
 */
function shell(build: Exclude<Build, 'bus'>, detail: Detail): THREE.BufferGeometry {
  const S = STYLES[build];
  const spec = FLEET_SPECS[build]!;
  const L = spec.length;
  const hw = spec.half;
  const near = detail === 'near';
  const c = new Coach(0.6, S.paint);
  const s = c.s;
  const Z = (t: number): number => (t - 0.5) * L;
  const arch = spec.wheel + 0.07;
  const wheelY = spec.wheel;
  const axT = spec.axles.map((a) => a / L);
  const { a0, a1, c1, c0, tuck, pillars } = spec.cabin;
  const box = spec.box !== undefined;

  const halfAt = (t: number): number => curve(spec.plan, t * L) * hw;
  const beltAt = (t: number): number => curve(spec.belt, t * L);
  /** Edge of the bonnet and boot lid; the middle is `CROWN` higher, as on the detailed body. */
  const CROWN = 0.03;
  const deckAt = (t: number): number => Math.max(beltAt(t) + 0.005, curve(spec.deck, t * L)) - CROWN;
  const bottomAt = (t: number): number => {
    const u = t * L;
    let y = spec.sill + 0.16 * Math.max(0, 1 - u / 0.35) ** 2 + 0.14 * Math.max(0, 1 - (L - u) / 0.35) ** 2;
    for (const a of spec.axles) {
      const d = Math.abs(u - a);
      if (d < arch) y = Math.max(y, wheelY + Math.sqrt(arch * arch - d * d));
    }
    return y;
  };
  const knots = (pts: readonly (readonly [number, number])[]): number[] => pts.map(([u]) => u / L);
  /** Stations along the body: where its lines bend, the cabin's ends, and enough in the arches to make them round. */
  const ts = new Set<number>(
    near
      ? [...knots(spec.plan), ...knots(spec.belt), ...knots(spec.deck), a0 / L, c0 / L, 0.5, 0.97]
      : [0, 0.06, a0 / L, c0 / L, 0.5, 0.94, 1, ...(box ? knots(spec.deck).slice(-5) : [])],
  );
  for (const w of axT) for (const k of near ? [-1.001, -0.97, -0.82, -0.55, -0.2, 0.2, 0.55, 0.82, 0.97, 1.001] : [-1.001, -0.8, 0, 0.8, 1.001]) ts.add(w + (k * arch) / L);
  const stations = [...ts].filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b).filter((t, i, all) => i === 0 || t - all[i - 1]! > 0.004);
  /** The side's outline at a station, sill to deck edge: tucked under, full at the shoulder, rolled over to the lid. */
  const rows = near ? 5 : 3;
  const FOOT = 0.925;
  const section = (t: number, side: number): P3[] => {
    const w = halfAt(t);
    const b = bottomAt(t);
    const d = deckAt(t);
    const cr = Math.max(Math.min(beltAt(t), d - 0.02), b + 0.02);
    const full: [number, number][] = [[0.945, b], [0.99, lerp(b, cr, 0.55)], [0.985, cr], [0.955, lerp(cr, d, 0.5)], [FOOT, d]];
    const pick = near ? full : [full[0]!, full[2]!, full[4]!];
    return pick.map(([k, y]): P3 => [side * w * k, y, Z(t)]);
  };
  for (const side of [1, -1])
    for (let i = 0; i + 1 < stations.length; i++) {
      const a = section(stations[i]!, side);
      const b = section(stations[i + 1]!, side);
      for (let r = 0; r + 1 < rows; r++) c.body(a[r]!, b[r]!, b[r + 1]!, a[r + 1]!);
    }
  // Bonnet and boot lid (a van's box top too), crowned.
  const [foot0, foot1] = [a0 / L, c0 / L];
  const cols = near ? [-1, -0.55, 0, 0.55, 1] : [-1, 0, 1];
  const deck = (t: number, k: number): P3 => [halfAt(t) * FOOT * k, deckAt(t) + (1 - k * k) * CROWN, Z(t)];
  for (let i = 0; i + 1 < stations.length; i++) {
    const [t0, t1] = [stations[i]!, stations[i + 1]!];
    if (t0 >= foot0 - 1e-6 && t1 <= foot1 + 1e-6) continue;
    for (let k = 0; k + 1 < cols.length; k++) c.body(deck(t0, cols[k]!), deck(t1, cols[k]!), deck(t1, cols[k + 1]!), deck(t0, cols[k + 1]!));
  }
  // The two ends, flat like the detailed body's.
  const endCols = near ? [-1, -0.6, 0, 0.6, 1] : [-1, 0, 1];
  for (const end of [-1, 1] as const) {
    const t = end < 0 ? 0 : 1;
    const sec = section(t, 1);
    for (let r = 0; r + 1 < sec.length; r++)
      for (let k = 0; k + 1 < endCols.length; k++) {
        const p = (row: number, col: number): P3 => [sec[row]![0] * endCols[col]!, sec[row]![1] + (row === sec.length - 1 ? (1 - endCols[col]! ** 2) * CROWN : 0), Z(t)];
        c.body(p(r, k), p(r, k + 1), p(r + 1, k + 1), p(r + 1, k));
      }
  }

  // --- glasshouse: foot on the shoulder, head tucked in under the roof's edge
  const footAt = (u: number, side: number): P3 => {
    const t = lerp(foot0, foot1, u);
    return [side * halfAt(t) * FOOT, deckAt(t), Z(t)];
  };
  const roofT = (u: number): number => lerp(a1 / L, c1 / L, u);
  const roofY = (t: number): number => curve(spec.cabin.roof, t * L);
  const ROOF = 0.055;
  const roofAt = (u: number, side: number): P3 => {
    const t = roofT(u);
    return [side * halfAt(t) * tuck, roofY(t) - ROOF, Z(t)];
  };
  const wall = (u: number, v: number, side: number): P3 => {
    const a = footAt(u, side);
    const b = roofAt(u, side);
    const belly = Math.sin(v * Math.PI) * 0.012;
    return [lerp(a[0], b[0], v) + side * belly, lerp(a[1], b[1], v), lerp(a[2], b[2], v)];
  };
  const inset = (p: P3, d: number): P3 => [p[0] - Math.sign(p[0]) * d, p[1], p[2]];
  // Side glass in one run from screen to back window, broken by the detailed model's pillars.
  const span = c0 - a0;
  const sideRuns: [number, 'b' | 'g'][] = [[0.04 / span, 'b']];
  // From afar the pillars between are too thin to keep.
  if (near) for (const p of pillars) sideRuns.push([(p - a0 - 0.035) / span, 'g'], [(p - a0 + 0.035) / span, 'b']);
  sideRuns.push([box ? 1 - 0.03 / span : 1 - 0.08 / span, 'g'], [1, 'b']);
  const RAIL = near ? RAILS : [0, 0.06, 0.93, 1];
  for (const side of [1, -1]) {
    let u0 = 0;
    for (const [u1, what] of sideRuns) {
      const steps = what === 'g' && near ? Math.max(1, Math.round((u1 - u0) * 4)) : 1;
      for (let k = 0; k < steps; k++) {
        const [a, b] = [lerp(u0, u1, k / steps), lerp(u0, u1, (k + 1) / steps)];
        for (let q = 0; q + 1 < RAIL.length; q++) {
          const pane = what === 'g' && q > 0 && q + 2 < RAIL.length;
          const p = (u: number, v: number): P3 => (pane ? inset(wall(u, v, side), 0.012) : wall(u, v, side));
          if (pane) {
            const [l, r] = [lerp(PANE[0], PANE[2], k / steps), lerp(PANE[0], PANE[2], (k + 1) / steps)];
            c.glass(p(a, RAIL[q]!), p(b, RAIL[q]!), p(b, RAIL[q + 1]!), p(a, RAIL[q + 1]!), 'veh_car_side', [l, lerp(PANE[1], PANE[3], RAIL[q]!), r, lerp(PANE[1], PANE[3], RAIL[q + 1]!)]);
          } else c.body(p(a, RAIL[q]!), p(b, RAIL[q]!), p(b, RAIL[q + 1]!), p(a, RAIL[q + 1]!));
        }
      }
      u0 = u1;
    }
  }
  // Windscreen and back window: curved sheets, bowed as much as the detailed ones (a van's box has no back window).
  const across = near ? [-1, -0.9, -0.45, 0, 0.45, 0.9, 1] : [-1, -0.88, 0.88, 1];
  const BOW = { front: -0.12, back: 0.06 };
  const bowOf = (u: 0 | 1): number => (u === 0 ? BOW.front : box ? 0 : BOW.back);
  const sheet = (u: 0 | 1, k: number, v: number): P3 => {
    const a = footAt(u, 1);
    const b = roofAt(u, 1);
    const p = wall(u, v, 1);
    return [p[0] * k, lerp(a[1], b[1], v) + (1 - k * k) * lerp(0.01, ROOF * 0.6, v), lerp(a[2], b[2], v) + (1 - k * k) * bowOf(u)];
  };
  for (const u of box ? ([0] as const) : ([0, 1] as const)) {
    for (let q = 0; q + 1 < RAIL.length; q++)
      for (let k = 0; k + 1 < across.length; k++) {
        const pane = q > 0 && q + 2 < RAIL.length && k > 0 && k + 2 < across.length;
        const p = (kk: number, v: number): P3 => sheet(u, across[kk]!, v);
        if (pane) {
          const l = lerp(PANE[0], PANE[2], (across[k]! + 1) / 2);
          const r = lerp(PANE[0], PANE[2], (across[k + 1]! + 1) / 2);
          c.glass(p(k, RAIL[q]!), p(k + 1, RAIL[q]!), p(k + 1, RAIL[q + 1]!), p(k, RAIL[q + 1]!), 'veh_car_side', [l, lerp(PANE[1], PANE[3], RAIL[q]!), r, lerp(PANE[1], PANE[3], RAIL[q + 1]!)]);
        } else c.body(p(k, RAIL[q]!), p(k + 1, RAIL[q]!), p(k + 1, RAIL[q + 1]!), p(k, RAIL[q + 1]!));
      }
  }
  // Roof: flat at the edges, rising to the detailed roof line in the middle.
  const roofUs = near ? [0, 0.15, 0.4, 0.7, 0.88, 1] : [0, 0.5, 1];
  const roofKs = near ? [-1, -0.9, -0.45, 0, 0.45, 0.9, 1] : [-1, 0, 1];
  const top = (u: number, k: number): P3 => {
    const e = roofAt(u, 1);
    const out = u === 0 ? (1 - k * k) * BOW.front : u === 1 ? (1 - k * k) * bowOf(1) : 0;
    return [e[0] * k, e[1] + (1 - Math.abs(k) ** 3.2) * ROOF, e[2] + out];
  };
  for (let i = 0; i + 1 < roofUs.length; i++) for (let k = 0; k + 1 < roofKs.length; k++) c.body(top(roofUs[i]!, roofKs[k]!), top(roofUs[i + 1]!, roofKs[k]!), top(roofUs[i + 1]!, roofKs[k + 1]!), top(roofUs[i]!, roofKs[k + 1]!));

  // --- underneath and the wheel wells
  const sill = spec.sill;
  s.quad([-hw * 0.85, sill - 0.04, Z(0.97)], [hw * 0.85, sill - 0.04, Z(0.97)], [hw * 0.85, sill - 0.04, Z(0.03)], [-hw * 0.85, sill - 0.04, Z(0.03)], 'trim_dark', 0x0a0a0b);
  for (const w of axT)
    for (const side of [1, -1]) {
      const x = halfAt(w);
      const n = near ? 8 : 3;
      const at = (i: number, xx: number, r: number): P3 => [side * xx, Math.max(sill - 0.02, wheelY + Math.sin((i / n) * Math.PI) * r), Z(w) - Math.cos((i / n) * Math.PI) * r];
      for (let i = 0; i < n; i++) {
        s.quad(at(i, x * 0.96, arch), at(i + 1, x * 0.96, arch), at(i + 1, x * 0.5, arch), at(i, x * 0.5, arch), 'trim_dark', 0x0b0b0c, [0, 0, 0.1, 0.1]);
        s.tri(at(i, x * 0.52, arch), at(i + 1, x * 0.52, arch), [side * x * 0.52, sill, Z(w)], [0, 0], [0.1, 0], [0.1, 0.1], 'trim_dark', 0x0b0b0c);
        // Lip, stood off the panel a little.
        if (near) s.quad(at(i, x * 0.955, arch * 0.97), at(i + 1, x * 0.955, arch * 0.97), at(i + 1, x * 1.01, arch * 1.04), at(i, x * 1.01, arch * 1.04), 'trim_dark', 0x1a1b1d, [0, 0, 0.1, 0.1]);
      }
      if (!near) disc(s, side * (x * 0.97), wheelY, Z(w), spec.wheel, 6);
    }

  // --- bumpers, lamps, plates (where the detailed model has them)
  const noseY = beltAt(0.12 / L);
  const tailY = spec.tail ?? beltAt(1 - 0.12 / L);
  const nw = halfAt(0.06 / L);
  const tw = halfAt(1 - 0.06 / L);
  for (const end of [-1, 1] as const) {
    const w = (end < 0 ? nw : tw) + 0.05;
    const z = Z(end < 0 ? 0 : 1);
    const ks = near ? [-1, -0.8, -0.55, -0.25, 0, 0.25, 0.55, 0.8, 1] : [-1, 0, 1];
    // The detailed bumper wraps back round the corners.
    const p = (k: number, y: number, o: number): P3 => [w * k, y, z + end * (0.06 - 0.2 * Math.abs(k) ** 3.4 + o)];
    const y0 = sill + 0.115;
    const y1 = sill + 0.285;
    for (let k = 0; k + 1 < ks.length; k++) {
      const [a, b] = [ks[k]!, ks[k + 1]!];
      c.quad(p(a, y0, 0.06), p(b, y0, 0.06), p(b, y1, 0.06), p(a, y1, 0.06), 'prop_white', S.bumper);
      if (near) {
        c.quad(p(a, y1, 0.06), p(b, y1, 0.06), p(b, y1, -0.03), p(a, y1, -0.03), 'prop_white', S.bumper);
        c.quad(p(a, y0 - 0.1, 0.02), p(b, y0 - 0.1, 0.02), p(b, y0, 0.02), p(a, y0, 0.02), 'prop_white', 0x101113);
      }
    }
    const plate = `veh_${build === 'patrol' ? 'patrol' : S.kind}_${end < 0 ? 'front' : 'back'}`;
    const py = end < 0 ? sill + 0.2 : tailY - 0.2;
    c.badge(end, end < 0 ? z - 0.155 : z + 0.03, -0.26, 0.26, py - 0.056, py + 0.056, plate, PLATE);
    if (end < 0) {
      // Grille: a dark opening with its bars.
      const gw = nw * (S.lamp === 'round' ? 0.45 : 0.55);
      const [g0, g1] = [sill + 0.32, noseY - 0.04];
      c.badge(-1, z - 0.035, -gw, gw, g0, g1, 'veh_cab_front', GRILLE, S.lamp === 'round' ? 0xffffff : 0x9a9a9a);
      if (near) for (const y of [g0 - 0.02, g1]) c.box(0, y, z - 0.03, gw * 2 + 0.04, 0.02, 0.04, S.chrome);
    }
    for (const side of [1, -1]) {
      if (end < 0) {
        const hx = side * nw * 0.78;
        const hy = noseY - 0.14;
        if (S.lamp === 'round') {
          if (near) c.lens(hx, hy, z - 0.02, 0.115, -1, 10, LAMP, S.chrome);
          else c.badge(-1, z - 0.03, hx - 0.11, hx + 0.11, hy - 0.11, hy + 0.11, 'glow_white', [0, 0, 1, 1], LAMP);
        } else {
          // A wide oval lamp, wrapped round the corner.
          const a: P3 = [side * nw * 0.55, hy - 0.08, z - 0.01];
          const b: P3 = [side * Math.min(nw * 0.95, halfAt(0) + 0.02), hy - 0.08, z - 0.01];
          const up = (q: P3): P3 => [q[0], q[1] + 0.16, q[2]];
          c.quad(a, b, up(b), up(a), 'glow_white', LAMP);
          if (near) {
            const j: P3 = [side * (halfAt(0.04 / L) + 0.006), hy - 0.08, Z(0.04 / L)];
            c.quad(b, j, up(j), up(b), 'glow_white', LAMP);
          }
        }
        c.badge(-1, z - 0.025, side * nw * 0.86 - 0.05, side * nw * 0.86 + 0.05, sill + 0.28, sill + 0.33, 'glow_white', [0, 0, 1, 1], AMBER);
      } else {
        const lx = side * tw * 0.86;
        const y = tailY - 0.3;
        c.badge(1, z + 0.005, lx - 0.075, lx + 0.075, y, y + 0.27, 'glow_white', [0, 0, 1, 1], RED);
        c.badge(1, z + 0.008, lx - 0.065, lx + 0.065, y + 0.08, y + 0.14, 'glow_white', [0, 0, 1, 1], AMBER);
        if (near) c.badge(1, z + 0.008, lx - 0.065, lx + 0.065, y, y + 0.05, 'glow_white', [0, 0, 1, 1], LAMP);
      }
    }
  }

  const sideY = (t: number, q: number): number => lerp(bottomAt(t), beltAt(t), q / 0.62);
  if (near) {
    // Door shuts, handles, mirrors, rubbing strip, wipers, aerial, exhaust.
    const seam = 0x050505;
    for (const side of [1, -1] as const) {
      for (const d of spec.doors) {
        const t = d / L;
        const w = halfAt(t);
        const b = Math.max(sill + 0.06, bottomAt(t));
        const pts: P3[] = [[side * (w * 0.95 + 0.006), b, Z(t)], [side * (w * 0.99 + 0.006), lerp(b, beltAt(t), 0.55), Z(t)], [side * (w * 0.985 + 0.006), beltAt(t), Z(t)]];
        for (let i = 0; i + 1 < pts.length; i++) c.line(pts[i]!, pts[i + 1]!, 0.006, seam);
        if (d !== spec.doors[0]) c.box(side * (halfAt((d - 0.18) / L) + 0.02), sideY((d - 0.18) / L, 0.5) - 0.015, Z((d - 0.18) / L), 0.03, 0.03, 0.2, S.lamp === 'round' ? 0xdddddd : 0x1b1b1d);
      }
      const m = (a0 + 0.32) / L;
      c.box(side * (halfAt(m) + 0.16), beltAt(m) + 0.03, Z(m), 0.2, 0.15, 0.1, S.paint === 0xffffff ? 0x2b2d30 : S.paint);
      c.box(side * (halfAt(m) + 0.06), beltAt(m) + 0.06, Z(m), 0.14, 0.03, 0.04, BLACK);
      const [t0, t1] = [(spec.axles[0] + arch + 0.04) / L, (spec.axles[1] - arch - 0.02) / L];
      const ry = sideY(0.5, 0.2);
      c.box(side * (halfAt(0.5) * 0.99 + 0.008), ry - 0.02, (Z(t0) + Z(t1)) / 2, 0.02, 0.04, Z(t1) - Z(t0), 0x16171a);
    }
    for (const k of [-0.5, 0.15]) {
      const p = sheet(0, k, 0.05);
      const q = sheet(0, k + 0.42, 0.1);
      s.quad([p[0], p[1] + 0.005, p[2] - 0.015], [q[0], q[1] + 0.005, q[2] - 0.015], [q[0], q[1] + 0.03, q[2] - 0.015], [p[0], p[1] + 0.03, p[2] - 0.015], 'prop_white', BLACK);
    }
    c.box(-0.48, sill - 0.02, Z(1) - 0.04, 0.06, 0.06, 0.16, 0x999999);
    if (build !== 'cab' && !box) {
      const t = (c1 - 0.2) / L;
      c.box(0, roofY(t), Z(t) + 0.15, 0.01, 0.3, 0.01, BLACK);
    }
  }

  // --- what makes each one itself
  if (build === 'cab') {
    const t = (a1 + 0.14) / L;
    const ry = roofY(t);
    c.box(0, ry - 0.02, Z(t), 0.62, 0.04, 0.2, 0x111111);
    c.box(0, ry + 0.01, Z(t), 0.58, 0.15, 0.16, 0xffb03a, 'glow_white');
  }
  if (kindOf(build) === 'van') {
    // Two rear doors with small windows; a sliding door rail and a roof rack.
    const zt = Z(1) + 0.004;
    for (const x of [-0.42, 0.42]) c.glass([x + 0.3, 1.42, zt], [x - 0.3, 1.42, zt], [x - 0.3, 1.8, zt], [x + 0.3, 1.8, zt]);
    if (near) {
      c.box(0, 0.42, zt, 0.012, 1.42, 0.01, 0x060606);
      for (const x of [-0.42, 0.42]) for (const y of [1.4, 1.8]) c.box(x, y, zt, 0.64, 0.025, 0.02, 0x0b0b0c);
      c.box(0, 0.3, zt + 0.06, tw * 1.6, 0.06, 0.14, 0x141516);
      const u = (spec.box! + 3.3) / 2 + 0.6;
      for (const side of [-1, 1]) c.box(side * (halfAt(3.3 / L) * 0.99 + 0.01), sideY(3.3 / L, 0.5) + 0.02, u - L / 2, 0.02, 0.03, 2.6, 0x0d0d0e);
      for (let r = 2.3; r < 4.9; r += 0.65) c.box(0, 2.06, r - L / 2, 1.5, 0.04, 0.05, 0x55585c);
      for (const x of [-0.72, 0.72]) c.box(x, 2.06, 3.6 - L / 2, 0.05, 0.06, 2.7, 0x55585c);
    }
  }
  if (build === 'patrol') {
    // The detailed model's chequers and name, laid flat on the sides between the arches.
    const [z0, z1] = [Z(axT[0]!) + arch + 0.02, Z(axT[1]!) - arch - 0.02];
    const x = halfAt(0.5) * 0.99 + 0.008;
    for (const side of [1, -1] as const) {
      c.sticker(side, x, sideY(0.5, 0.43), sideY(0.5, 0.6), z0, z1, 'veh_patrol_side', CHEQUERS);
      if (near) c.sticker(side, x + 0.002, sideY(0.5, 0.16), sideY(0.5, 0.36), Z((spec.axles[0] + 0.5) / L), Z((spec.axles[1] - 0.45) / L), 'veh_patrol_side', PATROL);
    }
    // The bar the lights sit on, blue one side and red the other.
    const t = (a1 + 0.55) / L;
    const y = roofY(t) - 0.02;
    c.box(0, y, Z(t), 1.24, 0.05, 0.3, 0x18191b);
    c.box(-0.34, y + 0.05, Z(t), 0.52, 0.1, 0.26, 0x1c5cff, 'glow_white');
    c.box(0.34, y + 0.05, Z(t), 0.52, 0.1, 0.26, 0xff2030, 'glow_white');
  }
  return smoothNormals(s.geometry(), 38);
}

/** Flat wheel for a vehicle too far off to see it turn. */
function disc(s: TileSoup, x: number, y: number, z: number, r: number, n: number): void {
  const at = (i: number, k: number): P3 => [x, y + Math.sin((i / n) * TAU) * r * k, z + Math.cos((i / n) * TAU) * r * k];
  for (let i = 0; i < n; i++) s.tri([x, y, z], at(i, 1), at(i + 1, 1), [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'prop_white', 0x1c1d1f);
  const X = x + Math.sign(x) * 0.006;
  s.quad([X, y - r * 0.42, z], [X, y, z - r * 0.42], [X, y + r * 0.42, z], [X, y, z + r * 0.42], 'prop_white', 0x9b9ea2, FLAT);
}

/** The double-decker. Nobody's livery: red, cream band, CIRCUS one way and SOHO the other. */
function bus(detail: Detail): THREE.BufferGeometry {
  const { length: L, width, height, wheel } = TRAFFIC_MODEL.kinds.bus;
  const near = detail === 'near';
  const H = height + TRAFFIC_MODEL.clearance;
  const hw = width / 2;
  const red = 0xb0201c;
  const c = new Coach(H / 2, red);
  const s = c.s;
  const hl = L / 2;
  // Plan outline, clockwise from above starting at the front left; each point says whether the stretch after it may be glazed.
  const outline: { x: number; z: number; pane: boolean }[] = [];
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, i / n);
      outline.push({ x: cx + Math.sin(a) * r, z: cz - Math.cos(a) * r, pane: i > 0 && i + 1 < n && near });
    }
  };
  const rf = 0.42;
  const rb = 0.3;
  const arcs = near ? 5 : 1;
  const wins = near ? 7 : 1;
  arc(-hw + rf, -hl + rf, rf, -Math.PI / 2, 0, arcs);
  outline.push({ x: -hw + rf, z: -hl, pane: true }, { x: -0.03, z: -hl - 0.04, pane: false }, { x: 0.03, z: -hl - 0.04, pane: true });
  arc(hw - rf, -hl + rf, rf, 0, Math.PI / 2, arcs);
  const run = (x: number, z0: number, z1: number): void => {
    for (let i = 0; i < wins; i++) {
      const g = 0.07;
      const a = lerp(z0, z1, i / wins);
      const b = lerp(z0, z1, (i + 1) / wins);
      const d = Math.sign(z1 - z0) * g;
      outline.push({ x, z: a, pane: false }, { x, z: a + d, pane: true }, { x, z: b - d, pane: false });
    }
  };
  run(hw, -hl + rf, hl - rb);
  arc(hw - rb, hl - rb, rb, Math.PI / 2, Math.PI, near ? 3 : 1);
  outline.push({ x: hw - rb - 0.1, z: hl, pane: true }, { x: -hw + rb + 0.1, z: hl, pane: false });
  arc(-hw + rb, hl - rb, rb, Math.PI, Math.PI * 1.5, near ? 3 : 1);
  run(-hw, hl - rb, -hl + rf);
  const n = outline.length;
  /** Levels: height, how far in from the outline, and what the band above it is. */
  const levels: [number, number, 'red' | 'cream' | 'low' | 'high' | 'skirt'][] = [[0.3, 0.06, 'skirt'], [0.5, 0, 'red'], [1.28, 0, 'low'], [2.12, 0, 'red'], [2.4, 0.005, 'cream'], [2.52, 0, 'red'], [2.86, 0.01, 'high'], [3.62, 0.04, 'red'], [4.02, 0.09, 'red'], [4.22, 0.2, 'red'], [4.34, 0.45, 'red']];
  if (!near) levels.splice(8, 2);
  const at = (i: number, lv: number): P3 => {
    const o = outline[i % n]!;
    const d = levels[lv]![1];
    const k = (hw - d) / hw;
    const q = (hl - d) / hl;
    return [o.x * k, levels[lv]![0], o.z * q];
  };
  for (let lv = 0; lv + 1 < levels.length; lv++)
    for (let i = 0; i < n; i++) {
      const band = levels[lv]![2];
      const o = outline[i]!;
      const o2 = outline[(i + 1) % n]!;
      const backEnd = o.z > hl - 0.01 && o2.z > hl - 0.01;
      const pane = o.pane && ((band === 'low' && !backEnd) || band === 'high');
      const q: [P3, P3, P3, P3] = [at(i, lv), at(i + 1, lv), at(i + 1, lv + 1), at(i, lv + 1)];
      if (pane) c.glass(...q, 'veh_bus_side', BUS_PANE);
      else if (band === 'skirt') c.quad(...q, 'trim_dark', 0x2a2a2c, [0, 0, 0.2, 0.1]);
      else c.body(...q, band === 'cream' ? 0xe8e0cc : red);
    }
  const lid = levels.length - 1;
  for (let i = 0; i < n; i++) {
    const a = at(i, lid);
    const b = at(i + 1, lid);
    s.flag = PAINT;
    s.tri([0, H + 0.02, 0], b, a, [0.43, 0.96], [0.42, 0.95], [0.44, 0.95], 'prop_white', red);
    s.flag = 0;
  }
  s.quad([-hw * 0.95, 0.31, hl - 0.2], [hw * 0.95, 0.31, hl - 0.2], [hw * 0.95, 0.31, -hl + 0.2], [-hw * 0.95, 0.31, -hl + 0.2], 'trim_dark', 0x222222);
  // Destination blinds, plates, engine cover.
  c.badge(-1, -hl - 0.055, -0.78, 0.78, 2.46, 2.8, 'veh_bus_front', BLIND_FRONT);
  c.badge(1, hl + 0.012, -0.55, 0.55, 2.5, 2.78, 'veh_bus_back', BLIND_BACK);
  c.badge(1, hl + 0.012, -0.85, 0.85, 0.8, 1.9, 'veh_bus_back', LOUVRES);
  c.badge(-1, -hl - 0.1, -0.3, 0.3, 0.46, 0.6, 'veh_bus_front', PLATE);
  c.badge(1, hl + 0.09, -0.3, 0.3, 0.5, 0.64, 'veh_bus_back', PLATE);
  // Advert between the decks, both sides.
  for (const side of [1, -1] as const) c.sticker(side, hw + 0.006, 2.53, 2.83, -2.9, 2.6, 'veh_bus_side', ADVERT);
  // Arches: a dark well on the skirt, with a lip.
  for (const w of wheel.at)
    for (const side of [1, -1]) {
      const m = near ? 10 : 5;
      const R = wheel.radius * 1.16;
      const z = (w - 0.5) * L;
      const p = (i: number, r: number, x: number): P3 => [side * x, Math.max(0.3, wheel.radius + Math.sin((i / m) * Math.PI) * r), z - Math.cos((i / m) * Math.PI) * r];
      for (let i = 0; i < m; i++) {
        s.tri([side * (hw + 0.008), 0.3, z], p(i, R, hw + 0.008), p(i + 1, R, hw + 0.008), [0, 0], [0.1, 0], [0.1, 0.1], 'trim_dark', 0x121213);
        if (near) s.quad(p(i, R, hw + 0.008), p(i + 1, R, hw + 0.008), p(i + 1, R * 1.06, hw + 0.03), p(i, R * 1.06, hw + 0.03), 'trim_dark', 0x2a2a2c, [0, 0, 0.1, 0.1]);
      }
      if (!near) disc(s, side * (hw + 0.012), wheel.radius, z, wheel.radius, 6);
    }
  for (const side of [1, -1]) {
    if (near) c.lens(side * 0.86, 0.86, -hl - 0.0, 0.12, -1, 10, LAMP, 0xb9bcc0);
    else c.badge(-1, -hl - 0.045, side * 0.86 - 0.12, side * 0.86 + 0.12, 0.74, 0.98, 'glow_white', [0, 0, 1, 1], LAMP);
    if (near) c.lens(side * 1.06, 0.62, -hl + 0.06, 0.06, -1, 8, AMBER, 0x8d9094);
    c.badge(1, hl + 0.02, side * 1.0 - 0.1, side * 1.0 + 0.1, 0.74, 1.0, 'glow_white', [0, 0, 1, 1], RED);
    c.badge(1, hl + 0.02, side * 1.0 - 0.1, side * 1.0 + 0.1, 1.02, 1.16, 'glow_white', [0, 0, 1, 1], AMBER);
  }
  if (!near)
    for (const side of [1, -1] as const)
      for (let i = 1; i < 7; i++) {
        const z = lerp(-hl + rf, hl - rb, i / 7);
        for (const [y0, y1] of [[1.28, 2.12], [2.86, 3.62]] as const) c.sticker(side, hw + 0.004, y0, y1, z - 0.07, z + 0.07, 'prop_white', FLAT, red);
      }
  // Doors on the kerb side.
  const dz = -hl + 0.62;
  c.sticker(-1, hw + 0.01, 0.42, 2.14, dz, dz + 1.14, 'trim_dark', [0, 0, 0.2, 0.2], 0x2a2a2c);
  for (const k of [0, 1]) {
    const a = dz + 0.06 + k * 0.53;
    c.s.flag = GLASS;
    c.sticker(-1, hw + 0.014, 0.6, 2.06, a, a + 0.48, 'veh_bus_side', BUS_PANE);
    c.s.flag = 0;
  }
  if (near) {
    for (const end of [-1, 1] as const) {
      c.box(0, 0.36, end * (hl + 0.03), hw * 1.9, 0.24, 0.12, 0x1d1f22);
      c.box(0, 0.6, end * (hl + 0.03), hw * 1.86, 0.03, 0.1, 0x8d9094);
    }
    // Mirrors on arms, wipers, rain gutters, pods, vents, grab rail, fleet stripe.
    for (const side of [1, -1]) {
      c.box(side * (hw + 0.14), 2.0, -hl + 0.06, 0.3, 0.03, 0.03, BLACK);
      c.box(side * (hw + 0.26), 1.56, -hl + 0.06, 0.2, 0.44, 0.1, BLACK);
      c.box(side * (hw + 0.004), 2.13, 0, 0.03, 0.035, L - 0.9, 0x7a1614);
      c.box(side * (hw - 0.03), 3.64, 0, 0.03, 0.035, L - 0.9, 0x7a1614);
      c.box(side * (hw + 0.004), 1.23, 0, 0.03, 0.04, L - 0.9, 0x7a1614);
      for (const z of [-1.3, -0.1, 1.1, 3.7]) c.box(side * (hw + 0.004), 0.56, z, 0.02, 0.34, 0.9, 0x951a17);
    }
    for (const x of [-0.6, 0.55]) {
      s.quad([x, 1.3, -hl - 0.06], [x + 0.03, 1.3, -hl - 0.06], [x + 0.3, 1.86, -hl - 0.06], [x + 0.27, 1.86, -hl - 0.06], 'prop_white', BLACK);
    }
    c.box(0, H, 1.6, 1.2, 0.12, 1.9, 0x8d1a18);
    c.box(0, H, -2.6, 0.7, 0.08, 0.6, 0x8d1a18);
    // The stairs behind the driver: a panel, not a window.
    c.sticker(1, hw + 0.006, 1.3, 2.1, -hl + 1.75, -hl + 2.9, 'prop_white', [0.4, 0.94, 0.46, 0.98], 0x951a17);
    for (const side of [1, -1]) for (let i = 0; i < 3; i++) c.box(side * 0.35, 0.96 + i * 0.12, -hl - 0.045, 0.5, 0.04, 0.02, 0x7a1614);
  }
  return smoothNormals(s.geometry(), 32);
}

export function vehicleGeometry(build: Build, detail: Detail): THREE.BufferGeometry {
  return build === 'bus' ? bus(detail) : shell(build, detail);
}

export type Rim = 'alloy' | 'steel';

/** A wheel of radius 1 and width 0.62 about x, its face towards +x. */
export function roadWheel(rim: Rim): THREE.BufferGeometry {
  const s = new TileSoup();
  s.frame(0, 0, 0);
  const n = 16;
  const w = 0.31;
  const ring = (x: number, r: number, off = 0): P3[] => Array.from({ length: n }, (_, i): P3 => [x, Math.sin(((i + off) / n) * TAU) * r, Math.cos(((i + off) / n) * TAU) * r]);
  const tyre = [ring(-w, 0.7), ring(-w, 0.9), ring(-w * 0.7, 1), ring(w * 0.7, 1), ring(w, 0.9), ring(w, 0.68)];
  s.skin(tyre, 'prop_white', 0x1c1d1f, (k, i): P2 => [(i / n) * 4, k / 5]);
  s.skin([ring(w, 0.68), ring(w * 0.75, 0.64), ring(w * (rim === 'alloy' ? 0.2 : 0.72), 0.6)], 'prop_white', rim === 'alloy' ? 0xb9bcc0 : 0x8d9094, (k, i): P2 => [i / n, k / 2]);
  // Dark dish with spokes over it, or a pressed steel face with holes.
  const deep = rim === 'alloy' ? 0.2 : 0.72;
  const face = ring(w * deep, 0.6);
  for (let i = 0; i < n; i++) s.tri([w * (deep - 0.1), 0, 0], face[i]!, face[(i + 1) % n]!, [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'prop_white', rim === 'alloy' ? 0x232427 : 0x6f7276);
  const spokes = rim === 'alloy' ? 5 : 8;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    const p = (r: number, side: number, x: number): P3 => [x, Math.sin(a) * r + Math.cos(a) * side, Math.cos(a) * r - Math.sin(a) * side];
    if (rim === 'alloy') {
      s.quad(p(0.1, -0.1, w * 0.7), p(0.1, 0.1, w * 0.7), p(0.64, 0.07, w * 0.75), p(0.64, -0.07, w * 0.75), 'prop_white', 0xc9ccd0);
      s.quad(p(0.1, 0.1, w * 0.7), p(0.1, 0.1, w * 0.2), p(0.64, 0.07, w * 0.2), p(0.64, 0.07, w * 0.75), 'prop_white', 0x8d9094);
      s.quad(p(0.1, -0.1, w * 0.2), p(0.1, -0.1, w * 0.7), p(0.64, -0.07, w * 0.75), p(0.64, -0.07, w * 0.2), 'prop_white', 0x8d9094);
    } else s.quad(p(0.4, -0.06, w * 0.74), p(0.4, 0.06, w * 0.74), p(0.53, 0.06, w * 0.74), p(0.53, -0.06, w * 0.74), 'prop_white', 0x1a1b1d);
  }
  const hub = ring(w * 0.72, 0.2);
  for (let i = 0; i < n; i++) s.tri([w * (rim === 'alloy' ? 0.8 : 0.95), 0, 0], hub[i]!, hub[(i + 1) % n]!, [0.5, 0.5], [0.4, 0.5], [0.5, 0.4], 'prop_white', rim === 'alloy' ? 0xd2d5d8 : 0xa5a8ac);
  if (rim === 'steel') s.skin([ring(w * 0.72, 0.2), ring(w * 0.6, 0.22)], 'prop_white', 0x8d9094, (k, i): P2 => [i / n, k]);
  return smoothNormals(s.geometry(), 40);
}

import * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import type { Kit, V3 } from './kit';
import { STALLS, ware } from './wares';

/**
 * GFX-MAP, step 166: the mouth of an arcade: a way through a block (`src/sim/arcades.ts`), so a round-headed opening with
 * no door, the iron gates folded back, and an avenue of small lit shops under a glass vault, to daylight at the far end.
 * There are only a few metres to build it in, so it is drawn as a stage set is: smaller towards the back.
 */
export interface Mouth {
  /** The opening, from side to side. */
  a: number;
  b: number;
  /** To the crown of the vault. */
  height: number;
  /** How far back there is room for it. */
  depth: number;
  paint: number;
  accent: number;
  /** The board that says where it comes out. */
  to?: string;
}

const CREAM = 0xe9dcc0;
const GILT = 0xd8b25a;
const GOODS = [0xc8503a, 0x3f7a6a, 0xd9a441, 0x5a6fae, 0x9a5a86, 0xf0e6cc, 0x6e8c4a, 0xb8763a] as const;
const dim = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();

export function arcade(k: Kit, q: Mouth, r: Rng): void {
  const { bays, taper, spring, rise, arc, tiles, front, goods } = GFX.arcade;
  const mid = (q.a + q.b) / 2;
  const half = (q.b - q.a) / 2;
  /** Across (-1..1), up (0..1, the crown) and in (0..1) to where that is. */
  const P = (u: number, v: number, t: number): V3 => {
    const s = 1 - taper * t;
    const foot = 0.02 + rise * t;
    return [mid + u * half * s, foot + v * (q.height - 0.02) * s, -t * q.depth - 0.02 * (1 - t)];
  };
  const shade = (t: number): number => 1 - 0.28 * Math.sin(Math.PI * Math.min(1, t * 1.15));
  /** On the wall at side `s`, seen from the avenue, `off` m out from it. */
  const side = (s: number, v0: number, v1: number, t0: number, t1: number, c: number, off = 0): void => {
    const at = (v: number, t: number): V3 => {
      const [x, y, z] = P(s, v, t);
      return [x - s * off * (1 - taper * t), y, z];
    };
    const pts = [at(v0, t0), at(v0, t1), at(v1, t1), at(v1, t0)];
    k.poly('shop', s < 0 ? pts : pts.reverse(), dim(c, shade((t0 + t1) / 2)));
  };
  /** A ledge out from the wall, `from` to `off` m: its top (or, `under`, its bottom), at `v`, and the end that faces the street. */
  const ledge = (s: number, v: number, t0: number, t1: number, c: number, from: number, off: number, under = false): void => {
    const at = (o: number, t: number): V3 => {
      const [x, y, z] = P(s, v, t);
      return [x - s * o * (1 - taper * t), y, z];
    };
    const pts = [at(from, t0), at(off, t0), at(off, t1), at(from, t1)];
    k.poly('shop', s < 0 !== under ? pts : pts.reverse(), dim(c, shade((t0 + t1) / 2)));
  };
  /** Across the wall's thickness, facing the street (or, `away`, the far end). */
  const cheek = (s: number, v0: number, v1: number, t: number, c: number, off: number, away = false): void => {
    const sc = 1 - taper * t;
    const [a, b] = [P(s, v0, t), P(s, v1, t)];
    const pts: V3[] = [a, [a[0] - s * off * sc, a[1], a[2]], [b[0] - s * off * sc, b[1], b[2]], b];
    k.poly('shop', s < 0 !== away ? pts : pts.reverse(), dim(c, shade(t)));
  };
  const vault = (n: number): [number, number] => [Math.cos((n / arc) * Math.PI), spring + (1 - spring) * Math.sin((n / arc) * Math.PI)];

  // Black and cream marble, laid square.
  for (let i = 0; i < tiles.across; i++)
    for (let j = 0; j < tiles.along; j++) {
      const [u0, u1] = [(i / tiles.across) * 2 - 1, ((i + 1) / tiles.across) * 2 - 1];
      const [t0, t1] = [j / tiles.along, (j + 1) / tiles.along];
      k.poly('shop', [P(u0, 0, t0), P(u1, 0, t0), P(u1, 0, t1), P(u0, 0, t1)], dim((i + j) % 2 ? 0x3b3a3c : 0xd6cdb8, shade((t0 + t1) / 2)));
    }
  for (let i = 0; i < bays; i++) {
    const [t0, t1] = [i / bays, (i + 1) / bays];
    const w0 = t0 + 0.2 / bays;
    for (const s of [-1, 1]) {
      // A pier, then a shop: its base, its window with what it sells on two shelves, its board, and plaster to the spring of the vault.
      const D = front;
      const paint = [0x24463a, 0x5a1c24, 0x1f3350, q.paint][r.int(4)]!;
      side(s, 0, spring, t0, w0, CREAM, D);
      side(s, 0, 0.17, w0, t1, paint, D);
      side(s, 0.045, 0.14, w0 + 0.025, t1 - 0.025, dim(paint, 1.5), D + 0.004);
      side(s, 0.17, 0.56, w0, t1, [0xffdf9e, 0xffe9c4, 0xf7cf8c][r.int(3)]!);
      side(s, 0.56, spring, w0, t1, dim(CREAM, 0.9), D);
      side(s, 0.565, 0.655, w0, t1, paint, D + 0.03);
      for (const v of [0.57, 0.643]) side(s, v, v + 0.008, w0, t1, GILT, D + 0.034);
      // (Its name, too small to read from a saddle: gilt letters.)
      const long = (t1 - w0) * (0.45 + r.next() * 0.3);
      const letters = 5 + r.int(5);
      for (let n = 0; n < letters; n++) {
        const at = (w0 + t1 - long) / 2 + (long * n) / letters;
        side(s, 0.592, 0.628, at, at + (long / letters) * (0.45 + r.next() * 0.25), GILT, D + 0.034);
      }
      cheek(s, 0, spring, t0, CREAM, D);
      cheek(s, 0.565, 0.655, w0, dim(paint, 0.7), D + 0.03);
      cheek(s, 0.17, 0.56, t1, dim(paint, 1.2), D);
      ledge(s, 0.56, w0, t1, 0xffe9c4, 0, D + 0.03, true);
      const stall = STALLS[r.int(STALLS.length)]!;
      for (const [v, deep] of [[0.17, D], [0.375, D * 0.85]] as const) {
        ledge(s, v, w0, t1, v > 0.2 ? 0xd9c7a0 : 0x8a6f50, 0, deep);
        side(s, v - 0.012, v, w0, t1, v > 0.2 ? 0xb89c6a : paint, deep);
        // (Fewer at the far end, where they are small.)
        const many = i < bays - 2 ? goods : 1;
        const room = ((t1 - w0) * q.depth) / many / 0.27;
        for (let n = 0; n < many; n++) {
          const t = w0 + ((t1 - w0) * (n + 0.5)) / many;
          const [x, y, z] = P(s, v, t);
          const sc = 1 - taper * t;
          ware(k, 'shop', stall[(n + (v > 0.2 ? 1 : 0)) % stall.length]!, x - s * D * 0.48 * sc, y + 0.004, z, Math.min(sc * 0.95, room), dim(GOODS[r.int(GOODS.length)]!, shade(t)), r, (-s * Math.PI) / 2);
        }
      }
      // The bars of the window, down its front.
      for (const f of [0, 0.5, 1]) {
        const at = w0 + (t1 - w0) * f;
        side(s, 0.17, 0.56, Math.min(t1 - 0.012, at), Math.min(t1, at + 0.012), dim(paint, 1.35), D);
      }
    }
    for (let n = 0; n < arc; n++) {
      const [[u0, v0], [u1, v1]] = [vault(n), vault(n + 1)];
      // The rib over the piers, and glass to the next.
      for (const [f, g, c] of [[t0, w0, CREAM], [w0, t1, n % 2 ? 0xdfeaf0 : 0xcfdde6]] as const) k.poly('shop', [P(u0, v0, f), P(u1, v1, f), P(u1, v1, g), P(u0, v0, g)], dim(c, shade((f + g) / 2)));
    }
    if (i) {
      const [x, y, z] = P(0, 0.8, t0);
      const s = 1 - taper * t0;
      k.rod('shop', [x, y, z], [x, P(0, 1, t0)[1], z], 0.01, 0x2a2420, 4);
      k.ball('lamp', x, y, z, 0.11 * s, 0xffe2a8, 1, 14);
    }
  }
  // The far end: an arch onto the light of the next street.
  const end = (u: number, v: number, c: number, z = 0): void => {
    const pts: V3[] = [P(-u, 0, 1), P(u, 0, 1)];
    for (let n = 0; n <= arc; n++) pts.push(P(Math.cos((n / arc) * Math.PI) * u, v * (spring + (1 - spring) * Math.sin((n / arc) * Math.PI)), 1));
    k.poly('shop', pts.map(([x, y, zz]) => [x, y, zz + z] as const), c);
  };
  end(1, 1, dim(CREAM, 0.72));
  // (What is seen of it: the houses across the way, a shop under them, the pavement; pale, as things are at the end of a tunnel.)
  const [stone, trim] = ([[0xc9a486, 0xf3e8d2], [0xe6dac0, 0xfaf3e2], [0xb98f78, 0xefe2cc]] as const)[r.int(3)]!;
  end(0.72, 0.86, stone, 0.012);
  const pane = (u0: number, u1: number, v0: number, v1: number, c: number, z: number): void => {
    const zz = -q.depth + z;
    const at = (u: number, v: number): V3 => {
      const [x, y] = P(u, v, 1);
      return [x, y, zz];
    };
    k.poly('shop', [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], c);
  };
  pane(-0.72, 0.72, 0, 0.055, 0xb9b2a6, 0.014);
  pane(-0.72, 0.72, 0.055, 0.075, 0x8f8a82, 0.014);
  pane(-0.72, 0.72, 0.43, 0.455, trim, 0.016);
  for (const [u, c] of [[-0.36, 0x4f6f66], [0.36, 0x8a4a42]] as const) {
    pane(u - 0.33, u + 0.33, 0.075, 0.43, c, 0.014);
    pane(u - 0.29, u + 0.05, 0.13, 0.33, 0xffe6b4, 0.016);
    pane(u + 0.1, u + 0.27, 0.075, 0.33, dim(c, 0.6), 0.016);
    pane(u - 0.24, u + 0.2, 0.365, 0.4, 0xf0dca8, 0.016);
  }
  for (const u of [-0.45, -0.15, 0.15, 0.45]) {
    pane(u - 0.075, u + 0.075, 0.5, 0.7, trim, 0.014);
    pane(u - 0.055, u + 0.055, 0.515, 0.685, 0x7f909c, 0.016);
    pane(u - 0.055, u + 0.055, 0.595, 0.605, trim, 0.018);
  }
  // At the street: the wall round the arch, a moulding on it, a keystone.
  const z = 0.06;
  for (let n = 0; n < arc; n++) {
    const [[u0, v0], [u1, v1]] = [vault(n), vault(n + 1)];
    const [p0, p1] = [P(u0, v0, 0), P(u1, v1, 0)];
    k.poly('paint', [[p1[0], p1[1], z], [p0[0], p0[1], z], [p0[0], q.height, z], [p1[0], q.height, z]], q.paint);
    k.poly('paint', [[p0[0], p0[1], z], [p1[0], p1[1], z], [p1[0], p1[1], -0.02], [p0[0], p0[1], -0.02]], dim(q.paint, 1.2));
    k.rod('brass', [p0[0], p0[1], z + 0.02], [p1[0], p1[1], z + 0.02], 0.022, 0xb8924a, 6);
  }
  for (const s of [-1, 1]) {
    const x = mid + s * half;
    k.box('paint', x - s * 0.03, 0, 0.02, 0.06, spring * q.height, 0.12, dim(q.paint, 1.25));
    // The gates, folded back.
    const deep = Math.min(0.8, q.depth * 0.3);
    for (let i = 0; i <= 5; i++) k.rod('iron', [x - s * (front + 0.06), 0.06, -0.04 - (deep * i) / 5], [x - s * (front + 0.06), 2.05, -0.04 - (deep * i) / 5], 0.012, 0x17181a, 4);
    for (const y of [0.16, 1.0, 1.98]) k.rod('iron', [x - s * (front + 0.06), y, -0.04], [x - s * (front + 0.06), y, -0.04 - deep], 0.015, 0x17181a, 4);
  }
  if (q.to) {
    // Hung in the mouth, over anybody's head.
    const w = Math.min(2.3, half * 1.35);
    const h = w * 0.13;
    const y = 2.3;
    k.box('paint', mid, y - 0.03, -0.1, w + 0.06, h + 0.06, 0.05, q.paint);
    k.sheet(q.to, mid, y, -0.07, w, h);
    for (const s of [-1, 1]) k.rod('iron', [mid + s * w * 0.4, y + h, -0.1], [mid + s * w * 0.4, q.height * (spring + (1 - spring) * Math.sqrt(Math.max(0, 1 - ((w * 0.4) / half) ** 2))), -0.1], 0.008, 0x17181a, 4);
  }
  // Two of its customers, at the windows, clear of the way.
  for (const s of [-1, 1]) {
    const t = 0.24 + r.next() * 0.16;
    if (half * (1 - taper * t) < 1.2 || t * q.depth < 0.5) continue;
    const p = P(s * 0.72, 0, t);
    k.somebody(p[0], p[1], p[2], (s * Math.PI) / 2, [0x4a5a78, 0x8a4a3a, 0x3c5a48, 0xc9b48a][r.int(4)]!);
  }
}

import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 669: what a bar's lights do. The strips along its walls and its counter, and the wall of bottles, lit nothing but
 * themselves: the walls beside them were one purple. Now they wash the walls, the ribs of the counter and the tables' tops.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
export interface Night { x0: number; x1: number; depth: number; open?: readonly [boolean, boolean] }
/** The strip along each side wall; the wall of bottles. */
export const STRIP = 2.765;
const [FOOT, TOP, PROUD] = [0.02, 3.09, 0.007];

type Tone = (u: number, y: number) => THREE.Color;
/** A wall by its colour at every point, in cells between the given lines. */
export function wash(o: Faces, us: readonly number[], ys: readonly number[], z: number, of: Tone): void {
  const c = us.map((u) => ys.map((y) => of(u, y)));
  for (let i = 1; i < us.length; i++) for (let j = 1; j < ys.length; j++) {
    const [a, b, d, e] = [[us[i - 1]!, ys[j - 1]!, z], [us[i]!, ys[j - 1]!, z], [us[i]!, ys[j]!, z], [us[i - 1]!, ys[j]!, z]];
    o.tri(a, b, d, c[i - 1]![j - 1]!, c[i]![j - 1]!, c[i]![j]!);
    o.tri(a, d, e, c[i - 1]![j - 1]!, c[i]![j]!, c[i - 1]![j]!);
  }
}
export const steps = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** The walls: `lit` is what glows on the back one (x0, x1, y0, y1). */
export function nightWalls(k: Kit, q: Night, wall: number, glow: number, lit: readonly [number, number, number, number]): void {
  const base = col(wall, 0.5);
  const light = col(glow);
  const at = (by: number, dim: number): THREE.Color => base.clone().multiplyScalar(dim).add(light.clone().multiplyScalar(by));
  const w = q.x1 - q.x0;
  const build = (fine: boolean): void => {
    k.move(q.x0, 0, -q.depth, () => {
      const o = new Faces();
      const [a, b, c, d] = [lit[0] - q.x0, lit[1] - q.x0, lit[2], lit[3]];
      const far = (u: number, y: number): number => Math.hypot(Math.max(a - u, 0, u - b), Math.max(c - y, 0, y - d));
      wash(o, steps(0, w, Math.max(3, Math.round(w / (fine ? 0.3 : 1)))), fine ? [FOOT, 0.5, 0.95, 1.15, 1.5, 1.9, 2.3, 2.72, 2.85, 3, TOP] : [FOOT, 1.1, 2.75, TOP], PROUD, (u, y) => at(0.4 * Math.exp(-far(u, y) / 0.24), 0.75));
      o.put(k);
    });
    for (const e of [0, 1] as const) {
      if (q.open?.[e]) continue;
      const long = q.depth - 0.1;
      k.move(e ? q.x1 : q.x0, 0, e ? -q.depth : -0.1, () => {
        const o = new Faces();
        const over = (y: number): number => 0.62 * Math.exp(-Math.abs(y - STRIP) / 0.2) + 0.12 * Math.exp(-Math.abs(y - STRIP) / 0.8);
        wash(o, steps(0, long, fine ? 5 : 1), fine ? [1.12, 1.5, 1.9, 2.2, 2.4, 2.55, 2.65, STRIP, 2.86, 2.97, TOP] : [1.12, 2.3, STRIP, TOP], PROUD, (u, y) => at(over(y), 0.6 + 0.3 * Math.sin((Math.PI * u) / long)));
        if (fine) {
          // To the elbow it is stuffed, in upright rolls, with a rail over them that catches the light.
          const n = Math.max(3, Math.round(long / 0.17));
          for (let i = 0; i < n; i++) {
            const us = [0, 0.25, 0.5, 0.75, 1].map((t) => ((i + t) * long) / n);
            const out = [0, 0.03, 0.038, 0.03, 0];
            for (let s = 1; s < 5; s++) {
              const tone = (j: number, y: number): THREE.Color => at((0.02 + 0.13 * (out[j]! / 0.038)) * (0.35 + y * 0.75), 0.35 + 0.9 * (out[j]! / 0.038));
              const [p, r] = [us[s - 1]!, us[s]!];
              const [zp, zr] = [0.012 + out[s - 1]!, 0.012 + out[s]!];
              o.tri([p, 0.16, zp], [r, 0.16, zr], [r, 1.08, zr], tone(s - 1, 0), tone(s, 0), tone(s, 1));
              o.tri([p, 0.16, zp], [r, 1.08, zr], [p, 1.08, zp], tone(s - 1, 0), tone(s, 1), tone(s - 1, 1));
            }
          }
          o.quad(0, FOOT, long, 0.16, 0.04, at(0.02, 0.5));
          o.quad(0, 1.08, long, 1.12, 0.055, col(0xc8a050, 0.75).add(light.clone().multiplyScalar(0.15)));
          o.tri([0, 1.12, 0], [0, 1.12, 0.055], [long, 1.12, 0.055], col(0xc8a050, 1.1));
          o.tri([0, 1.12, 0], [long, 1.12, 0.055], [long, 1.12, 0], col(0xc8a050, 1.1));
        } else o.quad(0, FOOT, long, 1.12, 0.03, at(0.05, 0.8));
        o.put(k);
      }, e ? -Math.PI / 2 : Math.PI / 2);
    }
  };
  k.fine(() => build(true));
  k.afar(() => build(false));
}

/** What a shelf of bottles stands before: a pane lit from its foot. */
export function litPane(k: Kit, x: number, y: number, z: number, w: number, h: number, color: number): void {
  k.fine(() => {
    const o = new Faces();
    wash(o, steps(x - w / 2, x + w / 2, 4), [y, y + h * 0.2, y + h * 0.55, y + h], z, (u, v) => col(color, (0.62 + 0.62 * (1 - (v - y) / h)) * (1 - 0.45 * Math.abs((u - x) / (w / 2)) ** 3)));
    o.put(k, 'bulb');
  });
  k.afar(() => k.box('bulb', x, y, z - 0.004, w, h, 0.008, color));
}

/** The counter's front: ribs from x0 to x1 at z, with the strip under its top at y 1.03 running down them. */
export function litRibs(k: Kit, x0: number, x1: number, z: number, dark: number, glow: number): void {
  const light = col(glow);
  const n = Math.max(6, Math.round((x1 - x0) / 0.14));
  const wide = (x1 - x0) / n;
  const tone = (y: number, side: number): THREE.Color => col(dark, side * 1.25).add(light.clone().multiplyScalar(side * (0.62 * Math.exp((y - 1) / 0.13) + 0.13 * Math.exp((y - 1) / 0.5))));
  k.fine(() => {
    const o = new Faces();
    const ys = [0.12, 0.6, 0.86, 0.95, 1];
    for (let i = 0; i < n; i++) {
      const [a, b] = [x0 + i * wide, x0 + (i + 1) * wide];
      const m = (a + b) / 2;
      // Three-sided, an edge to the room.
      for (let j = 1; j < ys.length; j++) for (const [p, r, zp, zr, s] of [[a, m, z, z + 0.035, 0.6], [m, b, z + 0.035, z, 1.25]] as const) {
        const [lo, hi] = [ys[j - 1]!, ys[j]!];
        o.tri([p, lo, zp], [r, lo, zr], [r, hi, zr], tone(lo, s), tone(lo, s), tone(hi, s));
        o.tri([p, lo, zp], [r, hi, zr], [p, hi, zp], tone(lo, s), tone(hi, s), tone(hi, s));
      }
    }
    o.quad(x0, 0.02, x1, 0.12, z + 0.036, col(0x9a9ea4, 0.35));
    o.put(k);
  });
  k.afar(() => {
    const o = new Faces();
    wash(o, [x0, x1], [0.02, 0.8, 1], z + 0.02, (_, y) => tone(y, 1));
    o.put(k);
  });
}

/** To stand at: a black glass top with a brass edge that a little lamp lights, on a fluted column. */
export function highTable(k: Kit, shade: Shade, x: number, z: number, glow: number, n: number): void {
  const by = shade(new THREE.Vector3(x, 1.05, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t: number): THREE.Color => col(hex, by * t);
  k.afar(() => {
    k.tube('shop', x, 1.05, z, 0.3, 0.3, 0.03, 0x4a3a44, 10);
    k.tube('shop', x, 0, z, 0.05, 0.04, 1.05, 0x3a3444, 5, true);
  });
  const o = new Faces();
  const pool = (t: number): THREE.Color => c(0x2a2230, 1).add(col(glow, 0.55 * t));
  o.turned(x, z, [[0.285, 1.048, c(0x0c0a10, 1)], [0.3, 1.053, c(0xc8a050, 0.6)], [0.303, 1.07, c(0xe0bc68, 1.25)], [0.296, 1.08, c(0xc8a050, 0.9)], [0.29, 1.0795, pool(0.05)], [0.17, 1.0795, pool(0.32)], [0.045, 1.0795, pool(1)], [0, 1.0795, pool(1)]], 18);
  o.turned(x, z, [[0.23, 0, c(0xc8a050, 0.4)], [0.222, 0.022, c(0xc8a050, 0.9)], [0.06, 0.05, c(0xc8a050, 0.6)], [0.045, 0.07, c(0xd8b460, 1)]], 14);
  // Flutes: light and dark by turns.
  const N = 10;
  for (let i = 0; i < N; i++) {
    const at = (j: number, r: number, y: number): number[] => [x + Math.cos((j / N) * Math.PI * 2) * r, y, z + Math.sin((j / N) * Math.PI * 2) * r];
    const [d, e] = [c(0x4a4254, i % 2 ? 1.25 : 0.55), c(0x4a4254, i % 2 ? 0.8 : 0.4)];
    o.tri(at(i, 0.045, 0.07), at(i, 0.04, 1.048), at(i + 1, 0.04, 1.048), e, d, d);
    o.tri(at(i, 0.045, 0.07), at(i + 1, 0.04, 1.048), at(i + 1, 0.045, 0.07), e, d, e);
  }
  k.fine(() => {
    o.put(k);
    // Something salted, in a dish.
    const a = n * 2.4 + 0.6;
    const [u, v] = [x + Math.cos(a) * 0.19, z + Math.sin(a) * 0.19];
    const p = new Faces();
    p.turned(u, v, [[0.022, 1.081, c(0x8a8e94, 0.8)], [0.046, 1.1, c(0xc8ccd2, 1.2)], [0.042, 1.099, c(0x8a8e94, 0.8)], [0.04, 1.098, c(0x9a6a34, 0.9)], [0.02, 1.108, c(0xd8a45a, 1.1)], [0, 1.109, c(0xe8bc74, 1.2)]], 9);
    p.put(k);
  });
}

/** Step 677: great black and plum tiles, polished: what glows on the counter, along the walls and over the tables lies on them. `front`: the counter's face (z), if there is one. */
export function litFloor(k: Kit, q: Night, front: number | null, tables: readonly number[], glow: number): void {
  const light = col(glow);
  const [w, d] = [q.x1 - q.x0, q.depth - 0.12];
  const [n, m] = [Math.max(2, Math.round(w / 0.42)), Math.max(2, Math.round(d / 0.42))];
  const Y = 0.026;
  const tone = (x: number, z: number, odd: boolean): THREE.Color => {
    let by = 0.035 * Math.exp(-(x - q.x0) / 0.35) + 0.035 * Math.exp(-(q.x1 - x) / 0.35);
    // The strip under the counter's top, as long as it is and drawn out towards one.
    if (front !== null) by += z >= front ? 0.19 * Math.exp(-(z - front) / 0.42) : 0.02;
    for (const t of tables) by += 0.05 * Math.exp(-(((x - t) ** 2 + (z + 0.62) ** 2) / 0.32));
    return col(odd ? 0x2a2032 : 0x120d18, 1).add(light.clone().multiplyScalar(by * (odd ? 0.8 : 1)));
  };
  k.fine(() => {
    const o = new Faces();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [a, b, c, e] = [q.x0 + (w * i) / n + 0.004, q.x0 + (w * (i + 1)) / n - 0.004, -0.1 - (d * j) / m - 0.004, -0.1 - (d * (j + 1)) / m + 0.004];
      const odd = (i + j) % 2 === 0;
      const [p0, p1, p2, p3] = [tone(a, c, odd), tone(b, c, odd), tone(b, e, odd), tone(a, e, odd)];
      o.tri([a, Y, c], [b, Y, c], [b, Y, e], p0, p1, p2);
      o.tri([a, Y, c], [b, Y, e], [a, Y, e], p0, p2, p3);
    }
    o.put(k);
  });
}

/** A ball of little mirrors, each of which shows something else, and what they throw on the ceiling at `top`. */
export function mirrorBall(k: Kit, q: Night, x: number, y: number, z: number, r: number, top: number, glow: number): void {
  k.afar(() => k.ball('shop', x, y, z, r, 0x9aa0a8, 1, 8));
  k.fine(() => {
    const o = new Faces();
    const [n, m] = [14, 9];
    const at = (i: number, j: number): number[] => {
      const [a, b] = [(i / n) * Math.PI * 2, (j / m) * Math.PI];
      return [x + Math.sin(b) * Math.cos(a) * r, y + Math.cos(b) * r, z + Math.sin(b) * Math.sin(a) * r];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const t = hash01(i * 17 + 3, j * 29 + 677);
      // The dark room, the lights of it, now and then a lamp full in the face.
      const c = t < 0.4 ? col(0x3a3044, 0.7 + t) : t < 0.62 ? col(glow, 0.75) : t < 0.9 ? col(0xa8b0c0, 0.5 + t * 0.6) : new THREE.Color(0xffffff);
      if (j > 0) o.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), c);
      if (j < m - 1) o.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), c);
    }
    for (let i = 0; i < 26; i++) {
      const [a, d] = [hash01(i, 6771) * Math.PI * 2, 0.35 + hash01(i, 6772) * 2];
      const [u, v, s] = [x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8, 0.02 + 0.014 * d];
      if (u < q.x0 + 0.15 || u > q.x1 - 0.15 || v > -0.2 || v < -q.depth + 0.15) continue;
      const [c1, s1] = [Math.cos(a) * s * 1.5, Math.sin(a) * s * 1.5];
      const spot = col(i % 3 ? 0xd8c8e8 : glow, 0.62 - d * 0.14);
      const [p0, p1, p2, p3] = [[u - c1 - s1 * 0.6, top, v - s1 + c1 * 0.6], [u + c1 - s1 * 0.6, top, v + s1 + c1 * 0.6], [u + c1 + s1 * 0.6, top, v + s1 - c1 * 0.6], [u - c1 + s1 * 0.6, top, v - s1 - c1 * 0.6]];
      o.tri(p0!, p1!, p2!, spot);
      o.tri(p0!, p2!, p3!, spot);
    }
    o.put(k);
  });
}

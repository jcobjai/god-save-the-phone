import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 692: the curtain of a shop that is called one. It was a row of drums side by side, open at the door and open
 * on the street round the corner, so that one looked in behind it at an empty room. It is velvet now, in folds that lie as
 * they fell, with swags and a gilt fringe over it, and it is drawn on every side there is. Of what is behind it nothing is
 * known, and nothing is shown.
 */
const [VELVET, GILT, NIGHT] = [0x941434, 0xd6b060, 0x1c0c12] as const;
export const DRAPE = { z: -0.62, top: 2.72, fold: 0.17, swag: 0.78 } as const;
type Shade = Room['shade'];

/** How far out of its line the cloth is at u m along it: fold after fold, no two as wide. */
const out = (u: number, seed: number): number => {
  const at = u / DRAPE.fold + 0.35 * Math.sin(u * 2.3 + seed) + 0.2 * Math.sin(u * 5.1 + seed * 2);
  return Math.sin(at * Math.PI * 2) * (0.7 + 0.3 * Math.sin(u * 3.7 + seed));
};

/** Drawn from x0 to x1 at depth z, from its rail to the floor. `lamps`: where along it there is one before it. */
export function drape(k: Kit, shade: Shade, x0: number, x1: number, z: number, lamps: readonly number[], seed: number, top: number = DRAPE.top): void {
  if (x1 - x0 < 0.15) return;
  const by = shade(new THREE.Vector3((x0 + x1) / 2, 1.4, z), new THREE.Vector3(0, 0, 1));
  const cloth = (n: number, rows: readonly number[], deep: number): void => {
    const o = new Faces();
    const lit = (u: number, y: number): THREE.Color => {
      const e = 0.012;
      const slope = (out(u + e, seed) - out(u - e, seed)) / (2 * e) * deep;
      const f = out(u, seed);
      // Its nap shines along the edges of a fold and is darkest in between; the lamp before it, and the floor's dark.
      const t = 0.34 + 0.36 * (f * 0.5 + 0.5) + 0.3 * Math.max(0, -slope * 0.55 + 0.1) + 0.22 * Math.exp(-(((f - 0.55) / 0.22) ** 2));
      const near = lamps.reduce((s, x) => s + Math.exp(-(((u - x) / 0.42) ** 2) - (((y - 0.85) / 0.5) ** 2)), 0);
      const c = col(VELVET, by * t * (0.72 + 0.4 * (y / top)));
      return c.lerp(col(0xe0486a, by * (0.6 + 0.5 * t)), Math.min(0.62, near * 0.62));
    };
    const P = (i: number, y: number): number[] => {
      const u = x0 + ((x1 - x0) * i) / n;
      return [u, y, z + out(u, seed) * deep * (0.55 + 0.45 * (1 - y / top))];
    };
    for (let i = 0; i < n; i++) for (let j = 1; j < rows.length; j++) {
      const [y0, y1] = [rows[j - 1]!, rows[j]!];
      const [u0, u1] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
      o.tri(P(i, y0), P(i + 1, y0), P(i + 1, y1), lit(u0, y0), lit(u1, y0), lit(u1, y1));
      o.tri(P(i, y0), P(i + 1, y1), P(i, y1), lit(u0, y0), lit(u1, y1), lit(u0, y1));
    }
    o.put(k);
  };
  k.fine(() => cloth(Math.max(4, Math.round((x1 - x0) / 0.032)), [0.02, 0.55, 0.95, 1.45, top], 0.05));
  k.afar(() => cloth(Math.max(2, Math.round((x1 - x0) / 0.085)), [0.02, top], 0.05));
}

/** Over it: swag after swag, a gilt fringe under each and a tassel between. */
export function swags(k: Kit, shade: Shade, x0: number, x1: number, z: number): void {
  const n = Math.max(1, Math.round((x1 - x0) / DRAPE.swag));
  const w = (x1 - x0) / n;
  if (w < 0.3) return;
  const by = shade(new THREE.Vector3((x0 + x1) / 2, 2.6, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t: number): THREE.Color => col(hex, t * by);
  const top = DRAPE.top + 0.1;
  k.box('shop', (x0 + x1) / 2, top - 0.01, z, x1 - x0, 0.05, 0.1, GILT, 0, shade);
  const cloth = (U: number, V: number, fringe: boolean): void => {
    const o = new Faces();
    for (let i = 0; i < n; i++) {
      const at = (a: number, b: number): number[] => {
        // `a` from side to side, `b` from the rail down: it hangs lowest and fullest in its middle.
        const s = 1 - (2 * a - 1) ** 2;
        return [x0 + (i + a) * w, top - 0.01 - b * (0.1 + 0.24 * s), z + 0.045 + 0.075 * Math.sin(b * Math.PI * 0.62) * (0.4 + 0.6 * s) + 0.014 * Math.sin(b * V * Math.PI) * s];
      };
      const lit = (a: number, b: number): THREE.Color => {
        const s = 1 - (2 * a - 1) ** 2;
        return c(VELVET, 0.5 + 0.55 * (0.5 + 0.5 * Math.cos(b * 9.5 + s * 1.2)) * (0.45 + 0.55 * s) + 0.12 * b);
      };
      for (let g = 0; g < U; g++) for (let h = 0; h < V; h++) {
        const [a0, a1, b0, b1] = [g / U, (g + 1) / U, h / V, (h + 1) / V];
        o.tri(at(a0, b1), at(a1, b1), at(a1, b0), lit(a0, b1), lit(a1, b1), lit(a1, b0));
        o.tri(at(a0, b1), at(a1, b0), at(a0, b0), lit(a0, b1), lit(a1, b0), lit(a0, b0));
      }
      if (!fringe) continue;
      const F = 22;
      for (let g = 0; g < F; g++) {
        const [p, q] = [at(g / F, 1), at((g + 1) / F, 1)];
        const [lo, hi] = [c(GILT, g % 2 ? 0.62 : 0.95), c(GILT, g % 2 ? 0.9 : 1.25)];
        const f = 0.003;
        o.tri([p[0]!, p[1]! - 0.045, p[2]! + f], [q[0]!, q[1]! - 0.045, q[2]! + f], [q[0]!, q[1]! + 0.008, q[2]! + f], lo, lo, hi);
        o.tri([p[0]!, p[1]! - 0.045, p[2]! + f], [q[0]!, q[1]! + 0.008, q[2]! + f], [p[0]!, p[1]! + 0.008, p[2]! + f], lo, hi, hi);
      }
    }
    if (fringe) for (let i = 0; i <= n; i++) {
      const [x, y] = [Math.min(x1 - 0.035, Math.max(x0 + 0.035, x0 + i * w)), top - 0.12];
      o.stick([x, y, z + 0.075], [x + 0.001, top - 0.02, z + 0.075], 0.012, c(GILT, 1));
      const rings = [[0, y - 0.17, c(GILT, 0.5)], [0.03, y - 0.17, c(GILT, 0.6)], [0.021, y - 0.045, c(GILT, 1.15)], [0.012, y - 0.035, c(GILT, 0.6)], [0.024, y - 0.015, c(GILT, 1.2)], [0, y + 0.005, c(GILT, 0.9)]] as const;
      o.turned(x, z + 0.08, rings, 8);
    }
    o.put(k);
  };
  k.fine(() => cloth(8, 6, true));
  k.afar(() => cloth(4, 1, false));
}

/** A lamp on a round table with a cloth to the floor; its shade has a fringe. */
function lamp(k: Kit, shade: Shade, x: number, z: number): void {
  const by = shade(new THREE.Vector3(x, 0.6, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    const N = 24;
    const R = 0.185;
    const at = (i: number, y: number, spread: number): number[] => {
      const a = (i / N) * Math.PI * 2;
      const r = R + spread * (0.6 + 0.4 * Math.cos(a * 6));
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    };
    const t = (i: number, k: number): THREE.Color => c(0x3a1420, k * (1 + 0.7 * Math.cos((i / N) * Math.PI * 12)));
    for (let i = 0; i < N; i++) {
      o.tri(at(i, 0.02, 0.03), at(i + 1, 0.02, 0.03), at(i + 1, 0.5, 0), t(i, 0.7), t(i + 1, 0.7), t(i + 1, 1.5));
      o.tri(at(i, 0.02, 0.03), at(i + 1, 0.5, 0), at(i, 0.5, 0), t(i, 0.7), t(i + 1, 1.5), t(i, 1.5));
      o.tri([x, 0.502, z], at(i, 0.5, 0), at(i + 1, 0.5, 0), c(0xe08a94, 1.2), c(0x6a2434), c(0x6a2434));
    }
    o.turned(x, z, [[0.07, 0.503, c(GILT, 0.6)], [0.062, 0.52, c(GILT, 1.2)], [0.016, 0.535, c(GILT, 0.8)], [0.014, 0.57, c(GILT, 0.7)], [0.032, 0.6, c(GILT, 1.25)], [0.012, 0.635, c(GILT, 0.7)], [0.01, 0.72, c(GILT)]], 12);
    o.put(k);
    const s = new Faces();
    s.turned(x, z, [[0.135, 0.71, col(0xff8a9c)], [0.12, 0.75, col(0xffb4b4)], [0.085, 0.83, col(0xffc8bc)], [0.06, 0.885, col(0xf0909c)]], 16);
    s.put(k, 'bulb');
    const e = new Faces();
    for (let i = 0; i < 32; i++) {
      const [a, b] = [(i / 32) * Math.PI * 2, ((i + 0.6) / 32) * Math.PI * 2];
      e.tri([x + Math.cos(a) * 0.136, 0.712, z + Math.sin(a) * 0.136], [x + Math.cos(b) * 0.136, 0.712, z + Math.sin(b) * 0.136], [x + Math.cos((a + b) / 2) * 0.136, 0.675, z + Math.sin((a + b) / 2) * 0.136], c(GILT, 1.3));
    }
    e.put(k);
  });
  k.afar(() => {
    k.tube('shop', x, 0, z, 0.2, 0.19, 0.5, NIGHT, 8);
    k.tube('bulb', x, 0.7, z, 0.13, 0.07, 0.18, 0xffb0b4, 8);
  });
}

/** Where its lamps stand: clear of the door and of the walls. */
const places = (a: number, b: number): number[] => {
  const room = b - a;
  if (room < 0.6) return [];
  const n = Math.max(1, Math.round(room / 1.5));
  return Array.from({ length: n }, (_, i) => a + (room * (i + 0.5)) / n);
};

/** All that a shop with its door in it shows: velvet either side, lamps before it, and more velvet a step in from the door. */
export function curtained(k: Kit, q: Room): void {
  const seed = q.look % 13;
  for (const [a, b] of [[q.x0 + 0.01, q.d0 - 0.02], [q.d1 + 0.02, q.x1 - 0.01]] as const) {
    if (b - a < 0.15) continue;
    const at = places(a, b);
    drape(k, q.shade, a, b, DRAPE.z, at, seed);
    swags(k, q.shade, a, b, DRAPE.z + 0.02);
    for (const x of at) lamp(k, q.shade, x, -0.32);
  }
  const back = Math.min(-0.95, Math.max(-1.35, -q.depth + 0.12));
  drape(k, q.shade, Math.max(q.x0 + 0.01, q.d0 - 0.45), Math.min(q.x1 - 0.01, q.d1 + 0.45), back, [], seed + 3, 3.05);
}

/** The same behind glass on the street round its corner, where it has no door. */
export function curtainedWing(k: Kit, x0: number, x1: number, shade: Shade, look: number): void {
  const at = places(x0, x1);
  drape(k, shade, x0, x1, DRAPE.z, at, look % 13);
  swags(k, shade, x0, x1, DRAPE.z + 0.02);
  for (const x of at) lamp(k, shade, x, -0.32);
}

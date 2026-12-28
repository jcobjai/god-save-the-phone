import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Foyer } from './foyer';
import type { Kit } from './kit';
import type { Room } from './taproom';
import { till } from './till';

/**
 * GFX-MAP, step 689: a theatre's box office and the doors to its stalls. The one was a brown box, the others two boards with
 * a ring on each. The box office is panelled, with a brass grille over it and somewhere to pass a ticket under; the doors
 * are padded in leather with a stud at every button, and there is a light on beyond their round windows.
 */
const [GILT, WOOD, MARBLE] = [0xd6b060, 0x5a2a18, 0xe6ddd0] as const;
type Quad = (a: number[], b: number[], c: number[], d: number[], lo: THREE.Color, hi?: THREE.Color) => void;
const quads = (o: Faces): Quad => (a, b, c, d, lo, hi = lo) => {
  o.tri(a, b, c, lo, lo, hi);
  o.tri(a, c, d, lo, hi, hi);
};

/** How wide it is in a foyer `w` m wide. */
export const officeWide = (w: number): number => Math.min(2.4, w - 0.8);

export function boxOffice(k: Kit, q: Room): void {
  const w = q.x1 - q.x0;
  const m = (q.x0 + q.x1) / 2;
  const long = officeWide(w);
  // (In a shallow house it would stand in the way of the door.)
  if (long < 0.7 || q.depth < 2) return;
  const [z, top] = [-q.depth + 0.8, 1.1];
  const by = q.shade(new THREE.Vector3(m, 0.9, z + 0.26), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const f = z + 0.25;
  k.box('shop', m, 0, z, long, top, 0.5, WOOD, 0, q.shade);
  k.box('shop', m, top, z, long + 0.12, 0.045, 0.62, MARBLE, 0, q.shade);
  k.fine(() => {
    const o = new Faces();
    const quad = quads(o);
    const flat = (x0: number, y0: number, x1: number, y1: number, out: number, lo: THREE.Color, hi = lo): void => quad([x0, y0, f + out], [x1, y0, f + out], [x1, y1, f + out], [x0, y1, f + out], lo, hi);
    const [a, b] = [m - long / 2, m + long / 2];
    // Skirting, a gilt line, panels with a bevel lit from above, and a gilt line under the marble.
    flat(a, 0.02, b, 0.13, 0.014, c(WOOD, 0.5), c(WOOD, 0.75));
    flat(a, 0.13, b, 0.145, 0.016, c(GILT));
    flat(a, top - 0.05, b, top - 0.03, 0.012, c(GILT));
    const n = Math.max(1, Math.round(long / 0.48));
    const each = long / n;
    for (let i = 0; i < n; i++) {
      const [x0, x1, y0, y1, e] = [a + each * i + 0.05, a + each * (i + 1) - 0.05, 0.2, top - 0.1, 0.03];
      const [p, r] = [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]], [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e]]] as const;
      for (let j = 0; j < 4; j++) {
        const [u, v] = [j, (j + 1) % 4];
        quad([...p[u]!, f + 0.003], [...p[v]!, f + 0.003], [...r[v]!, f + 0.018], [...r[u]!, f + 0.018], c(WOOD, [1.7, 1.1, 0.55, 0.85][j]!));
      }
      flat(x0 + e, y0 + e, x1 - e, y1 - e, 0.018, c(0x6e3520, 0.85), c(0x7e4028, 1.25));
    }
    // The grille: posts, rails, bars, and a round of brass over each place one is served at.
    const g = z + 0.16;
    const [foot, eye, head] = [top + 0.045, 1.5, 2.02];
    const bar = (x0: number, y0: number, x1: number, y1: number, t = 1): void => {
      quad([x0, y0, g], [x1, y0, g], [x1, y1, g], [x0, y1, g], c(GILT, 0.8 * t), c(GILT, 1.12 * t));
    };
    const places = Math.max(1, Math.round(long / 1.1));
    const room = long / places;
    for (let i = 0; i <= places; i++) bar(a + room * i - (i ? (i === places ? 0.05 : 0.025) : 0), foot, a + room * i + (i ? (i === places ? 0 : 0.025) : 0.05), head);
    bar(a, head, b, head + 0.07);
    bar(a, head + 0.085, b, head + 0.1, 0.8);
    for (let i = 0; i < places; i++) {
      const [x0, x1] = [a + room * i + 0.04, a + room * (i + 1) - 0.04];
      const mid = (x0 + x1) / 2;
      const R = Math.min(0.2, room * 0.2);
      bar(x0, eye, x1, eye + 0.022);
      const N = Math.floor((x1 - x0) / 0.062);
      for (let j = 1; j < N; j++) {
        const x = x0 + ((x1 - x0) * j) / N;
        const d = Math.abs(x - mid);
        if (d >= R) bar(x - 0.004, eye, x + 0.004, head, 0.9);
        else {
          const h = Math.sqrt(R * R - d * d);
          const cy = (eye + head) / 2 + 0.01;
          bar(x - 0.004, eye, x + 0.004, cy - h, 0.9);
          bar(x - 0.004, cy + h, x + 0.004, head, 0.9);
        }
      }
      const cy = (eye + head) / 2 + 0.01;
      for (let j = 0; j < 14; j++) {
        const at = (t: number, r: number): number[] => [mid + Math.cos(t) * r, cy + Math.sin(t) * r, g + 0.001];
        const [t0, t1] = [(j / 14) * Math.PI * 2, ((j + 1) / 14) * Math.PI * 2];
        quad(at(t0, R - 0.012), at(t1, R - 0.012), at(t1, R + 0.01), at(t0, R + 0.01), c(GILT, 0.95 + 0.2 * Math.sin(t0)));
      }
      // Under it what has been sold, fanned out, and what has not, in a block.
      const y = foot + 0.002;
      for (let j = 0; j < 4; j++) {
        const [px, t] = [mid - 0.14 + j * 0.03, j * 0.16 - 0.2];
        const at = (u: number, v: number): number[] => [px + u * Math.cos(t) - v * Math.sin(t), y + j * 0.0008, z + 0.23 + u * Math.sin(t) + v * Math.cos(t)];
        quad(at(-0.022, -0.05), at(0.022, -0.05), at(0.022, 0.05), at(-0.022, 0.05), c([0xf2d8a0, 0xe89a86, 0xa8cce0, 0xf2efe4][j]!));
      }
      flat(mid + 0.1, foot, mid + 0.19, foot + 0.05, 0.02 - 0.02, c(0xe8dcc0, 0.8), c(0xf6eeda));
    }
    o.put(k);
    if (long > 1.6) till(k, q.shade, m + long * 0.32, foot, z - 0.02, 3);
  });
  // The glow under its hood.
  k.box('bulb', m, 1.99, z + 0.12, long - 0.12, 0.012, 0.03, 0xffdfa8);
}

/** A pair of padded doors, their middle at x, on the back wall. */
export function stallDoors(k: Kit, q: Room, x: number, of: Foyer): void {
  const z = -q.depth;
  const by = q.shade(new THREE.Vector3(x, 1.2, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.box('shop', x, 0, z + 0.06, 1.36, 2.24, 0.08, GILT, 0, q.shade);
  for (const s of [-1, 1]) k.box('shop', x + s * 0.315, 0.02, z + 0.11, 0.61, 2.15, 0.06, of.door, 0, q.shade);
  k.fine(() => {
    const o = new Faces();
    const quad = quads(o);
    const f = z + 0.142;
    for (const s of [-1, 1]) {
      const m = x + s * 0.315;
      const flat = (x0: number, y0: number, x1: number, y1: number, out: number, lo: THREE.Color, hi = lo): void => quad([x0, y0, f + out], [x1, y0, f + out], [x1, y1, f + out], [x0, y1, f + out], lo, hi);
      flat(m - 0.27, 0.06, m + 0.27, 0.3, 0.004, c(GILT, 0.6), c(GILT, 1.1));
      // The padding: a lozenge to each button, puffed up in its middle, light from above.
      const [u0, v0, du, dv, nu, nv] = [m - 0.26, 0.36, 0.13, 0.172, 4, 10] as const;
      const [hy, hr] = [1.55, 0.13];
      const base = of.door;
      flat(m - 0.275, 0.33, m + 0.275, 2.12, 0.002, c(base, 0.7));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const [a, b] = [u0 + i * du, v0 + j * dv];
        const p = [[a, b], [a + du, b], [a + du, b + dv], [a, b + dv]] as const;
        const mid = [a + du / 2, b + dv / 2] as const;
        if (Math.hypot(mid[0] - m, mid[1] - hy) < hr + 0.075) continue;
        for (let e = 0; e < 4; e++) o.tri([...p[e]!, f + 0.004], [...p[(e + 1) % 4]!, f + 0.004], [...mid, f + 0.026], c(base, [0.75, 1.25, 1.9, 1.15][e]! * 0.9), c(base, [0.75, 1.25, 1.9, 1.15][e]! * 0.9), c(base, [1.1, 1.7, 2.7, 1.6][e]!));
      }
      for (let j = 0; j <= nv; j++) for (const i of [0, 1, 2, 3, 4]) {
        const [a, b] = [u0 + i * du, v0 + j * dv];
        if (Math.hypot(a - m, b - hy) < hr + 0.05) continue;
        o.tri([a - 0.008, b - 0.005, f + 0.012], [a + 0.008, b - 0.005, f + 0.012], [a, b + 0.01, f + 0.012], c(GILT, 1.1));
      }
      // The window: a brass ring, and past the glass a warm dark with a row of lamps in it.
      const N = 16;
      for (let i = 0; i < N; i++) {
        const [t0, t1] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
        const at = (t: number, r: number, out: number): number[] => [m + Math.cos(t) * r, hy + Math.sin(t) * r, f + out];
        quad(at(t0, hr - 0.028, 0.014), at(t1, hr - 0.028, 0.014), at(t1, hr, 0.02), at(t0, hr, 0.02), c(GILT, 0.7), c(GILT, 0.95 + 0.3 * Math.sin(t0)));
        o.tri([m, hy, f + 0.008], at(t0, hr - 0.028, 0.008), at(t1, hr - 0.028, 0.008), c(0xf0b868), c(0x6a2a1c, 0.8 + 0.5 * Math.sin(t0)), c(0x6a2a1c, 0.8 + 0.5 * Math.sin(t1)));
      }
      // To push, and to pull.
      const h = x + s * 0.075;
      flat(h - 0.026, 0.98, h + 0.026, 1.32, 0.028, c(GILT, 0.85), c(GILT, 1.2));
    }
    // The heads of the frame and the line between the two.
    quad([x - 0.72, 2.24, f - 0.03], [x + 0.72, 2.24, f - 0.03], [x + 0.72, 2.3, f], [x - 0.72, 2.3, f], c(GILT, 0.6), c(GILT, 1.15));
    quad([x - 0.004, 0.02, f + 0.002], [x + 0.004, 0.02, f + 0.002], [x + 0.004, 2.17, f + 0.002], [x - 0.004, 2.17, f + 0.002], c(0x140c0e));
    o.put(k);
  });
}

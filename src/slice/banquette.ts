import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 665: the bench along a restaurant's back wall. It was a plank with black lines drawn on it. By its house it is
 * deep-buttoned, or stitched into upright rolls, or in plump cushions with a cord round them; and the seat is round at its edge.
 */
export const BENCHES = ['buttoned', 'rolled', 'cushioned'] as const;
export const benchOf = (look: number): number => (look >>> 12) % BENCHES.length;

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
/** The back's foot and top, how far it stands from the wall where it is sewn down, and how plump it is. */
const [Y0, Y1, SEWN, PLUMP] = [0.47, 1.02, 0.115, 0.05];

export function banquette(k: Kit, shade: Shade, kind: number, x0: number, x1: number, depth: number, seat: number, wood: number, metal: number): void {
  const w = x1 - x0;
  const m = (x0 + x1) / 2;
  const wall = -depth;
  k.box('shop', m, 0, wall + 0.33, w - 0.02, 0.32, 0.44, wood, 0, shade);
  k.box('shop', m, Y1, wall + 0.09, w, 0.035, 0.17, wood, 0, shade);
  const by = shade(new THREE.Vector3(m, 0.8, wall), new THREE.Vector3(0, 0, 1));
  // Lighter towards the top, where the lamps are.
  const c = (y: number, t: number): THREE.Color => col(seat, by * t * (0.62 + 0.55 * Math.max(0, Math.min(1, (y - 0.35) / 0.65))));
  k.fine(() => {
    const o = new Faces();
    const z = (out: number): number => wall + SEWN + out;
    if (BENCHES[kind] === 'buttoned') {
      const n = Math.max(2, Math.round(w / 0.21));
      const dx = w / n;
      const rows = 4;
      const dy = (Y1 - Y0) / rows;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
        // Four buttons, and what swells between them; cut off at the edges.
        const [u, v] = [x0 + (i + (j % 2 ? 0.5 : 0)) * dx, Y0 + j * dy];
        const at = (a: number, b: number): [number, number] => [Math.max(x0, Math.min(x1, a)), Math.max(Y0, Math.min(Y1, b))];
        const [l, r, d, t] = [at(u - dx / 2, v), at(u + dx / 2, v), at(u, v - dy), at(u, v + dy)];
        const [mx, my] = at(u, v);
        if (r[0] - l[0] < 0.01) continue;
        const mid = [mx, my, z(PLUMP)];
        const tri = (a: readonly number[], b: readonly number[], t0: number): void => {
          if (Math.abs((a[0]! - mx) * (b[1]! - my) - (b[0]! - mx) * (a[1]! - my)) < 1e-6) return;
          o.tri(mid, [a[0]!, a[1]!, z(0)], [b[0]!, b[1]!, z(0)], c(my, 1.02 + (t0 - 0.8) * 0.5), c(a[1]!, t0 * 0.55), c(b[1]!, t0 * 0.55));
        };
        tri(d, r, 0.72);
        tri(r, t, 1.3);
        tri(t, l, 1.2);
        tri(l, d, 0.62);
        if (j > 0 && j < rows && r[0] < x1 - 0.01) o.quad(r[0] - 0.008, r[1] - 0.008, r[0] + 0.008, r[1] + 0.008, z(0.012), c(r[1], 1.35));
      }
    } else if (BENCHES[kind] === 'rolled') {
      const n = Math.max(3, Math.round(w / 0.125));
      const dx = w / n;
      const S = 4;
      // (Four flats to a roll, hollow where they meet.)
      for (let i = 0; i < n; i++) for (let s = 0; s < S; s++) {
        const p = (t: number): { x: number; out: number; tone: number } => ({ x: x0 + (i + t) * dx, out: PLUMP * Math.sin(Math.PI * t) ** 0.7, tone: 0.42 + 0.72 * Math.sin(Math.PI * t) ** 0.6 + 0.12 * (0.5 - t) });
        const [a, b] = [p(s / S), p((s + 1) / S)];
        const top = Y1 - 0.05;
        // Up, and over at the top.
        for (const [ya, yb, ka, kb, ta, tb] of [[Y0, top, 1, 1, 1, 1], [top, Y1, 1, 0, 1, 1.35]] as const) {
          const [A, B, C2, D] = [[a.x, ya, z(a.out * ka)], [b.x, ya, z(b.out * ka)], [b.x, yb, z(b.out * kb)], [a.x, yb, z(a.out * kb)]];
          o.tri(A, B, C2, c(ya, a.tone * ta), c(ya, b.tone * ta), c(yb, b.tone * tb));
          o.tri(A, C2, D, c(ya, a.tone * ta), c(yb, b.tone * tb), c(yb, a.tone * tb));
        }
      }
    } else {
      const n = Math.max(1, Math.round(w / 0.62));
      const dx = w / n;
      const S = 5;
      for (let i = 0; i < n; i++) {
        const p = (s: number, t: number): { at: number[]; c: THREE.Color } => {
          const [u, v] = [s / S, t / S];
          const swell = (Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) ** 0.35;
          const y = Y0 + v * (Y1 - Y0);
          return { at: [x0 + (i + 0.012 + u * 0.976) * dx, y, z(PLUMP * swell)], c: c(y, 0.5 + 0.52 * swell + (v > 0.7 && v < 0.95 ? 0.14 : 0)) };
        };
        for (let s = 0; s < S; s++) for (let t = 0; t < S; t++) {
          const [a, b, d, e] = [p(s, t), p(s + 1, t), p(s + 1, t + 1), p(s, t + 1)];
          o.tri(a.at, b.at, d.at, a.c, b.c, d.c);
          o.tri(a.at, d.at, e.at, a.c, d.c, e.c);
        }
        // The cord.
        if (i) o.quad(x0 + i * dx - 0.006, Y0, x0 + i * dx + 0.006, Y1, z(0.004), c(0.8, 1.4));
      }
    }
    // The seat: in lengths, up over a round edge and back, dark in the seams.
    const n = Math.max(1, Math.round(w / 0.62));
    const dx = w / n;
    const front = wall + 0.6;
    const PROFILE = [[0.315, -0.012, 0.42], [0.35, 0.008, 0.62], [0.405, 0.006, 0.85], [0.445, -0.03, 1.2], [0.465, -0.1, 1.32], [0.47, -0.3, 1.12], [0.455, -0.44, 0.7]] as const;
    for (let i = 0; i < n; i++) for (let j = 1; j < PROFILE.length; j++) for (const [ua, ub, ta, tb] of [[0, 0.05, 0.45, 1], [0.05, 0.95, 1, 1], [0.95, 1, 1, 0.45]] as const) {
      const [[ya, za, ka], [yb, zb, kb]] = [PROFILE[j - 1]!, PROFILE[j]!];
      const [a, b] = [x0 + (i + ua) * dx, x0 + (i + ub) * dx];
      const t = (tone: number): THREE.Color => col(seat, by * 0.86 * tone);
      o.tri([a, ya, front + za], [b, ya, front + za], [b, yb, front + zb], t(ka * ta), t(ka * tb), t(kb * tb));
      o.tri([a, ya, front + za], [b, yb, front + zb], [a, yb, front + zb], t(ka * ta), t(kb * tb), t(kb * ta));
    }
    // Studs under the rail, and a line of metal along the plinth.
    for (let i = 0, s = Math.max(4, Math.round(w / 0.07)); i < s; i++) o.quad(x0 + (w * (i + 0.5)) / s - 0.008, Y1 + 0.009, x0 + (w * (i + 0.5)) / s + 0.008, Y1 + 0.025, wall + 0.177, col(metal, by * 1.1));
    o.quad(x0, 0.06, x1, 0.075, wall + 0.552, col(metal, by * 0.6));
    o.put(k);
  });
  k.afar(() => {
    k.box('shop', m, 0.32, wall + 0.34, w, 0.14, 0.5, seat, 0, shade);
    k.box('shop', m, Y0, wall + 0.1, w, Y1 - Y0, 0.12, seat, 0, shade);
  });
}

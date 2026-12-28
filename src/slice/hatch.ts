import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 690: the wall of a wun ton shop too shallow for tables. Over the ladles it was bare. There is a hatch in it,
 * and past that a kitchen with its light on; either side trays of split bamboo, and woks, on their pegs.
 */
const [CANE, DARK, STEEL] = [0xd2a45c, 0x3a1a12, 0xb8bcc0] as const;
/** Between the rail of ladles and the shelf of plates. */
export const HATCH = { y0: 1.34, y1: 2.06 } as const;

export function hatch(k: Kit, q: Room): void {
  const w = q.x1 - q.x0;
  const [m, back] = [(q.x0 + q.x1) / 2, -q.depth];
  if (w < 1.6 || q.depth < 0.5) return;
  const by = q.shade(new THREE.Vector3(m, 1.7, back), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const { y0, y1 } = HATCH;
  const half = Math.min(0.85, w * 0.24);
  const [a, b] = [m - half, m + half];
  // Its frame, a sill to put a bowl on, and what is behind it, drawn as it looks from the pavement.
  k.box('shop', m, y0 - 0.04, back + 0.08, half * 2 + 0.16, 0.035, 0.16, DARK, 0, q.shade);
  for (const x of [a - 0.035, b + 0.035]) k.box('shop', x, y0, back + 0.025, 0.07, y1 - y0, 0.05, DARK, 0, q.shade);
  k.box('shop', m, y1, back + 0.025, half * 2 + 0.14, 0.06, 0.05, DARK, 0, q.shade);
  const o = new Faces();
  let z = back + 0.012;
  const flat = (x0: number, v0: number, x1: number, v1: number, lo: THREE.Color, hi = lo): void => {
    const [l, r] = [Math.max(a, x0), Math.min(b, x1)];
    if (r <= l) return;
    o.tri([l, v0, z], [r, v0, z], [r, v1, z], lo, lo, hi);
    o.tri([l, v0, z], [r, v1, z], [l, v1, z], lo, hi, hi);
  };
  flat(a, y0, b, y1, col(0xc9b98e), col(0xf4e6c0));
  z += 0.001;
  // White tiles to half way, the hood over the stove, a shelf with jars, flames under two pans.
  for (let v = y0; v < y0 + 0.34; v += 0.085) flat(a, v, b, v + 0.004, col(0xa89a78));
  for (let u = a + 0.1; u < b; u += 0.125) flat(u, y0, u + 0.004, y0 + 0.34, col(0xa89a78));
  const [s0, s1] = [m - half * 0.72, m + half * 0.35];
  z += 0.001;
  o.tri([s0 - 0.05, y1 - 0.2, z], [s1 + 0.05, y1 - 0.2, z], [s1 - 0.12, y1, z], col(STEEL, 0.72), col(STEEL, 1.05), col(STEEL, 0.9));
  o.tri([s0 - 0.05, y1 - 0.2, z], [s1 - 0.12, y1, z], [s0 + 0.12, y1, z], col(STEEL, 0.72), col(STEEL, 0.9), col(STEEL, 0.62));
  flat(s0 - 0.05, y1 - 0.23, s1 + 0.05, y1 - 0.2, col(0x6a6e72));
  flat(s0 - 0.04, y0, s1 + 0.04, y0 + 0.13, col(0x54585c), col(0x9a9ea2));
  k.fine(() => {
    for (const u of [0.27, 0.73]) {
      const x = s0 + (s1 - s0) * u;
      for (let j = -3; j <= 3; j++) o.tri([x + j * 0.022 - 0.012, y0 + 0.13, z + 0.001], [x + j * 0.022 + 0.012, y0 + 0.13, z + 0.001], [x + j * 0.02, y0 + 0.17 + (j % 2 ? 0.008 : 0), z + 0.001], col(0x5a9af0), col(0x5a9af0), col(0xffd890));
      // A pan over it.
      const at = (t: number): number[] => [x + Math.cos(t) * 0.13, y0 + 0.235 - Math.sin(t) * 0.07, z + 0.002];
      for (let j = 0; j < 8; j++) o.tri([x, y0 + 0.235, z + 0.002], at((j / 8) * Math.PI), at(((j + 1) / 8) * Math.PI), col(0x34383c), col(0x1a1c1e, 1 + j * 0.25), col(0x1a1c1e, 1 + j * 0.25));
      o.stick([x + 0.12, y0 + 0.235, z + 0.002], [x + 0.23, y0 + 0.27, z + 0.002], 0.014, col(0x8a5a34));
    }
    const [j0, j1] = [s1 + 0.09, b - 0.02];
    for (const v of [y0 + 0.36, y0 + 0.55]) {
      flat(j0, v - 0.012, j1, v, col(0x6a4a30));
      for (let x = j0 + 0.035, i = 0; x < j1 - 0.02; x += 0.062, i++) flat(x - 0.022, v, x + 0.022, v + 0.06 + 0.05 * hash01(i + v * 10, 690), col([0xa8281e, 0x5a2a12, 0xd8a83a, 0x35598f, 0x4f7a3a][(i + Math.round(v * 9)) % 5]!, 0.8), col([0xa8281e, 0x5a2a12, 0xd8a83a, 0x35598f, 0x4f7a3a][(i + Math.round(v * 9)) % 5]!, 1.2));
    }
    // Slips pinned along the head of it, what is wanted next.
    for (let i = 0, n = Math.floor(half / 0.09); i < n; i++) if (hash01(i + q.look % 31, 691) < 0.7) {
      const x = a + 0.08 + i * 0.18;
      const v = y1 - 0.13 - 0.03 * hash01(i, 692);
      z = back + 0.052;
      flat(x, v, x + 0.075, y1 + 0.02, c(0xf6f2e4, 0.86), c(0xf6f2e4));
      for (let j = 0; j < 3; j++) flat(x + 0.012, v + 0.02 + j * 0.028, x + 0.05 + 0.012 * (j % 2), v + 0.026 + j * 0.028, c(0x4a4a52));
    }
    // Trays and woks to either side, as many as there is wall for.
    const wall: [number, number][] = [[q.x0 + 0.14, a - 0.12], [b + 0.12, q.x1 - 0.14]];
    for (const [side, [l, r]] of wall.entries()) {
      const n = Math.floor((r - l) / 0.5);
      for (let i = 0; i < n; i++) {
        const [x, y, f] = [l + ((r - l) * (i + 0.5)) / n, (y0 + y1) / 2 - 0.01, back + 0.012];
        const tray = (i + side + q.look) % 2 === 0;
        const R = tray ? 0.225 : 0.19;
        const N = 18;
        const at = (t: number, rr: number, out: number): number[] => [x + Math.cos(t) * rr, y + Math.sin(t) * rr, f + out];
        const ring = (r0: number, o0: number, r1: number, o1: number, tone: (t: number) => THREE.Color, inner = tone): void => {
          for (let j = 0; j < N; j++) {
            const [t0, t1] = [(j / N) * Math.PI * 2, ((j + 1) / N) * Math.PI * 2];
            o.tri(at(t0, r0, o0), at(t1, r1, o1), at(t0, r1, o1), inner(t0), tone(t1), tone(t0));
            if (r0 > 0) o.tri(at(t0, r0, o0), at(t1, r0, o0), at(t1, r1, o1), inner(t0), inner(t1), tone(t1));
          }
        };
        if (tray) {
          ring(0, 0.004, R - 0.02, 0.004, () => c(CANE, 0.84), () => c(CANE, 1.04));
          // Split cane, over and under.
          for (let d = -3; d <= 3; d++) {
            const e = Math.sqrt((R - 0.02) ** 2 - (d * 0.058) ** 2);
            z = f + 0.006;
            o.tri([x + d * 0.058 - 0.004, y - e, z], [x + d * 0.058 + 0.004, y - e, z], [x + d * 0.058 + 0.004, y + e, z], c(CANE, 0.6));
            o.tri([x + d * 0.058 - 0.004, y - e, z], [x + d * 0.058 + 0.004, y + e, z], [x + d * 0.058 - 0.004, y + e, z], c(CANE, 0.6));
            o.tri([x - e, y + d * 0.058 - 0.004, z], [x + e, y + d * 0.058 - 0.004, z], [x + e, y + d * 0.058 + 0.004, z], c(CANE, 0.72));
            o.tri([x - e, y + d * 0.058 - 0.004, z], [x + e, y + d * 0.058 + 0.004, z], [x - e, y + d * 0.058 + 0.004, z], c(CANE, 0.72));
          }
          ring(R - 0.02, 0.03, R, 0.03, (t) => c(0x9a6a34, 0.95 + 0.4 * Math.sin(t)));
          ring(R - 0.022, 0.004, R - 0.02, 0.03, () => c(0x7a5228));
        } else {
          // The round of it is to the room, its shine up on the left.
          ring(0, 0.07, R * 0.6, 0.055, (t) => c(0x2a2d30, 1.1 + 0.9 * Math.max(0, Math.cos(t - 2.2))), () => c(0x3c4044, 1.2));
          ring(R * 0.6, 0.055, R, 0.008, (t) => c(0x202326, 0.8 + 0.7 * Math.max(0, Math.cos(t - 2.2))), (t) => c(0x2a2d30, 1.1 + 0.9 * Math.max(0, Math.cos(t - 2.2))));
          o.stick([x, y + R - 0.01, f + 0.012], [x + 0.001, y + R + 0.1, f + 0.012], 0.02, c(0x8a5a34));
        }
      }
    }
  });
  o.put(k);
}

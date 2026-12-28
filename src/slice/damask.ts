import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 683: a theatre foyer's walls. They were three flat sheets of paint; they are hung with damask over panelling,
 * under a gilt cornice, and the lamps on them light them.
 */
const GILT = 0xd6b060;
const WARM = new THREE.Color(0xffd9a0);
/** The top of the panelling, of the cloth, and of the cornice over it (m). */
export const HUNG_FROM = { dado: 1.06, cloth: 2.84, top: 3.08 } as const;
/** Between one figure in the cloth and the next, along and up (m). */
const EVERY = [0.36, 0.42] as const;

/** A lamp on a wall: how far along it and how high. */
export interface Lamp { u: number; v: number }
interface Side { long: number; at: (u: number, v: number, out: number) => [number, number, number]; tone: number; lamps: Lamp[]; clear: (u: number, v: number) => boolean }

/** Where the lamps on the back wall are, across from its middle: over the doors, or either side of the sign in a narrow house. */
export function lampsOn(w: number): Lamp[] {
  if (w > 5) return [-1, 1].map((s) => ({ u: s * Math.min(2.1, w / 2 - 0.9), v: 2.52 }));
  const side = Math.min(2.4, w - 1) / 2 + 0.27;
  return side + 0.15 < w / 2 ? [-1, 1].map((s) => ({ u: s * side, v: 2.1 })) : [];
}

export function damask(k: Kit, q: Room, wall: number): void {
  const w = q.x1 - q.x0;
  const sign = Math.min(2.4, w - 1) / 2 + 0.08;
  const doors = w > 5 ? Math.min(2.1, w / 2 - 0.9) : undefined;
  const sides: Side[] = [{
    long: w,
    at: (u, v, out) => [q.x0 + u, v, -q.depth + out],
    tone: 0.86,
    lamps: q.depth > 0.6 ? lampsOn(w).map(({ u, v }) => ({ u: u + w / 2, v })) : [],
    clear: (u, v) => !(Math.abs(u - w / 2) < sign + 0.12 && v > 2.1) && !(doors !== undefined && Math.abs(Math.abs(u - w / 2) - doors) < 0.8 && v < 2.42),
  }];
  // Over each bill down the side walls a picture lamp (they stand where `shops.ts` puts them).
  const bills: number[] = [];
  for (let z = 0.75; z < q.depth - 0.6; z += 1.05) bills.push(z);
  const long = q.depth - 0.72;
  if (long > 0.3)
    for (const e of [0, 1] as const) {
      if (q.open?.[e]) continue;
      sides.push({
        long,
        at: (u, v, out) => [e ? q.x1 - out : q.x0 + out, v, -q.depth + (e ? long - u : u)],
        tone: 0.74,
        lamps: bills.map((z) => q.depth - z).filter((u) => u < long).map((u) => ({ u: e ? long - u : u, v: 2.62 })),
        clear: (u, v) => !bills.some((z) => Math.abs((e ? long - u : u) - (q.depth - z)) < 0.5 && v < 2.6),
      });
    }

  const { dado, cloth, top } = HUNG_FROM;
  for (const s of sides) {
    /** The paint, and what the lamps throw on it: most just under and over them. */
    const lightAt = (u: number, v: number): number => s.lamps.reduce((n, l) => n + 0.85 * Math.exp(-(((u - l.u) / 0.6) ** 2) - ((v - l.v + 0.12) / 0.62) ** 2), 0);
    const tone = (hex: number, by: number, u: number, v: number): THREE.Color => {
      const [c, on] = [col(hex, by * s.tone), Math.min(1, lightAt(u, v))];
      return c.multiplyScalar(1 + on * 1.3).lerp(WARM, on * 0.2);
    };
    const o = new Faces();
    const flat = (u0: number, v0: number, u1: number, v1: number, out: number, c: (u: number, v: number) => THREE.Color): void => {
      const [a, b, d, e] = [s.at(u0, v0, out), s.at(u1, v0, out), s.at(u1, v1, out), s.at(u0, v1, out)];
      o.tri(a, b, d, c(u0, v0), c(u1, v0), c(u1, v1));
      o.tri(a, d, e, c(u0, v0), c(u1, v1), c(u0, v1));
    };
    // The cloth, in pieces small enough to take the light.
    const [nu, nv] = [Math.max(1, Math.round(s.long / 0.3)), 5];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++)
      flat((s.long * i) / nu, dado + ((cloth - dado) * j) / nv, (s.long * (i + 1)) / nu, dado + ((cloth - dado) * (j + 1)) / nv, 0.006, (u, v) => tone(wall, 1.06, u, v));
    // The cornice: a gilt bead, a cove, and a fillet at the ceiling.
    for (const [v0, v1, out, hex, b0, b1] of [[cloth, cloth + 0.035, 0.03, GILT, 0.7, 1.05], [cloth + 0.035, top - 0.05, 0.022, wall, 0.62, 1.2], [top - 0.05, top, 0.045, GILT, 0.62, 0.95]] as const)
      for (let i = 0; i < nu; i++) flat((s.long * i) / nu, v0, (s.long * (i + 1)) / nu, v1, out, (u, v) => tone(hex, v === v0 ? b0 : b1, u, v));
    // (The gilt under the cloth, on the rail that is there.)
    flat(0, dado - 0.012, s.long, dado + 0.014, 0.038, (u, v) => tone(GILT, 0.8, u, v));
    o.put(k);

    k.fine(() => {
      const f = new Faces();
      const petal = (u: number, v: number, turn: number, long: number, wide: number, by: number): void => {
        const at = (up: number, across: number): readonly [number, number] => [u + Math.sin(turn) * up + Math.cos(turn) * across, v + Math.cos(turn) * up - Math.sin(turn) * across];
        const [a, b, c, d] = [at(0, 0), at(long * 0.42, wide), at(long, 0), at(long * 0.42, -wide)];
        for (const [p, r, t] of [[a, b, c], [a, c, d]] as const) f.tri(s.at(...p, 0.009), s.at(...r, 0.009), s.at(...t, 0.009), tone(wall, by, ...p), tone(wall, by, ...r), tone(wall, by * 1.12, ...t));
      };
      // The figure: a bud with a darker heart between two leaves that lie out to the sides; every other row between those of the last.
      for (let j = 0, v = dado + 0.16; v < cloth - 0.2; j++, v += EVERY[1] / 2) for (let u = 0.2 + (j % 2 ? EVERY[0] / 2 : 0); u < s.long - 0.16; u += EVERY[0]) {
        if (!s.clear(u, v + 0.08)) continue;
        petal(u, v + 0.02, 0, 0.17, 0.056, 1.34);
        petal(u, v + 0.05, 0, 0.09, 0.024, 0.96);
        for (const e of [-1, 1]) petal(u + e * 0.012, v + 0.012, e * 1.15, 0.105, 0.03, 1.3);
        petal(u, v, Math.PI, 0.06, 0.016, 1.34);
        // A small lozenge half way to the next.
        if (u + EVERY[0] / 2 < s.long - 0.05) petal(u + EVERY[0] / 2, v + 0.06, 0, 0.045, 0.016, 1.26);
      }
      f.put(k);
    });
  }

  // The lamps themselves: over the doors two shades on a gilt arm; over a bill a tube in a gilt trough.
  for (const [i, s] of sides.entries()) for (const l of s.lamps) {
    if (i) {
      const [a, b] = [s.at(l.u - 0.2, l.v, 0.1), s.at(l.u + 0.2, l.v, 0.1)];
      k.rod('shop', a, b, 0.022, GILT, 6);
      k.rod('bulb', [a[0], a[1] - 0.018, a[2]], [b[0], b[1] - 0.018, b[2]], 0.013, 0xffe6b8, 5);
      k.rod('shop', s.at(l.u, l.v + 0.06, 0), s.at(l.u, l.v, 0.1), 0.01, GILT, 5);
      continue;
    }
    const [x, y, z] = s.at(l.u, l.v, 0);
    k.box('shop', x, y - 0.1, z + 0.03, 0.05, 0.2, 0.025, GILT);
    k.fine(() => k.ball('shop', x, y + 0.12, z + 0.035, 0.03, GILT, 1, 6));
    for (const e of [-1, 1]) {
      k.rod('shop', [x, y - 0.05, z + 0.03], [x + e * 0.13, y - 0.02, z + 0.1], 0.009, GILT, 5);
      k.tube('shop', x + e * 0.13, y - 0.025, z + 0.1, 0.02, 0.028, 0.02, GILT, 8);
      k.tube('bulb', x + e * 0.13, y + 0.01, z + 0.1, 0.066, 0.04, 0.12, 0xffdfa8, 12, true);
    }
  }
}

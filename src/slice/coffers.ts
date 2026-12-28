import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 688: the underside of a theatre's canopy. It was one flat brown sheet with bulbs stuck on it. It is coffered: a
 * pan to every bulb, brightest about it, between gilt ribs, and a deeper border where it meets the wall and its edge.
 */
const [PAN, RIB, GILT] = [0xd2a560, 0x8a5f2c, 0xd8b264] as const;
export const COFFER = { along: 0.55, out: 0.42, from: 0.35, rib: 0.034, drop: 0.03 } as const;

/** `w` long, from the wall out to `out` m, its lowest at height y (the bulbs hang from there). Gives back where the bulbs are. */
export function coffers(k: Kit, w: number, y: number, out: number): (readonly [x: number, z: number])[] {
  const [x0, x1, z0, z1] = [0.02, w - 0.02, 0.1, out - 0.08];
  const n = Math.max(1, Math.round(w / COFFER.along));
  const step = w / n;
  const zs: number[] = [];
  for (let z = COFFER.from; z < out - 0.15; z += COFFER.out) zs.push(z);
  const bulbs = zs.flatMap((z) => Array.from({ length: n }, (_, i) => [step * (i + 0.5), z] as const));
  // From across the street a sheet, as light as the pans are on the whole.
  k.afar(() => k.poly('shop', [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], 0xc89a5a));
  if (!zs.length) {
    k.fine(() => k.poly('shop', [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], 0xc89a5a));
    return bulbs;
  }
  k.fine(() => {
    const o = new Faces();
    const top = y + COFFER.drop;
    const flat = (a: number, c: number, b: number, d: number, h: number, t: THREE.Color): void => {
      o.tri([a, h, c], [b, h, c], [b, h, d], t);
      o.tri([a, h, c], [b, h, d], [a, h, d], t);
    };
    const xs = Array.from({ length: n + 1 }, (_, i) => Math.min(x1, Math.max(x0, i * step)));
    const lines = [zs[0]! - COFFER.out / 2, ...zs.map((z) => z + COFFER.out / 2)].map((z) => Math.min(z1, Math.max(z0, z)));
    const [lit, dim] = [col(0xffdf9c), col(PAN, 0.62)];
    for (const [j, z] of zs.entries()) for (let i = 0; i < n; i++) {
      // A pan: four faces about its bulb, light where it is.
      const [a, b, c, d, m] = [xs[i]!, xs[i + 1]!, lines[j]!, lines[j + 1]!, step * (i + 0.5)];
      const ring = [[a, c], [b, c], [b, d], [a, d]] as const;
      for (let e = 0; e < 4; e++) {
        const [p, q] = [ring[e]!, ring[(e + 1) % 4]!];
        const half = (u: readonly [number, number]): number[] => [m + (u[0] - m) * 0.45, top, z + (u[1] - z) * 0.45];
        const mid = col(PAN, 1.08);
        o.tri([p[0], top, p[1]], [q[0], top, q[1]], half(q), dim, dim, mid);
        o.tri([p[0], top, p[1]], half(q), half(p), dim, mid, mid);
        o.tri(half(p), half(q), [m, top, z], mid, mid, lit);
      }
    }
    const r = COFFER.rib;
    // Ribs across and along, a gilt bead down the middle of each.
    const rib = (a: number, c: number, b: number, d: number, across: boolean): void => {
      flat(a, c, b, d, y, col(RIB, 1.1));
      const t = 0.007;
      if (across) flat((a + b) / 2 - t, c, (a + b) / 2 + t, d, y - 0.003, col(GILT));
      else flat(a, (c + d) / 2 - t, b, (c + d) / 2 + t, y - 0.003, col(GILT));
      // Its two sides, up to the pans: lit, for the bulbs are lower.
      if (across) for (const x of [a, b]) {
        o.tri([x, y, c], [x, y, d], [x, top, d], col(PAN, 1.05), col(PAN, 1.05), col(PAN, 0.6));
        o.tri([x, y, c], [x, top, d], [x, top, c], col(PAN, 1.05), col(PAN, 0.6), col(PAN, 0.6));
      } else for (const z of [c, d]) {
        o.tri([a, y, z], [b, y, z], [b, top, z], col(PAN, 0.95), col(PAN, 0.95), col(PAN, 0.55));
        o.tri([a, y, z], [b, top, z], [a, top, z], col(PAN, 0.95), col(PAN, 0.55), col(PAN, 0.55));
      }
    };
    for (const x of xs) rib(Math.max(x0, x - r), lines[0]!, Math.min(x1, x + r), lines[lines.length - 1]!, true);
    for (const z of lines.slice(1, -1)) rib(x0, z - r, x1, z + r, false);
    // The border at the wall and at the edge.
    if (lines[0]! > z0 + 0.01) flat(x0, z0, x1, lines[0]!, y, col(RIB, 0.85));
    if (lines[lines.length - 1]! < z1 - 0.01) flat(x0, lines[lines.length - 1]!, x1, z1, y, col(RIB, 1));
    for (const z of [lines[0]!, lines[lines.length - 1]!]) flat(x0, Math.max(z0, z - 0.012), x1, Math.min(z1, z + 0.012), y - 0.003, col(GILT));
    o.put(k);
  });
  return bulbs;
}

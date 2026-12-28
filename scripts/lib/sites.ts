import { BAKE } from '../../src/config';
import { pointInRing } from '../../src/map/geom2d';
import type { NavSite } from '../../src/map/types';

/**
 * GFX-MAP, step 164: land the map says is being built on (`landuse=construction`, `brownfield`) with nothing standing on it
 * was bare paving. Each gets one hoarded plot: the largest rectangle that keeps clear of everything (`room`).
 */
const S = BAKE.sites;
type XZ = [number, number];

/** `areas`: the land, x and z, overlapping or not. `room(x, z)`: how far it is to the nearest thing to keep clear of, less what that wants (m). */
export function sitePlot(areas: readonly (readonly XZ[])[], room: (x: number, z: number) => number): NavSite | null {
  const pts = areas.flat();
  if (!pts.length) return null;
  // Square to the longest side there is.
  let [ux, uz, most] = [1, 0, 0];
  for (const r of areas)
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > most) [ux, uz, most] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l];
    });
  const us = pts.map((p) => p[0] * ux + p[1] * uz);
  const vs = pts.map((p) => -p[0] * uz + p[1] * ux);
  const [u0, v0] = [Math.min(...us), Math.min(...vs)];
  const [nu, nv] = [Math.floor(Math.max(...us) - u0), Math.floor(Math.max(...vs) - v0)];
  const at = (u: number, v: number): XZ => [u * ux - v * uz, u * uz + v * ux];
  const high = new Array<number>(nu).fill(0);
  let best: { a: number; i0: number; i1: number; j0: number; j1: number } | null = null;
  // Rows of metre squares: how far up each column is clear, and the widest run under every height.
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const [x, z] = at(u0 + i + 0.5, v0 + j + 0.5);
      high[i] = areas.some((r) => pointInRing([x, z], r as XZ[])) && room(x, z) > 0.71 ? high[i]! + 1 : 0;
    }
    for (let i = 0; i < nu; i++) {
      let h = Infinity;
      for (let k = i; k < nu && high[k]!; k++) {
        h = Math.min(h, high[k]!);
        const w = k - i + 1;
        const [long, short] = [Math.max(w, h), Math.min(w, h)];
        const [L, W] = [Math.min(long, S.max[0]), Math.min(short, S.max[1])];
        if (W < S.least || L * W <= (best?.a ?? 0)) continue;
        const [cw, ch] = w >= h ? [L, W] : [W, L];
        best = { a: L * W, i0: i + (w - cw) / 2, i1: k + 1 - (w - cw) / 2, j0: j + 1 - h + (h - ch) / 2, j1: j + 1 - (h - ch) / 2 };
      }
    }
  }
  if (!best) return null;
  const [x, z] = at(u0 + (best.i0 + best.i1) / 2, v0 + (best.j0 + best.j1) / 2);
  const r2 = (v: number): number => Math.round(v * 100) / 100;
  return { x: r2(x), z: r2(z), u: [Math.round(ux * 1e4) / 1e4, Math.round(uz * 1e4) / 1e4], w: best.i1 - best.i0, d: best.j1 - best.j0 };
}

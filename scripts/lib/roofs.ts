import { CITY_DETAIL as D } from '../../src/config';
import { type Pt, centroid, hash01, signedArea } from '../../src/map/geom2d';
import { inRing } from './buildings';

/**
 * GFX-MAP, step 244: what a flat roof is laid with and what stands on it. From above it was one dark sheet with a single
 * box in the middle. The stuffs cost nothing (tiles that the old skyline picture gave up); the things are five faces each.
 */
export interface Roof {
  tile: string;
  /** Brightness, and metres to a tile. */
  k: number;
  metres: number;
}
const STUFFS: readonly (readonly [string, number])[] = [
  ['roof_felt', 8],
  ['roof_felt', 8],
  ['roof_paved', 5],
  ['roof_silver', 8],
  ['roof_asphalt', 8],
  ['roof_gravel', 4],
  ['roof_lead', 4],
];

export function roofOf(id: number, glass: boolean): Roof {
  const [tile, metres] = glass ? (['roof_gravel', 4] as const) : STUFFS[Math.min(STUFFS.length - 1, Math.floor(hash01(id, 4) * STUFFS.length))]!;
  return { tile, metres, k: 0.7 + hash01(id, 5) * 0.3 };
}

export interface RoofThing {
  c: Pt;
  /** Half its size along the longest wall and across it, and its height (m). */
  hu: number;
  hv: number;
  h: number;
  side: string;
  top: string;
  k: number;
}

/** `u` runs along the longest wall, `v` across it. */
export function roofThings(outer: readonly Pt[], id: number, u: Pt, v: Pt, holes: readonly (readonly Pt[])[] = []): RoofThing[] {
  const T = D.roofThings;
  const area = Math.abs(signedArea(outer as Pt[]));
  if (area < T.minArea) return [];
  const c0 = centroid(outer as Pt[]);
  const flat = (q: Pt): Pt => [(q[0] - c0[0]) * u[0] + (q[1] - c0[1]) * u[1], (q[0] - c0[0]) * v[0] + (q[1] - c0[1]) * v[1]];
  const at = (a: number, b: number): Pt => [c0[0] + u[0] * a + v[0] * b, c0[1] + u[1] * a + v[1] * b];
  const ring = outer.map(flat);
  const reach = [0, 1].map((i) => [Math.min(...ring.map((q) => q[i]!)), Math.max(...ring.map((q) => q[i]!))] as const);
  const size = Math.min(7, Math.sqrt(area) * 0.28);
  const out: (RoofThing & { a: number; b: number })[] = [];
  const free = (a: number, b: number, hu: number, hv: number): boolean =>
    [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => {
      const q = at(a + i * (hu + T.clear), b + j * (hv + T.clear));
      return inRing(q, outer) && !holes.some((h) => inRing(q, h));
    })) && out.every((o) => Math.abs(o.a - a) > o.hu + hu + T.clear || Math.abs(o.b - b) > o.hv + hv + T.clear);
  const want = Math.min(T.most, Math.max(1, Math.round(area / T.per)));
  for (let i = 0; i < want * 4 && out.length < want; i++) {
    const r = (n: number): number => hash01(id * 13 + i, n);
    const kind = r(62);
    // The first is the lift house, near the middle where there is room.
    const [hu, hv, h, side, top, k] = !out.length && i < 4 && area > 160
      ? ([size / 2, size * 0.36, 2.4, 'plant', 'roof_lead', 0.9] as const)
      : kind < 0.3
        ? ([1.5 + r(63) * 1.5, 0.8, 0.7, 'roof_silver', 'glass_blank', 1] as const) // a rooflight
        : kind < 0.55
          ? ([0.9, 0.6 + r(63) * 0.5, 1.2, 'plant', 'roof_silver', 0.95] as const) // a cooler
          : kind < 0.75
            ? ([2.5 + r(63) * 3, 0.35, 0.6, 'roof_silver', 'roof_silver', 1] as const) // a duct
            : kind < 0.9
              ? ([1.2, 1.5, 2.2, 'stock_blank', 'roof_lead', 0.85] as const) // the head of a stair
              : ([1.1, 1.1, 1.7, 'roof_lead', 'roof_lead', 0.8] as const); // a tank
    const near = !out.length && i < 4 ? 0.25 : 1;
    const pos = (q: readonly [number, number], t: number): number => (q[0] + (q[1] - q[0]) * t) * near;
    const [a, b] = !out.length && !i ? [0, 0] : [pos(reach[0]!, r(64)), pos(reach[1]!, r(65))];
    if (free(a, b, hu, hv)) out.push({ a, b, c: at(a, b), hu, hv, h, side, top, k });
  }
  return out.map(({ a: _a, b: _b, ...t }) => t);
}

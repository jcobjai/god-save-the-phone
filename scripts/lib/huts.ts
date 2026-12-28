import { BAKE } from '../../src/config';
import { distToSegment, signedArea } from '../../src/map/geom2d';
import { estimateHeight } from '../../src/map/heights';
import type { Prism } from './buildings';

const gap = (p: Prism, q: Prism): number => {
  const one = (a: Prism, b: Prism): number => Math.min(...a.outer.map((v) => Math.min(...b.outer.map((w, i) => distToSegment(v, w, b.outer[(i + 1) % b.outer.length]!)))));
  return Math.min(one(p, q), one(q, p));
};

/**
 * GFX-MAP, step 286: a kiosk, a shed, or a very small building that stands on its own, with no height in the map, is one low
 * storey (`BAKE.hut`), not as high as a house. Changes their `y1`; returns how many.
 */
export function lowerHuts(prisms: readonly Prism[]): number {
  const H = BAKE.hut;
  let n = 0;
  for (const p of prisms) {
    const kind = p.tags.building;
    if (!kind || p.y0 > 0.5 || p.y1 <= H.height || estimateHeight(p.tags).source !== 'default') continue;
    const hut = H.kinds.includes(kind) || p.tags.shop === 'kiosk';
    const [x, y] = p.outer[0]!;
    if (!hut && (Math.abs(signedArea(p.outer)) > H.area || prisms.some((q) => q !== p && q.outer.some((v) => Math.hypot(v[0] - x, v[1] - y) < 150) && gap(p, q) < H.clear))) continue;
    p.y1 = H.height;
    n++;
  }
  return n;
}

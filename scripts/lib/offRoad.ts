import { BAKE } from '../../src/config';
import type { Pt } from '../../src/map/geom2d';
import type { KerbEdge } from './kerb';
import { insideEdges } from './tactile';

const gap = (p: Pt, { a, b }: KerbEdge): number => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k);
};

/**
 * GFX-MAP, step 97: what is mapped in the road (or comes out over it) is moved, in place, to the nearest spot on the pavement
 * where all of it stands clear: of the kerb, of `blocked` ground and of the other things. Left out if there is none in reach.
 * `edges`: the road's outline. Step 354: what is mapped inside a house (`walled`) comes out in the same way.
 */
export function offRoad<P extends { type: string; x: number; z: number }>(props: readonly P[], edges: readonly KerbEdge[], blocked: (p: Pt, body: number) => boolean, walled: (p: Pt) => boolean = () => false): { kept: P[]; gone: P[]; moved: number } {
  const R = BAKE.offRoad;
  const body = (p: P): number => R.body[p.type] ?? R.least;
  const kept: P[] = [];
  const stray: P[] = [];
  const gone: P[] = [];
  const near = (p: P): KerbEdge[] => edges.filter((e) => Math.min(e.a[1], e.b[1]) < R.reach + 2 - p.z && Math.max(e.a[1], e.b[1]) > -R.reach - 2 - p.z);
  const clear = (q: Pt, d: number, about: readonly KerbEdge[]): boolean => !insideEdges(about, q) && about.every((e) => gap(q, e) >= d - 1e-6);
  for (const p of props) (p.type === 'keepleft' || (clear([p.x, -p.z], body(p), near(p)) && !walled([p.x, -p.z])) ? kept : stray).push(p);
  for (const p of stray) {
    const about = near(p);
    const d = body(p);
    let found: Pt | undefined;
    for (let r = R.step; r <= R.reach && !found; r += R.step)
      for (let k = 0; k < R.ways && !found; k++) {
        const t = (k / R.ways) * Math.PI * 2;
        const q: Pt = [Math.round((p.x + r * Math.cos(t)) * 100) / 100, Math.round((-p.z + r * Math.sin(t)) * 100) / 100];
        if (!clear(q, d, about) || blocked(q, d) || kept.some((o) => Math.hypot(o.x - q[0], -o.z - q[1]) < d + body(o))) continue;
        found = q;
      }
    if (!found) {
      gone.push(p);
      continue;
    }
    p.x = found[0];
    p.z = found[1] === 0 ? 0 : -found[1];
    kept.push(p);
  }
  // In the order they came: what follows draws lots by it.
  const stays = new Set(kept);
  return { kept: props.filter((p) => stays.has(p)), gone, moved: stray.length - gone.length };
}

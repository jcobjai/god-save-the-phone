import { TIDY } from '../config';
import type { NavData, NavProp } from './types';

type V = readonly [number, number];
const axes = (h: number): readonly [V, V] => [[Math.cos(h), Math.sin(h)], [-Math.sin(h), Math.cos(h)]];

/** Do two things of the street stand in one another (their footprints, turned as they are)? */
export function meets(a: NavProp, b: NavProp): boolean {
  const [A, B] = [TIDY.half[a.type], TIDY.half[b.type]];
  if (!A || !B) return false;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  if (Math.hypot(dx, dz) >= Math.hypot(...A) + Math.hypot(...B)) return false;
  const [u, v] = [axes(a.h ?? 0), axes(b.h ?? 0)];
  const reach = (n: V, half: readonly [number, number], w: readonly [V, V]): number => half[0] * Math.abs(n[0] * w[0][0] + n[1] * w[0][1]) + half[1] * Math.abs(n[0] * w[1][0] + n[1] * w[1][1]);
  return [...u, ...v].every((n) => Math.abs(dx * n[0] + dz * n[1]) < reach(n, A, u) + reach(n, B, v));
}

/**
 * GFX-MAP, step 208: the map's data has a node for each thing in the street, some a hand's breadth apart: bins in benches,
 * a lamp in a phone box. At load the lesser of two gives way: a bin goes to the end of the bench, anything else is left out.
 */
export function withTidyProps(nav: NavData): NavData {
  const rank = (p: NavProp): number => TIDY.gives.indexOf(p.type);
  const order = nav.props.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i);
  // By square, so that only neighbours are asked.
  const cells = new Map<string, NavProp[]>();
  const clash = (p: NavProp): NavProp | undefined => {
    const [i, j] = [Math.floor(p.x / TIDY.cell), Math.floor(p.z / TIDY.cell)];
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) for (const q of cells.get(`${a},${b}`) ?? []) if (meets(p, q)) return q;
    return undefined;
  };
  const out: (NavProp | null)[] = nav.props.map(() => null);
  for (const { p, i } of order) {
    let at: NavProp | null = p;
    const q = clash(p);
    // (Kiosks stand in rows, touching; whatever has no rank stays whatever it stands in.)
    if (q && rank(p) >= 0) {
      at = null;
      if (p.type === 'bin' && q.type === 'bench') {
        const h = q.h ?? 0;
        const near = (p.x - q.x) * Math.cos(h) + (p.z - q.z) * Math.sin(h) < 0 ? -1 : 1;
        for (const s of [near, -near]) {
          const moved = { ...p, x: q.x + Math.cos(h) * s * TIDY.end, z: q.z + Math.sin(h) * s * TIDY.end };
          if (clash(moved)) continue;
          at = moved;
          break;
        }
      }
    }
    if (!at) continue;
    out[i] = at;
    const key = `${Math.floor(at.x / TIDY.cell)},${Math.floor(at.z / TIDY.cell)}`;
    cells.set(key, [...(cells.get(key) ?? []), at]);
  }
  return { ...nav, props: out.filter((p) => p !== null) };
}

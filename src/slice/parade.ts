import { GFX } from '../config';
import type { Along } from '../map/shopUnits';
export { namesAlong, namesWhere } from '../map/shopRuns';
import { isArcade } from '../map/venues';
import type { ShopSpec } from './shops';

/**
 * GFX-MAP, step 152: the shops along one wall. The map cuts a wall into shops of some 4.5 m and the town into fronts of
 * some 8 m, and a front was built as the one shop that had most of it: the others were seen from far off, and gone near to.
 */
export type Part = Along;

/** The shops to build along a wall of `length` m, end to end; null where it is one shop. */
export function parade(along: readonly Along[], length: number): Part[] | null {
  const { least, whole } = GFX.fronts.parade;
  const bays: Part[] = [];
  for (const u of along) {
    const last = bays[bays.length - 1];
    if (last && last.name === u.name && last.type === u.type) {
      last.to = u.to;
      last.canvas ||= u.canvas;
    } else bays.push({ ...u });
  }
  // One house, whatever its bays are called (but a way through it is a way through it, step 166).
  if (!bays.some((u) => isArcade(u.name)) && bays.some((u) => u.type && whole.includes(u.type))) return null;
  // The end of a shop that is mostly on the next wall is left to that one.
  const out = bays.filter((u) => (u.type || isArcade(u.name)) && u.name && u.to - u.from >= least);
  if (out.length < 2) return null;
  out.forEach((u, i) => {
    const next = out[i + 1];
    if (next) u.to = next.from = (u.to + next.from) / 2;
  });
  out[0]!.from = 0;
  out[out.length - 1]!.to = length;
  return out;
}

/** Step 260: the shops on a front, and the fronts that carry on its wall at either end. */
export interface Boarded {
  /** `says`: a bay of the map that has the shop's name is on this part (step 272). */
  parts: readonly { sign: string; length: number; says?: boolean }[];
  prev?: Boarded | null;
  next?: Boarded | null;
}

/** Step 268: how much (m) is seen of each part of a front with `hidden` behind other houses; 0 with less than `least`, too little for a name. */
export function seenLengths(parts: readonly { from: number; to: number }[], hidden: readonly (readonly [number, number])[], least: number): number[] {
  return parts.map(({ from, to }) => {
    const gone = hidden.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);
    return gone && to - from - gone <= least ? 0 : to - from - gone;
  });
}

/** All the pieces of the shop that is part `i` of `f`, over however many fronts, by length from one end and by whether they say it; and which of them this one is. */
export function runAt(f: Boarded, i: number): { lengths: number[]; says: boolean[]; at: number } {
  const here = f.parts[i]!;
  const { sign } = here;
  const MOST = 40;
  const walk = (way: 1 | -1): Boarded['parts'][number][] => {
    const out: Boarded['parts'][number][] = [];
    let [g, j] = [f, i + way];
    while (out.length < MOST) {
      if (j < 0 || j >= g.parts.length) {
        const o = way > 0 ? g.next : g.prev;
        if (!o || o === f || !o.parts.length) break;
        g = o;
        j = way > 0 ? 0 : o.parts.length - 1;
      }
      if (g.parts[j]!.sign !== sign) break;
      out.push(g.parts[j]!);
      j += way;
    }
    return out;
  };
  const before = walk(-1).reverse();
  const all = [...before, here, ...walk(1)];
  return { lengths: all.map((p) => p.length), says: all.map((p) => !!p.says), at: before.length };
}

/** The shop at the start (0) or the end (1) of a front. */
export function endShop(s: ShopSpec, e: 0 | 1): ShopSpec {
  return s.row ? s.row[e ? s.row.length - 1 : 0]!.shop : s;
}

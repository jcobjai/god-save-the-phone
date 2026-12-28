import { type Pt, simplifyLine } from '../../src/map/geom2d';
import { type Paths, difference, intersect, offsetPolylines, union, withoutScraps } from './clip';

interface Street {
  pts: readonly Pt[];
  /** Its width (m). */
  w: number;
}

const wide = (streets: readonly Street[], more: number, arc: number, square: boolean): Paths => {
  let out: Paths = [];
  for (const w of [...new Set(streets.map((s) => s.w))].sort((a, b) => a - b)) out = union(out, offsetPolylines(streets.filter((s) => s.w === w).map((s) => simplifyLine(s.pts, 0.1)), w / 2 + more, arc, square));
  return out;
};

const key = (p: Pt): string => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

/** How many ways of these streets lead off from each place. */
function ways(streets: readonly Street[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of streets) s.pts.forEach((p, i) => out.set(key(p), (out.get(key(p)) ?? 0) + (i && i < s.pts.length - 1 ? 2 : 1)));
  return out;
}

/** A street cut in two in the middle of its length, each half beginning at its own end. */
function halves(s: Street): [Street, Street] {
  const long = s.pts.map((p, i) => (i ? Math.hypot(p[0] - s.pts[i - 1]![0], p[1] - s.pts[i - 1]![1]) : 0));
  let left = long.reduce((a, b) => a + b, 0) / 2;
  let i = 1;
  while (i < s.pts.length - 1 && left > long[i]!) left -= long[i++]!;
  const [a, b] = [s.pts[i - 1]!, s.pts[i]!];
  const t = long[i] ? left / long[i]! : 0;
  const mid: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return [{ pts: [...s.pts.slice(0, i), mid], w: s.w }, { pts: [...s.pts.slice(i).reverse(), mid], w: s.w }];
}

/**
 * GFX-MAP, step 140: which part of the `road` is laid with setts. A tarred street runs on past the mouth of a setted one, so
 * the setts end in a straight line along it (they had ended in half a disc, out in the middle of it); a tarred alley that
 * runs into a setted street stops at its edge. They go `reach` m past their own street's width where there is road, which is
 * its round corners. Scraps under `least` m2 are not laid.
 */
export function settsOf(setts: readonly Street[], tar: readonly Street[], road: Paths, rule: { reach: number; least: number; arc: number }): Paths {
  const [stone, black] = [ways(setts), ways(tar)];
  const ends = tar.filter((s) => s.pts.length > 1).flatMap(halves);
  const stops = (s: Street): boolean => (stone.get(key(s.pts[0]!)) ?? 0) > 1 && black.get(key(s.pts[0]!)) === 1;
  const through = wide(ends.filter((s) => !stops(s)), 0, rule.arc, true);
  const alleys = difference(wide(ends.filter(stops), 0, rule.arc, true), wide(setts, 0, rule.arc, false));
  return withoutScraps(intersect(difference(wide(setts, rule.reach, rule.arc, false), union(through, alleys)), road), rule.least);
}

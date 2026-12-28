import type { NavShop } from './types';
import { isArcade } from './venues';

/** Ends this near each other (m) meet; walls whose directions have more than this in common are one wall. */
const [MEET, STRAIGHT] = [0.4, 0.97];

/** Which pieces of one shop have its name: the one at the middle, or in a long one about one in every `every` m. */
export function namesAlong(lengths: readonly number[], every: number): boolean[] {
  const whole = lengths.reduce((s, l) => s + l, 0);
  const n = Math.max(1, Math.round(whole / every));
  const out = lengths.map(() => false);
  for (let k = 0; k < n; k++) {
    let left = ((k + 0.5) * whole) / n;
    const i = lengths.findIndex((l) => (left -= l) < 1e-6);
    out[i < 0 ? lengths.length - 1 : i] = true;
  }
  return out;
}

/** Step 272: as many pieces as `namesAlong` has, but each where the bays of the map have the name (`says`), if any seen piece does: the nearest. */
export function namesWhere(lengths: readonly number[], says: readonly boolean[], every: number): boolean[] {
  const mid = namesAlong(lengths, every);
  let free = lengths.flatMap((l, i) => (says[i] && l > 0 ? [i] : []));
  if (!free.length) return mid;
  const out = lengths.map(() => false);
  // Nearest pairs first, so that no pick takes what another stands right beside; and never two side by side.
  let want = mid.flatMap((on, i) => (on ? [i] : []));
  while (want.length && free.length) {
    let best: [number, number] = [want[0]!, free[0]!];
    for (const w of want) for (const f of free) if (Math.abs(w - f) < Math.abs(best[0] - best[1])) best = [w, f];
    out[best[1]] = true;
    free = free.filter((f) => Math.abs(f - best[1]) > 1);
    want = want.filter((w) => w !== best[0]);
  }
  // (One left over goes back to its own place, if that is clear.)
  for (const w of want) if (!out[w] && !out[w - 1] && !out[w + 1]) out[w] = true;
  return out;
}

/**
 * GFX-MAP, step 264: a shop over several bays, or several walls end to end, taken as one shop: which of `shops` says its
 * name (the one at the middle, or in a long one about one in every `every` m), and the awning they all have.
 */
export function oneShop(shops: readonly NavShop[], every: number): { named: boolean; canvas: NavShop[6] }[] {
  const at = new Map<string, number[]>();
  const cell = (x: number, z: number): string => `${Math.floor(x)},${Math.floor(z)}`;
  shops.forEach((s, i) => {
    const key = cell(s[0], s[1]);
    const l = at.get(key);
    if (l) l.push(i);
    else at.set(key, [i]);
  });
  const long = (s: NavShop): number => Math.hypot(s[2] - s[0], s[3] - s[1]) || 1;
  const next = shops.map((s, i) => {
    if (!s[5] || isArcade(s[5])) return -1;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const j of at.get(cell(s[2] + dx, s[3] + dz)) ?? []) {
          const o = shops[j]!;
          if (j === i || o[5] !== s[5] || Math.hypot(o[0] - s[2], o[1] - s[3]) >= MEET) continue;
          if (((o[2] - o[0]) * (s[2] - s[0]) + (o[3] - o[1]) * (s[3] - s[1])) / (long(o) * long(s)) > STRAIGHT) return j;
        }
    return -1;
  });
  const follows = new Set(next.filter((j) => j >= 0));
  const out = shops.map((s) => ({ named: true, canvas: s[6] }));
  shops.forEach((_, i) => {
    if (follows.has(i) || next[i]! < 0) return;
    const run: number[] = [];
    for (let j = i; j >= 0 && !run.includes(j); j = next[j]!) run.push(j);
    const has = namesAlong(run.map((j) => long(shops[j]!)), every);
    // The awning of the first that has its name: with one or without.
    const { canvas } = out[run[has.indexOf(true)]!]!;
    run.forEach((j, q) => (out[j] = { named: has[q]!, canvas }));
  });
  return out;
}

import { STALLS, baysOf, marketRect } from './marketPlan';
import { hash01 } from './geom2d';
import type { NavData, NavProp } from './types';

/**
 * GFX-MAP, step 732: what the market's shops put out under their colonnade: tables, the florist's pails, fruit, postcards, books and
 * records, on the ground the hall has always covered, where nobody rides or walks. They are the pavement's own, drawn as those are.
 */
const BY: Partial<Record<(typeof STALLS)[number][1], string>> = { coffee: 'table', sweets: 'table', deli: 'stand_fruit', gifts: 'stand_cards', toys: 'stand_cards', shelves: 'stand_books', guitars: 'stand_sleeves', beauty: 'stand_blooms' };
/** Half as wide as each is (m). */
export const HALF: Readonly<Record<string, number>> = { table: 0.82, stand_blooms: 0.68, stand_fruit: 0.72, stand_books: 0.64, stand_cards: 0.26, stand_sleeves: 0.7 };
/** How far from the colonnade's edge (m) the middle of each is, clear of the columns and of the way along the shops; how high the floor is. */
export const LINE = 0.98;
const FLOOR = 0.168;
/** Where a bay's door is (of its width), and where what it puts out: clear of that, and of the columns. */
export const doorOf = (bay: number): number => (bay % 2 ? 0.86 : 0.14);
export const spot = (w: number, bay: number): number => w * (bay % 2 ? 0.41 : 0.59);

export function colonnade(nav: Pick<NavData, 'landmarks'>): (NavProp & { bay: number })[] {
  const rect = marketRect(nav);
  if (!rect) return [];
  const { c, u, L, W } = rect;
  const out: (NavProp & { bay: number })[] = [];
  // As `market` in `slice/hall.ts` goes round it: each side from a, along (ax, az), its outside at (-az, ax).
  const sides = [[L / 2, W / 2, 0, -1, W], [L / 2, -W / 2, -1, 0, L], [-L / 2, -W / 2, 0, 1, W], [-L / 2, W / 2, 1, 0, L]] as const;
  sides.forEach(([x0, z0, ax, az, len], part) => {
    let stall = part * 5;
    const { runs, half, bays } = baysOf(len, W, part % 2 === 0);
    for (const from of runs) for (let i = 0; i < bays; i++) {
      const goods = STALLS[stall % STALLS.length]![1];
      const type = BY[goods];
      const n = stall++ + part * 40;
      if (!type || (type !== 'table' && hash01(n, 732) > 0.86)) continue;
      const [t, o] = [from + (i * half) / bays + spot(half / bays, i), -LINE];
      const [x, z, nx, nz] = [x0 + ax * t - az * o, z0 + az * t + ax * o, -az, ax];
      // Its own x is against `u` (the clock is at its east end).
      const [X, Z] = [(a: number, b: number): number => -u[0] * a + u[1] * b, (a: number, b: number): number => -u[1] * a - u[0] * b];
      out.push({ type, x: c[0] + X(x, z), z: c[1] + Z(x, z), y: FLOOR, h: Math.atan2(X(nx, nz), -Z(nx, nz)), day: true, bay: i });
    }
  });
  return out;
}

export const withColonnade = (nav: NavData): NavData => ({ ...nav, props: [...nav.props, ...colonnade(nav).map(({ bay: _, ...p }) => p)] });

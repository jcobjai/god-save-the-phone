import { GFX } from '../config';
import type { NavData, XZ } from './types';

/** Sheets of ply along `L` metres of hoarding, and where along it (from its middle) its lamps stand: over every other joint. */
export const sheetsOf = (L: number): number => Math.max(3, Math.round(L / 2.44));
export function lampsAlong(L: number): number[] {
  const n = sheetsOf(L);
  return Array.from({ length: Math.floor(n / 2) }, (_, i) => -L / 2 + ((2 * i + 1) * L) / n);
}

/** GFX-MAP, step 541: the lamps along the tops of the hoardings, where each throws its light: a building site was a black wall by night. */
export function siteLamps(nav: Pick<NavData, 'sites'>): XZ[] {
  const out = GFX.site.lamps.out;
  return (nav.sites ?? []).flatMap((s) =>
    [0, 1, 2, 3].flatMap((side) => {
      const [c, q] = [Math.cos((side * Math.PI) / 2), Math.sin((side * Math.PI) / 2)];
      const [mx, mz] = [side === 1 ? s.w / 2 : side === 3 ? -s.w / 2 : 0, side === 0 ? s.d / 2 : side === 2 ? -s.d / 2 : 0];
      return lampsAlong(side % 2 ? s.d : s.w).map((x): XZ => {
        const [a, b] = [mx + x * c + out * q, mz - x * q + out * c];
        return [s.x + s.u[0] * a - s.u[1] * b, s.z + s.u[1] * a + s.u[0] * b];
      });
    }),
  );
}

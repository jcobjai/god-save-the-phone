import { AERIALS } from '../config';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/** GFX-MAP, step 477: television aerials, strapped to the chimneys (`front.ts`). */
type XZ = readonly [number, number];

/** What the chimney at (x, z) has: how tall its mast is (m), how many rods across, how far (radians) somebody has knocked it off. */
export function aerialOf(x: number, z: number): { mast: number; rods: number; off: number } | null {
  const roll = (salt: number): number => hash01(Math.round(x * 10) + salt * 101, Math.round(z * 10) - salt * 57);
  const A = AERIALS;
  return roll(1) < A.share ? { mast: A.mast[0] + roll(2) * (A.mast[1] - A.mast[0]), rods: 5 + Math.floor(roll(3) * 5), off: (roll(4) - 0.5) * A.off } : null;
}

/** Where all of them look (the one mast that sends to them), in the frame of a house whose front goes from a to b. */
export function pointing(a: XZ, b: XZ): [number, number] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const [dx, dz] = [Math.sin(AERIALS.towards), -Math.cos(AERIALS.towards)];
  return [dx * ux + dz * uz, dz * ux - dx * uz];
}

const METAL = 0x9a9ea2;

/** On the stack whose middle is (x, z) in the front's frame, from `y` near its top. */
export function rooftop(k: Kit, x: number, y: number, z: number, a: XZ, b: XZ): void {
  const has = aerialOf(a[0] + x, a[1] + b[0] * 0.37 + z);
  if (!has) return;
  const [dx, dz] = pointing(a, b);
  const { mast, rods, off } = has;
  // Strapped to the stack's end, clear of the pots.
  const X = x + 0.62;
  const top = y + mast;
  // Along the boom, by however much a gale or a pigeon has moved it.
  const [c, s] = [Math.cos(off), Math.sin(off)];
  const [fx, fz] = [dx * c - dz * s, dx * s + dz * c];
  const on = (d: number, side: number, up: number): [number, number, number] => [X + fx * d - fz * side, top + up, z + fz * d + fx * side];
  const make = (thick: number, few: number): void => {
    k.rod('chrome', [X, y, z], [X, top + 0.08, z], 0.02 * thick, METAL, 4);
    k.rod('chrome', on(-0.35, 0, 0), on(0.85, 0, 0), 0.013 * thick, METAL, 4);
    // A grid behind, then rods, each a little shorter than the one before.
    for (const u of [-0.13, 0.13]) k.rod('chrome', on(-0.35, -0.24, u), on(-0.35, 0.24, u), 0.009 * thick, METAL, 4);
    for (let i = 0; i < rods; i += few) k.rod('chrome', on(-0.15 + (i / (rods - 1)) * 0.97, -0.21 + i * 0.011, 0), on(-0.15 + (i / (rods - 1)) * 0.97, 0.21 - i * 0.011, 0), 0.008 * thick, METAL, 4);
  };
  k.fine(() => make(1, 1));
  k.afar(() => make(1.5, 2));
}

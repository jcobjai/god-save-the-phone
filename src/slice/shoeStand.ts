import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 659: what a pair of shoes stands on in the window. They were drums of red, yellow and blue in every one of
 * the shops, a dozen to a window. Now a shop has one kind and its own two colours: a turned pedestal with gilt rings, a
 * pile of round cushions, or a cube on a cube, each lit from the street side.
 */
const GILT = 0xd0a648;
/** The two colours of a shop's stands. */
export const STANDS: readonly (readonly [number, number])[] = [
  [0xf0e4d0, 0x8a3a3a], [0xe6ddd2, 0x3f6068], [0xe8b9a8, 0x7a3a52], [0xbfd0c4, 0x40584c], [0xe9d7a4, 0x6a4a34], [0xcfc6dc, 0x4c4470],
];

/** Rings of (radius, height, colour, how light), ten-sided, each side lit by which way it faces. */
function turnedLit(o: Faces, x: number, z: number, rings: readonly (readonly [number, number, number, number])[], n = 10): void {
  const by = (i: number): number => 0.74 + 0.3 * Math.max(0, Math.sin((i / n) * Math.PI * 2 + 0.5));
  for (let j = 1; j < rings.length; j++) {
    const [[r0, y0, , b0], [r1, y1, c, b1]] = [rings[j - 1]!, rings[j]!];
    const flat = Math.abs(y1 - y0) < 0.002;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      const at = (t: number, r: number, y: number): number[] => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
      const [p, q] = [flat ? 1 : by(i), flat ? 1 : by(i + 1)];
      if (r0 > 0) o.tri(at(a, r0, y0), at(b, r0, y0), at(a, r1, y1), col(c, b0 * p), col(c, b0 * q), col(c, b1 * p));
      if (r1 > 0) o.tri(at(b, r0, y0), at(b, r1, y1), at(a, r1, y1), col(c, b0 * q), col(c, b1 * q), col(c, b1 * p));
    }
  }
}

/** A stand `h` high at (x, z); `look` is the shop's, `n` which of its stands. */
export function shoeStand(k: Kit, x: number, z: number, h: number, look: number, n: number): void {
  const [pale, deep] = STANDS[look % STANDS.length]!;
  const [one, two] = n % 3 === 1 ? [deep, pale] : [pale, deep];
  k.afar(() => k.tube('shop', x, 0, z, 0.19, 0.19, h, one, 10));
  k.fine(() => {
    const o = new Faces();
    const kind = Math.floor(look / STANDS.length) % 3;
    if (kind === 0) {
      turnedLit(o, x, z, [[0.2, 0, one, 0.55], [0.2, 0.045, one, 0.85], [0.135, 0.09, one, 0.8], [0.12, h - 0.1, one, 1], [0.2, h - 0.045, one, 0.8], [0.205, h, GILT, 1.05], [0, h, one, 1.08]]);
    } else if (kind === 1) {
      // Cushions, the lower the wider, colour about.
      const m = Math.max(2, Math.round(h / 0.17));
      const each = h / m;
      for (let i = 0; i < m; i++) {
        const [r, c] = [0.205 - 0.012 * (i % 2), i % 2 ? two : one];
        turnedLit(o, x, z, [[r * 0.9, i * each, c, 0.5], [r, (i + 0.5) * each, c, 0.95], [r * 0.93, (i + 1) * each - 0.001, c, 1.02], ...(i === m - 1 ? [[0, (i + 1) * each, c, 1.08] as const] : [])], 9);
      }
    } else {
      // A cube, and another turned upon it.
      for (const [y0, y1, r, turn, c] of [[0, h * 0.55, 0.26, 0.5, two], [h * 0.55, h, 0.235, 1.05, one]] as const) {
        const at = (i: number, y: number): number[] => [x + Math.cos(turn + (i * Math.PI) / 2) * r, y, z + Math.sin(turn + (i * Math.PI) / 2) * r];
        for (let i = 0; i < 4; i++) {
          const lit = 0.72 + 0.34 * Math.max(0, Math.sin(turn + ((i + 0.5) * Math.PI) / 2));
          o.tri(at(i, y0), at(i + 1, y0), at(i + 1, y1), col(c, lit * 0.8), col(c, lit * 0.8), col(c, lit));
          o.tri(at(i, y0), at(i + 1, y1), at(i, y1), col(c, lit * 0.8), col(c, lit), col(c, lit));
        }
        o.tri(at(0, y1), at(1, y1), at(2, y1), col(c, 1.08));
        o.tri(at(0, y1), at(2, y1), at(3, y1), col(c, 1.08));
      }
    }
    o.put(k);
  });
}

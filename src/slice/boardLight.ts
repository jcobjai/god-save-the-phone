import { GFX } from '../config';

/**
 * GFX-MAP, step 519: how a shop's board is lit by the lamps on swan necks over it. It glowed all over alike, a tube behind a
 * plastic sheet. Its picture is shared with thirty others (`signBook.ts`), so where a board's lamps are rides on its corners,
 * in the colour nobody else uses there: how many lamps along (from the first), how far up, how far apart they are.
 */
const LAMPS = 16;
const HIGH = 1;
const APART = 8;

/** The three numbers for a corner `n` lamps along, `y` m up a board whose lamps are `apart` m from each other; `shuts` (step 522): they go off with the shop. */
export const marked = (n: number, y: number, apart: number, shuts = false): [number, number, number] => [(n + 1) / LAMPS, y / HIGH, (Math.min(1, apart / APART)) * 0.45 + (shuts ? 0.475 : 0)];
/** Step 522: how far the lamps are lit over the shops that shut (`shutterDown`). */
export const shopLamps = { value: 1 };

/** And back again; null: a board without lamps (white). */
export function marksOf(c: readonly number[]): { x: number; y: number; apart: number; shuts: boolean } | null {
  if (c[2]! > 0.95) return null;
  const shuts = c[2]! > 0.4625;
  const apart = ((c[2]! - (shuts ? 0.475 : 0)) / 0.45) * APART;
  return { x: (c[0]! * LAMPS - 1) * apart, y: c[1]! * HIGH, apart, shuts };
}

/** How bright a board is `x` m along from a lamp and `y` m up it, its lamps `apart` m from each other. */
export function boardLight(x: number, y: number, apart: number): number {
  const U = GFX.signs.under;
  const near = x - Math.floor(x / apart + 0.5) * apart;
  const down = U.high + U.over - y;
  let sum = 0;
  for (const i of [-1, 0, 1]) sum += U.out / ((near + i * apart) ** 2 + down * down + U.out * U.out) ** 1.5;
  return U.least + U.power * sum;
}

const f = (v: number): string => v.toFixed(5);

/** The same sum for the picture. */
export const BOARD_LIGHT_GLSL = /* glsl */ `
uniform float uShopLamps;
vec3 boardLight( vec3 marks ) {
  if ( marks.z > 0.95 ) return vec3( 1.0 );
  float shuts = step( 0.4625, marks.z );
  float apart = max( ( marks.z - 0.475 * shuts ) * ${f(APART / 0.45)}, 0.1 );
  float n = marks.x * ${f(LAMPS)} - 1.0;
  float near = ( n - floor( n + 0.5 ) ) * apart;
  float down = ${f(GFX.signs.under.high + GFX.signs.under.over)} - marks.y * ${f(HIGH)};
  float sum = 0.0;
  for ( int i = -1; i <= 1; i ++ ) {
    float d = near + float( i ) * apart;
    float q = d * d + down * down + ${f(GFX.signs.under.out ** 2)};
    sum += ${f(GFX.signs.under.out)} / ( q * sqrt( q ) );
  }
  return vec3( ${GFX.signs.under.warm.map(f).join(', ')} ) * ( ${f(GFX.signs.under.least)} + ${f(GFX.signs.under.power)} * sum ) * mix( 1.0, uShopLamps, shuts );
}`;

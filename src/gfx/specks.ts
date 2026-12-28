import { GFX } from '../config';

/**
 * GFX-MAP, step 515: contact shade is worked out small (`GFX.ao.part`), so a thing thinner than one of its pixels is found by some
 * of them and missed by those between: beads. Shade is kept only where it goes on to two sides: no darker than the lightest of a
 * pair across from each other, for the darkest such pair of four. A line, an edge and a corner have one; a bead has none.
 */
const R = GFX.ao.bead;
const D = R * Math.SQRT1_2;
const PAIRS = [[R, 0], [0, R], [D, D], [D, -D]] as const;

/** The shader's sums, for tests: `at` the shade at (x, y), in its own pixels. */
export function cleared(at: (x: number, y: number) => number, x: number, y: number): number {
  return Math.max(at(x, y), Math.min(...PAIRS.map(([a, b]) => Math.max(at(x + a, y + b), at(x - a, y - b)))));
}

/** `shadeAt(uv)`: the contact shade there, without beads. Needs `tAo`. */
export const SPECKS_GLSL = /* glsl */ `
float shadeAt(vec2 uv) {
  vec2 px = 1.0 / vec2(textureSize(tAo, 0));
  float least = 1.0;
${PAIRS.map(([a, b]) => `  { vec2 d = vec2(${a.toFixed(4)}, ${b.toFixed(4)}) * px; least = min(least, max(texture2D(tAo, uv + d).r, texture2D(tAo, uv - d).r)); }`).join('\n')}
  return max(texture2D(tAo, uv).r, least);
}
`;

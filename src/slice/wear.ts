import { GFX } from '../config';
import { gfxNoise } from '../render/look';

/**
 * GFX-MAP, step 147: every wall was as clean as the day it was built. Rain runs down it and leaves dark marks, longer in some
 * places than in others; it is not one even colour from end to end; and the street splashes its foot. Worked out from where in
 * the world a point is, so it goes on over quoins and bands and never repeats. `WALL_WEAR_GLSL` is the same for the shader.
 */
const W = GFX.wallWear;
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of its light the wall has lost at a point of the world (m), 0 to 1. */
export function wallWear(x: number, y: number, z: number): number {
  const runs = gfxNoise(x / W.run[0], z / W.run[0]) * 0.6 + gfxNoise(x / W.run[1] + 17, z / W.run[1] + 17) * 0.4;
  const patch = (wide: number, tall: number): number => (gfxNoise(x / wide, y / tall) + gfxNoise(z / wide + 31, y / tall)) * 0.5;
  const streak = smooth(0.42, 0.78, runs) * smooth(0.3, 0.7, patch(1.7, 2.6));
  const foot = 1 - smooth(0.1, W.foot, y + (runs - 0.5) * 0.7);
  return streak * W.streak + smooth(0.35, 0.75, patch(3.7, 2.1)) * W.blotch + foot * W.splash;
}

const n = (v: number): string => v.toFixed(3);
/** For a fragment shader: `wallWear(p)`. Needs `gfxNoise`. Runs finer than a pixel are left out. */
export const WALL_WEAR_GLSL = /* glsl */ `
float wallPatch(vec3 p, float wide, float tall) { return (gfxNoise(vec2(p.x / wide, p.y / tall)) + gfxNoise(vec2(p.z / wide + 31.0, p.y / tall))) * 0.5; }
float wallWear(vec3 p) {
  float px = length(fwidth(p.xz));
  float runs = mix(0.5, gfxNoise(p.xz / ${n(W.run[0])}), 1.0 - smoothstep(0.15, 0.4, px)) * 0.6 + mix(0.5, gfxNoise(p.xz / ${n(W.run[1])} + 17.0), 1.0 - smoothstep(0.04, 0.1, px)) * 0.4;
  float streak = smoothstep(0.42, 0.78, runs) * smoothstep(0.3, 0.7, wallPatch(p, 1.7, 2.6));
  float foot = 1.0 - smoothstep(0.1, ${n(W.foot)}, p.y + (runs - 0.5) * 0.7);
  return streak * ${n(W.streak)} + smoothstep(0.35, 0.75, wallPatch(p, 3.7, 2.1)) * ${n(W.blotch)} + foot * ${n(W.splash)};
}
`;

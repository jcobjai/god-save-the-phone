import type * as THREE from 'three';
import { GFX } from '../config';
import { dissolveTime } from '../render/dissolve';
import { STRIPED_BLOWN } from './stripes';
import { STEP, TURN } from './turn';
export { TURN, turnedAt } from './turn';

/**
 * GFX-MAP, step 114: a sign on its hooks in the wind. It is drawn with every other plain surface (`merge.ts`), on the layer
 * that has no picture, so its UVs are free to say how it swings: which way (rad: along the wall) and how far under the hooks
 * a point is (m); `aSurf.w` of 2 says that they do. The shader does the rest, on the clock the town's fades run by.
 *
 * One sum, in words the shader and the tests both read: the angle (rad) of a sign out of step by `w`, at `t` seconds.
 */
export const SWING = GFX.hung.swing;
const n = (v: number): string => v.toFixed(4);
const SUM = `${n(SWING.most)} * sin(t * ${n(SWING.rate)} + w) * (0.55 + 0.45 * sin(t * ${n(SWING.gust)} + w * 1.7))`;

/** Step 128: the loose edge of an awning (`aSurf.w` of 3), which blows further and in a wave. */
export const CLOTH = GFX.hung.cloth;
const FLAP = `${n(CLOTH.most)} * sin(t * ${n(CLOTH.rate)} + w * ${n(CLOTH.wave)}) * (0.55 + 0.45 * sin(t * ${n(SWING.gust)} + w * 1.7))`;
/** Both sums of `w` and `t`, for tests to work out. */
export const SWING_SUMS = { sign: SUM, cloth: FLAP };

/** For the vertex shader, after `begin_vertex`; `uSwingTime` is the clock. */
export const SWING_VERTEX = `
if (aSurf.w > 3.5) {
  float part = floor(uv.x / 8.0);
  float way = uv.x - part * 8.0;
  float a = part * ${STEP.toFixed(8)};
  float b = a + mod(uSwingTime * (uv.y < 0.0 ? ${n(TURN.fast)} : ${n(TURN.slow)}), 6.2831853);
  vec2 d = abs(uv.y) * (vec2(cos(b), sin(b)) - vec2(cos(a), sin(a)));
  transformed.xz += vec2(cos(way), sin(way)) * d.x;
  transformed.y += d.y;
} else if (aSurf.w > 1.5) {
  float t = uSwingTime;
  float w = position.x * 0.31 + position.z * 0.17;
  float a = aSurf.w > 2.5 ? ${FLAP} : ${SUM};
  vec2 h = aSurf.w > 2.7 && aSurf.w < 2.8 ? ${STRIPED_BLOWN('uv')} : uv;
  transformed.xz += vec2(cos(h.x), sin(h.x)) * sin(a) * h.y;
  transformed.y += (1.0 - cos(a)) * h.y;
}`;

/**
 * Step 199: a material that swings (2) or blows (3) where it is drawn by itself, not merged into a block of street: a play
 * area, a landmark. There is no `aSurf` there, and everything made of it moves.
 */
export function swings(material: THREE.Material, kind: 2 | 2.75 | 3 | 4): void {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uSwingTime = dissolveTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwingTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>${SWING_VERTEX.replaceAll('aSurf.w', kind.toFixed(2))}`);
  };
  material.customProgramCacheKey = () => `${key.call(material)}-swing${kind}`;
}

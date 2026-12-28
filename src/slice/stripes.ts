import * as THREE from 'three';
import { GFX } from '../config';

/**
 * GFX-MAP, step 510: striped cloth goes over into the mean of its two colours where its stripes are too thin for the pixels
 * they are seen by (an awning down the street boiled like snow). Its layer has no picture, so its UVs say it: u is which way
 * it blows (rad, `swing.ts`; 0 if it does not) and 8 for every sixth of a stripe along (`PARTS`), v how far under its bar (m) and, whole, the
 * colour of the stripe next to it (4 bits each, as on the screen). `aSurf.w` is 1.25, or 2.75 for an edge that blows.
 */
export const STRIPED = { still: 1.25, blown: 2.75 } as const;
/** Off a whole number, so that nothing falls on the wrong side of it. */
const OFF = 0.25;
const S = GFX.stripes;
/** Parts of a stripe a corner can stand at: the round of its scallop has six. */
export const PARTS = 6;

/** The UV of a corner `along` stripes from the start, of a stripe beside one of `color`. */
export function stripeUv(along: number, color: number): readonly [number, number] {
  const q = [16, 8, 0].map((s) => Math.round(((color >> s) & 255) / 17));
  return [Math.round(along * PARTS) * 8, q[0]! * 256 + q[1]! * 16 + q[2]! + OFF];
}

export const readStripe = (u: number, v: number): { along: number; way: number; down: number; code: number } => {
  const part = Math.floor((u + 4) / 8);
  const code = Math.floor(v);
  return { along: part / PARTS, way: u - part * 8, down: v - code - OFF, code };
};

export const partnerOf = (code: number): THREE.Color => new THREE.Color().setRGB((code >> 8) / 15, ((code >> 4) & 15) / 15, (code & 15) / 15, THREE.SRGBColorSpace);

/** What `swing.ts` reads of the UV of an edge: which way, how far down. */
export const STRIPED_BLOWN = (uv: string): string => `vec2(${uv}.x - 8.0 * floor((${uv}.x + 4.0) / 8.0), fract(${uv}.y) - ${OFF.toFixed(2)})`;

export const STRIPES_VERTEX = `\nvStripe = vec2(floor((uv.x + 4.0) / 8.0) / ${PARTS.toFixed(1)}, floor(uv.y));`;

/** After `color_fragment` of `surf`. */
export const STRIPES_FRAGMENT = `
float stripeWide = fwidth(vStripe.x);
if ((vSurf.w > 1.2 && vSurf.w < 1.3) || (vSurf.w > 2.7 && vSurf.w < 2.8)) {
  float code = floor(vStripe.y + 0.5);
  vec3 next = vec3(floor(code / 256.0), mod(floor(code / 16.0), 16.0), mod(code, 16.0)) / 15.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, 0.5 * (diffuseColor.rgb + pow(next, vec3(2.2)) * ${S.shade.toFixed(3)}), smoothstep(${S.from.toFixed(3)}, ${S.gone.toFixed(3)}, stripeWide));
}`;

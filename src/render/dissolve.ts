import * as THREE from 'three';
import { DISSOLVE } from '../config';

/**
 * FB-1210-1: one model giving way to another a pixel at a time instead of in one frame. Each pixel has a fixed threshold in
 * [0, 1) (a screen-space noise); a model fading in keeps the pixels below its amount, the one fading out keeps the rest, so
 * the two together cover the screen exactly once: nothing doubles up and nothing shows through.
 *
 * Per vertex, `aDissolve` = (start, way, from, to):
 * - start, way: by time. way +1 comes in over `DISSOLVE.town` seconds from `start`, -1 goes; 0 is neither.
 *   With way 0, start 1: it melts away right at the lens (`DISSOLVE.lens`), as `LENS_CLEAR`.
 * - from, to: by distance. Beyond `from` metres from the lens it gives way, gone by `to` (to = 0: never).
 * A mesh without the attribute reads (0, 0, 0, 0) and is drawn as before.
 */

/** Seconds on the clock the town's fades are timed by (shared by every patched material). */
export const dissolveTime = { value: 0 };

/** The same threshold in every shader that takes part, so two models' pixels are complementary. (Step 579: a material may be patched twice.) */
export const DISSOLVE_HASH = /* glsl */ `
#ifndef DISSOLVE_HASH
#define DISSOLVE_HASH
float dissolveHash() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
#endif
`;

const VERT_PARS = /* glsl */ `
attribute vec4 aDissolve;
varying vec4 vDissolve;
varying float vDissolveDist;
`;
const VERT_MAIN = /* glsl */ `
vDissolve = aDissolve;
vDissolveDist = length(mvPosition.xyz);
`;
const FRAG_PARS = /* glsl */ `
uniform float uDissolveTime;
varying vec4 vDissolve;
varying float vDissolveDist;
${DISSOLVE_HASH}
`;
/** `always`: every mesh of the material melts at the lens, whatever its `aDissolve` says (`userData.lensClear`). */
const fragMain = (always: boolean): string => /* glsl */ `
{
  float dh = dissolveHash();
  if (vDissolve.y != 0.0) {
    float df = clamp((uDissolveTime - vDissolve.x) / ${DISSOLVE.town.toFixed(3)}, 0.0, 1.0);
    if (vDissolve.y > 0.0 ? dh >= df : dh < df) discard;
  }
  if (${always ? 'true' : 'vDissolve.y == 0.0 && vDissolve.x > 0.5'} && dh >= smoothstep(${DISSOLVE.lens.gone.toFixed(2)}, ${DISSOLVE.lens.whole.toFixed(2)}, vDissolveDist)) discard;
  if (vDissolve.w > 0.0 && dh < smoothstep(vDissolve.z, vDissolve.w, vDissolveDist)) discard;
}
`;

const patched = new WeakSet<THREE.Material>();
const KINDS = [THREE.MeshBasicMaterial, THREE.MeshLambertMaterial, THREE.MeshPhongMaterial, THREE.MeshStandardMaterial];

/** `start` of an `aDissolve` whose way is 0: gone where it stands right before the lens. */
export const LENS_CLEAR = 1;

/** Let this material take part (once; any patch already on it is kept). Stock mesh materials only; others are left alone. */
export function dissolvable(material: THREE.Material): void {
  if (patched.has(material) || !KINDS.some((k) => material instanceof k)) return;
  patched.add(material);
  const always = material.userData.lensClear === true;
  const before = material.onBeforeCompile;
  // Taken now: Three's default key is the patch's own source, which would make every patched material look alike.
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uDissolveTime = dissolveTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fragMain(always)}`);
  };
  material.customProgramCacheKey = () => `${key}|dissolve${always ? '|lens' : ''}`;
  // Meshes without the attribute: drawn whole.
  (material as THREE.Material & { defaultAttributeValues?: Record<string, number[]> }).defaultAttributeValues = { ...((material as { defaultAttributeValues?: Record<string, number[]> }).defaultAttributeValues ?? {}), aDissolve: [0, 0, 0, 0] };
  material.needsUpdate = true;
}

/**
 * GFX-FRONTS: the same geometry with one dissolve value for the whole of it instead of one per vertex, so `setDissolve` on
 * it writes four numbers, not four per vertex (a rebuilt cell of the town is millions of vertices, and changes form as the
 * camera comes and goes). The attributes are moved, not copied; `g` is spent.
 */
export function dissolveWhole(g: THREE.BufferGeometry): THREE.InstancedBufferGeometry {
  const out = new THREE.InstancedBufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) if (name !== 'aDissolve') out.setAttribute(name, a);
  out.setIndex(g.index);
  out.boundingBox = g.boundingBox;
  out.boundingSphere = g.boundingSphere;
  out.instanceCount = 1;
  out.setAttribute('aDissolve', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  return out;
}

/** Set every vertex of `g` to (start, way, from, to). */
export function setDissolve(g: THREE.BufferGeometry, start: number, way: number, from = 0, to = 0): void {
  const n = g.getAttribute('position').count;
  let a = g.getAttribute('aDissolve') as THREE.BufferAttribute | undefined;
  if (a instanceof THREE.InstancedBufferAttribute) {
    a.setXYZW(0, start, way, from, to);
    a.needsUpdate = true;
    return;
  }
  if (!a || a.count !== n) {
    a = new THREE.BufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('aDissolve', a);
  }
  const arr = a.array as Float32Array;
  for (let i = 0; i < n; i++) arr.set([start, way, from, to], i * 4);
  a.needsUpdate = true;
}

import * as THREE from 'three';
import { GFX } from '../config';
import { dissolveTime } from './dissolve';

/**
 * GFX-MAP, step 93: a tree's leaves in a light wind. The whole crown leans and comes back, more the higher up, and every
 * leaf trembles a little on its own. Done in the vertex shader on the clock the town's fades run by, so it costs the
 * processor nothing. Instanced meshes only: each tree is out of step with the next by where it stands.
 *
 * One sum, in words the shader and the tests both read: metres downwind for a point (x, y, z) of the model, of a tree
 * standing at `w`, at `t` seconds.
 */
const W = GFX.tree.wind;
const n = (v: number): string => v.toFixed(4);
const SUM =
  `${n(W.lean)} * h * h * (sin(t * ${n(W.slow)} + w) + 0.4 * sin(t * ${n(W.slow * 2.6)} + w * 1.7)) + ` +
  // (A hedge in a trough, step 254, is stiffer than a leaf on a bough.)
  `${n(W.tremble)} * clamp(0.3 * y, 0.0, 1.0) * sin(t * ${n(W.quick)} + x * 5.3 + y * 3.1 + z * 4.7 + w)`;
const HIGH = `(y - ${n(GFX.tree.clear)}) / ${n(GFX.tree.trunk + GFX.tree.crown - GFX.tree.clear)}`;

/** The sum of `h`, `x`, `y`, `z`, `w` and `t`, and `h` of `y`: for tests to work out. */
export const SWAY_SUMS = { downwind: SUM, high: `clamp(${HIGH}, 0.0, 1.0)` };

const done = new WeakSet<THREE.Material>();

/** Let what is drawn with this material move in the wind (once; any patch already on it is kept). */
export function swayable(material: THREE.Material): void {
  if (done.has(material)) return;
  done.add(material);
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uSwayTime = dissolveTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uSwayTime;\nfloat swayOf(float x, float y, float z, float w, float t) { float h = clamp(${HIGH}, 0.0, 1.0); return ${SUM}; }`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
        {
          // One wind for every tree, whichever way each is turned.
          vec3 downwind = vec3(${n(Math.sin(W.way))}, 0.0, ${n(Math.cos(W.way))}) * mat3(instanceMatrix);
          transformed += normalize(downwind) * swayOf(position.x, position.y, position.z, instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17, uSwayTime);
        }
        #endif`,
      );
  };
  material.customProgramCacheKey = () => `${key}|sway`;
  material.needsUpdate = true;
}

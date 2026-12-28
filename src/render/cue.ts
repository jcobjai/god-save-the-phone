import * as THREE from 'three';
import { applyLook } from './look';

/** GFX-MAP, step 182: a cut stone, one high and one wide: a point above and below, a belt of eight sides, and a ring of facets each way. */
export function cueGem(): THREE.BufferGeometry {
  const sides = 8;
  const ring = (y: number, r: number, turn: number): THREE.Vector3[] =>
    Array.from({ length: sides }, (_, i) => new THREE.Vector3(Math.cos(((i + turn) / sides) * Math.PI * 2) * r, y, Math.sin(((i + turn) / sides) * Math.PI * 2) * r));
  const top = new THREE.Vector3(0, 0.5, 0);
  const foot = new THREE.Vector3(0, -0.5, 0);
  const [high, belt, low] = [ring(0.3, 0.27, 0.5), ring(0.06, 0.5, 0), ring(-0.2, 0.31, 0.5)];
  const pos: number[] = [];
  const mid = new THREE.Vector3();
  const [e, f] = [new THREE.Vector3(), new THREE.Vector3()];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    mid.copy(a).add(b).add(c);
    const out = e.copy(b).sub(a).cross(f.copy(c).sub(a)).dot(mid) > 0;
    for (const v of out ? [a, b, c] : [a, c, b]) pos.push(v.x, v.y, v.z);
  };
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    tri(top, high[i]!, high[n]!);
    tri(foot, low[i]!, low[n]!);
    for (const r of [high, low]) {
      tri(r[i]!, belt[i]!, belt[n]!);
      tri(r[i]!, r[n]!, belt[n]!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/** Lit by itself: each facet as bright as it faces the eye's light, a white glint on the one that catches it, and its colour deep at the middle. */
export function cueStone(): THREE.MeshBasicMaterial {
  const m = applyLook(new THREE.MeshBasicMaterial({ fog: false }));
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;').replace('#include <project_vertex>', '#include <project_vertex>\nvStone = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;').replace(
      '#include <opaque_fragment>',
      `vec3 facet = normalize(cross(dFdx(vStone), dFdy(vStone)));
float lit = dot(facet, normalize(vec3(-0.45, 0.75, 0.5)));
outgoingLight = outgoingLight * (0.62 + 0.5 * max(lit, 0.0) + 0.22 * max(-facet.y, 0.0)) + vec3(0.75) * smoothstep(0.86, 0.98, lit);
#include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `${key}-stone`;
  return m;
}

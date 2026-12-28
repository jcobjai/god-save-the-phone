import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * GFX-MAP, step 635: a ride is made of a dozen plain finishes (chrome, rubber, leather, alloy…), and each was a draw of its
 * own in every pass. This one material stands for them all: roughness, metalness and how much of the street it reflects are
 * numbers at each corner (`aFinish`), its colour goes into the corner's own.
 */
export function finishMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  m.name = 'finish';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFinish;\nvarying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = aFinish;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFinish;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('* envMapIntensity', '* envMapIntensity * vFinish.z'));
  };
  m.customProgramCacheKey = () => 'slice-finish';
  return m;
}

const plain = (m: THREE.Material): m is THREE.MeshStandardMaterial =>
  m.type === 'MeshStandardMaterial' && m instanceof THREE.MeshStandardMaterial && !m.transparent && !m.map && !m.normalMap && !m.roughnessMap && !m.alphaTest && !m.polygonOffset && m.emissive.getHex() === 0;

/** Joins what under `g` is of a plain finish into one mesh. `own`: materials that must stay as they are (paint that changes, lamps that light). */
export function joinFinishes(g: THREE.Group, finish: THREE.Material, own: ReadonlySet<THREE.Material>): void {
  const lot = g.children.filter((o): o is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> => o instanceof THREE.Mesh && !own.has(o.material as THREE.Material) && plain(o.material as THREE.Material));
  if (!lot.length) return;
  const parts = lot.map((o) => {
    const { color, roughness, metalness, envMapIntensity, vertexColors } = o.material;
    const from = o.geometry;
    const to = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) to.setAttribute(k, from.getAttribute(k));
    const n = from.getAttribute('position').count;
    const was = from.getAttribute('color');
    const c = new Float32Array(n * 3);
    const f = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const w = vertexColors && was ? [was.getX(i), was.getY(i), was.getZ(i)] : [1, 1, 1];
      c.set([w[0]! * color.r, w[1]! * color.g, w[2]! * color.b], i * 3);
      f.set([roughness, metalness, envMapIntensity], i * 3);
    }
    to.setAttribute('color', new THREE.BufferAttribute(c, 3));
    to.setAttribute('aFinish', new THREE.BufferAttribute(f, 3));
    return to;
  });
  const joined = mergeGeometries(parts);
  if (!joined) throw new Error('finishes: cannot join');
  joined.computeBoundingSphere();
  const mesh = new THREE.Mesh(joined, finish);
  mesh.name = 'slice_finish';
  mesh.castShadow = lot.some((o) => o.castShadow);
  mesh.receiveShadow = true;
  g.remove(...lot);
  for (const o of lot) o.geometry.dispose();
  g.add(mesh);
}

import * as THREE from 'three';
import { GFX } from '../config';
import { breathe, rest } from '../core/breathe';
import { dissolveWhole } from '../render/dissolve';
import { Kit, type Packed } from '../slice/kit';
import type { MergePlan } from '../slice/merge';
import { slim } from '../slice/slim';

/**
 * GFX-MAP, step 13: a shader is made the first time something that needs it is drawn, and that takes 15 to 75 ms: the
 * first car, the first shop sign, the first street block of a kind each cost a frame while riding. Behind the loading
 * screen everything there is gets drawn once, whether or not it is shown or in view, so they are all made by then.
 */

/**
 * One small piece of every street material, built as a street block builds it (`Kit.meshes`, then one dissolve a mesh). Not of
 * what `plan` has drawn with another (step 202): its own pictures went to the graphics card for this, and were never read again.
 */
export function swatches(materials: ReadonlyMap<string, THREE.Material>, plan?: MergePlan): THREE.Group {
  const packed: Packed[] = [];
  for (const name of materials.keys()) {
    if (plan?.has(name)) continue;
    packed.push({
      name,
      position: new Float32Array([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0]),
      normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      uv: new Float32Array(6),
      color: new Float32Array(9).fill(1),
      surf: null,
      sphere: [0, 0, 0, 0.001],
    });
  }
  const g = Kit.meshes(packed.map(slim), materials, true);
  for (const o of g.children as THREE.Mesh[]) o.geometry = dissolveWhole(o.geometry);
  return g;
}

/**
 * Draw `frames` frames with everything under `root` shown and nothing left out for being out of view. `before` is the
 * frame's own setting up, which runs first: what it decides is put back after the frame is drawn, so whatever it sets
 * once and then leaves stays set. Lights and what hangs from them are left alone: how many are lit is part of every shader.
 */
export async function warm(root: THREE.Object3D, frames: number, draw: () => void, before: () => void = () => {}): Promise<void> {
  const was: [THREE.Object3D, boolean, boolean][] = [];
  const open = (o: THREE.Object3D): void => {
    if ((o as THREE.Light).isLight) return;
    // Nothing in it yet (a figure nobody has been given): three cannot draw that, and there is no shader to be had from it.
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g || g.getAttribute('position')) {
      was.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    }
    for (const c of o.children) open(c);
  };
  for (let i = 0; i < frames; i++) {
    before();
    was.length = 0;
    open(root);
    try {
      draw();
    } finally {
      for (const [o, visible, culled] of was) {
        o.visible = visible;
        o.frustumCulled = culled;
      }
    }
    // LOAD: the title is up, and hears the player between two frames.
    await rest();
  }
}

/**
 * GFX-MAP, step 57: ask for the shader of everything in the scene, once for each of `states` (`set` puts it in force: how
 * many lamps are lit is part of every shader), then wait until they are made, `most` ms at the longest. Nothing is drawn:
 * a draw waits for its own shader before the next can be asked for, and here the browser makes them side by side.
 * `also`: asks for more, into the same picture, before the waiting.
 */
export async function compileAhead<S>(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, states: readonly S[], set: (state: S) => void, most: number = GFX.warm.most, also: () => void = () => {}): Promise<void> {
  // The game draws into a picture of light, not onto the screen, and that is part of a shader too.
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const was = renderer.getRenderTarget();
  try {
    for (const s of states) {
      set(s);
      renderer.setRenderTarget(target);
      renderer.compile(scene, camera);
    }
    also();
  } finally {
    renderer.setRenderTarget(was);
    target.dispose();
  }
  const until = performance.now() + most;
  await rest();
  for (const p of renderer.info.programs ?? []) {
    while (!(p as unknown as Made).isReady() && performance.now() < until) await new Promise((r) => setTimeout(r, 5));
    if (!(p as unknown as Made).isReady()) break;
    // LOAD: what the first drawing with it asks of it (it holds the page up while the browser finds out), one at a time.
    (p as unknown as Made).getUniforms();
    (p as unknown as Made).getAttributes();
    await breathe();
  }
}

interface Made {
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
}

/** LOAD: every picture there is goes to the card before the first drawing, which would send them all in one go. */
export async function sendPictures(renderer: THREE.WebGLRenderer, root: THREE.Object3D): Promise<void> {
  const seen = new Set<unknown>();
  const list: THREE.Material[] = [];
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (m) list.push(...(Array.isArray(m) ? m : [m]));
  });
  for (const m of new Set(list)) {
    // (With the uniforms its shader was given, where the pictures many materials share are.)
    const given = (renderer.properties.get(m) as { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {};
    for (const t of [...Object.values(m), ...Object.values(given).map((u) => u?.value)]) {
      const p = t as THREE.Texture;
      if (!p?.isTexture || seen.has(p)) continue;
      seen.add(p);
      if ((p as { isRenderTargetTexture?: boolean }).isRenderTargetTexture || p.version === 0 || !p.image) continue;
      renderer.initTexture(p);
      await breathe();
    }
  }
}

/** What a shader depends on in the thing it is for, besides its material. */
function wants(o: THREE.Mesh): string {
  const g = o.geometry as THREE.BufferGeometry;
  const m = Array.isArray(o.material) ? o.material : [o.material];
  const kind = [(o as THREE.InstancedMesh).isInstancedMesh, !!(o as THREE.InstancedMesh).instanceColor, (o as THREE.BatchedMesh).isBatchedMesh, (o as unknown as THREE.SkinnedMesh).isSkinnedMesh, o.receiveShadow].map(Number).join('');
  return `${m.map((x) => x.uuid).join()} ${kind} ${g.attributes.color?.itemSize ?? 0}${g.attributes.tangent ? 't' : ''}${Object.keys(g.morphAttributes).length}`;
}

/** Of everything under `root` with a shader of its own, one of each: what the camera sees now, and the rest. */
export function shaderQueue(root: THREE.Object3D, camera: THREE.Camera): { seen: THREE.Object3D[]; rest: THREE.Object3D[] } {
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const [seen, rest] = [new Map<string, THREE.Object3D>(), new Map<string, THREE.Object3D>()];
  const look = (o: THREE.Object3D, shown: boolean): void => {
    shown &&= o.visible;
    const m = o as THREE.Mesh;
    if (m.material && m.geometry?.getAttribute('position')) {
      const inView = shown && (!o.frustumCulled || view.intersectsObject(o));
      (inView ? seen : rest).set(wants(m), o);
    }
    for (const c of o.children) look(c, shown);
  };
  look(root, true);
  for (const k of seen.keys()) rest.delete(k);
  return { seen: [...seen.values()], rest: [...rest.values()] };
}

/**
 * MOBILE (D-055): `compileAhead` for a few things at a time (`list`, emptied from the front), for `budget` ms. A phone took some
 * eight seconds over all of them behind the loading screen: there only what the title shows is waited for, and the rest is asked
 * for a little a frame behind it. False once there are none left.
 */
export function compileSome(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[], budget: number): boolean {
  if (!list.length) return false;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const was = renderer.getRenderTarget();
  const until = performance.now() + budget;
  try {
    renderer.setRenderTarget(target);
    do {
      const some = list.splice(0, 4);
      // (All three asks of what it is given: to be gone through. The lights are the scene's.)
      const few = { traverse: (f: (o: THREE.Object3D) => void) => some.forEach(f), traverseVisible: () => undefined } as unknown as THREE.Object3D;
      renderer.compile(few, camera, scene);
    } while (list.length && performance.now() < until);
  } finally {
    renderer.setRenderTarget(was);
    target.dispose();
  }
  return list.length > 0;
}

/** Until every shader asked for is made, `most` ms at the longest. */
export async function shadersMade(renderer: THREE.WebGLRenderer, most: number): Promise<void> {
  const until = performance.now() + most;
  while (!(renderer.info.programs ?? []).every((p) => (p as unknown as { isReady(): boolean }).isReady()) && performance.now() < until) await new Promise((r) => setTimeout(r, 5));
}

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FineProps } from '../src/slice/props';

// GFX-MAP, step 124: every fine prop round the rider was drawn, behind the camera too, in the picture, the shadows and the mirror.
describe('fine props out of view', () => {
  const mats = new Map<string, THREE.Material>();
  const materials = { get: (n: string) => mats.get(n) ?? mats.set(n, new THREE.MeshStandardMaterial()).get(n), has: () => true, set: (n: string, m: THREE.Material) => mats.set(n, m), keys: () => mats.keys() } as unknown as Map<string, THREE.Material>;
  const props = [{ type: 'bench', x: 0, z: 20 }, { type: 'bin', x: 0, z: -20 }, { type: 'bin', x: 4, z: -24 }];
  const p = new FineProps(props as never, 0.12, materials, () => undefined);
  p.update(new THREE.Vector3(0, 2, 0));
  const of = (t: string): THREE.InstancedMesh[] => p.root.children.filter((o) => o.name.startsWith(`prop_${t}_`)) as THREE.InstancedMesh[];
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.1, 500); // looks north, along -z
  camera.position.set(0, 2, 0);
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  it('are left out, each kind by where its own stand', () => {
    for (const m of [...of('bin'), ...of('bench')]) expect(m.frustumCulled, m.name).toBe(true);
    expect(of('bin').every((m) => view.intersectsObject(m))).toBe(true);
    expect(of('bench').some((m) => view.intersectsObject(m))).toBe(false);
  });
  it('are measured whole: every corner of every one is inside its sphere', () => {
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    for (const im of of('bin'))
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m);
        const at = im.geometry.getAttribute('position');
        for (let q = 0; q < at.count; q++) expect(im.boundingSphere!.center.distanceTo(v.fromBufferAttribute(at, q).applyMatrix4(m))).toBeLessThanOrEqual(im.boundingSphere!.radius + 1e-3);
      }
  });
  it('come back when the rider moves on', () => {
    p.update(new THREE.Vector3(0, 2, 6));
    camera.position.set(0, 2, 30);
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    expect(of('bench').every((m) => view.intersectsObject(m))).toBe(true);
  });
});

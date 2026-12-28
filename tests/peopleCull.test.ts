import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Person, Rig, type Stance, coarseShadows, stand } from '../src/people/People';
import { pedOutfit } from '../src/render/wardrobe';

// GFX-MAP, step 117: people behind the camera were drawn, and everybody's shadow was drawn from the finest shape they had.
const pose = (o: Partial<Stance>): Stance => ({ armL: 0.1, armR: 0.1, elbow: 0.2, elbowL: 0.2, lean: 0, turn: 0, twist: 0, sit: false, ...o });
const put = (n: number, at: [number, number, number], s: Stance): { p: Person; meshes: THREE.SkinnedMesh[] } => {
  const o = pedOutfit(n);
  const p = new Person(o);
  const rig = new Rig();
  stand(rig, new THREE.Matrix4().makeRotationY(1).setPosition(...at), o, s);
  p.pose(rig);
  p.root.updateMatrixWorld(true);
  p.skeleton.update();
  return { p, meshes: p.root.children as THREE.SkinnedMesh[] };
};
const facing = (x: number, z: number): THREE.Frustum => {
  const c = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
  c.position.set(0, 2, 0);
  c.lookAt(x, 1, z);
  c.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
};

describe('people out of the picture', () => {
  it('are left out of it behind the camera, and drawn before it, wherever they have walked to', () => {
    const { p, meshes } = put(404, [0, 0, -10], pose({}));
    for (const m of meshes) {
      expect(facing(0, -10).intersectsObject(m)).toBe(true);
      expect(facing(0, 10).intersectsObject(m)).toBe(false);
      expect(m.frustumCulled).toBe(true);
    }
    const rig = new Rig();
    stand(rig, new THREE.Matrix4().setPosition(0, 0, 10), pedOutfit(404), pose({}));
    p.pose(rig);
    for (const m of meshes) expect(facing(0, 10).intersectsObject(m)).toBe(true);
  });
  it('are reckoned large enough: every bit of them is within, standing, sitting, bent and reaching', () => {
    const v = new THREE.Vector3();
    for (const [i, s] of [pose({}), pose({ sit: true, armL: 1.5, armR: 1.5 }), pose({ lean: 0.9, armL: 1.5 }), pose({ armL: 3.1, armR: 3.1, elbow: 0, elbowL: 0 })].entries()) {
      const { meshes } = put(17 + i * 31, [40, 1, -7], s);
      let far = -Infinity;
      for (const m of meshes.filter((q) => q.geometry.getAttribute('position'))) {
        const pos = m.geometry.getAttribute('position');
        for (let k = 0; k < pos.count; k += 7) {
          m.getVertexPosition(k, v);
          far = Math.max(far, v.distanceTo(m.boundingSphere!.center) - m.boundingSphere!.radius);
        }
      }
      expect(far, `pose ${i}`).toBeLessThan(0);
    }
  });
});

describe('the shadow of somebody near', () => {
  it('is drawn from their plainer shape, and they have their own back for the picture', () => {
    const { p, meshes } = put(404, [0, 0, -3], pose({}));
    p.detailNow(0);
    const count = (): number => meshes.filter((m) => m.visible).reduce((n, m) => n + (m.geometry.index?.count ?? 0) / 3, 0);
    const own = meshes.map((m) => m.geometry);
    const fine = count();
    coarseShadows(true);
    expect(count()).toBeLessThan(fine / 5);
    expect(count()).toBeGreaterThan(5000);
    coarseShadows(false);
    expect(meshes.map((m) => m.geometry)).toEqual(own);
    // Whoever has gone is not kept.
    p.dispose();
    coarseShadows(true);
    expect(meshes.map((m) => m.geometry)).toEqual(own);
    coarseShadows(false);
  });
});

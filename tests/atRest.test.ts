import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import '../src/core/atRest';

const count = (f: () => void): number => {
  const spy = vi.spyOn(THREE.Matrix4.prototype, 'multiplyMatrices');
  f();
  const n = spy.mock.calls.length;
  spy.mockRestore();
  return n;
};

describe('what has not moved is not worked out again (step 635; three thousand things, twice a frame)', () => {
  const scene = new THREE.Scene();
  const a = new THREE.Group();
  const b = new THREE.Mesh();
  a.add(b);
  scene.add(a);
  for (let i = 0; i < 20; i++) scene.add(new THREE.Mesh());
  a.position.set(1, 2, 3);
  b.position.x = 5;
  scene.updateMatrixWorld();

  it('costs nothing at rest', () => {
    expect(count(() => scene.updateMatrixWorld())).toBe(0);
    expect(b.matrixWorld.elements[12]).toBe(6);
  });
  it('follows whatever is moved, turned or made larger, and what hangs on it', () => {
    a.position.x = 2;
    expect(count(() => scene.updateMatrixWorld())).toBe(2);
    expect(b.matrixWorld.elements[12]).toBe(7);
    a.rotation.y = Math.PI;
    scene.updateMatrixWorld();
    expect(b.matrixWorld.elements[12]).toBeCloseTo(-3);
    a.quaternion.identity();
    b.scale.setScalar(2);
    scene.updateMatrixWorld();
    expect(b.matrixWorld.elements[0]).toBeCloseTo(2);
    expect(b.matrixWorld.elements[12]).toBeCloseTo(7);
  });
  it('knows when it hangs on something else', () => {
    const c = new THREE.Group();
    c.position.x = 100;
    scene.add(c);
    scene.updateMatrixWorld();
    c.add(b);
    scene.updateMatrixWorld();
    expect(b.matrixWorld.elements[12]).toBe(105);
  });
  it('passes over what is hidden when the whole scene is walked, and has it right the moment it is shown', () => {
    const s = new THREE.Scene();
    const p = new THREE.Group();
    const q = new THREE.Group();
    const leaf = new THREE.Mesh();
    q.add(leaf);
    p.add(q);
    s.add(p);
    s.updateMatrixWorld();
    q.visible = false;
    p.position.x = 3;
    leaf.position.y = 1;
    expect(count(() => s.updateMatrixWorld())).toBe(1);
    s.updateMatrixWorld();
    q.visible = true;
    s.updateMatrixWorld();
    expect(leaf.matrixWorld.elements.slice(12, 14)).toEqual([3, 1]);
    // Asked for by name, it is done though it is hidden.
    q.visible = false;
    p.position.x = 4;
    p.updateMatrixWorld();
    expect(leaf.matrixWorld.elements[12]).toBe(4);
  });
  it('gives way to a matrix written by hand, as ever', () => {
    const m = new THREE.Mesh();
    scene.add(m);
    scene.updateMatrixWorld();
    m.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 4, 0));
    scene.updateMatrixWorld();
    expect(m.matrixWorld.elements[13]).toBe(4);
    m.matrix.makeTranslation(9, 9, 9);
    m.updateMatrix();
    expect(m.matrix.elements[13]).toBe(4);
  });
});

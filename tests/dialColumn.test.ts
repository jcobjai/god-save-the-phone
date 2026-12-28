import * as THREE from 'three';
import { expect, it } from 'vitest';
import { STEPS, TOP, dialColumn, hourLines } from '../src/slice/dialColumn';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 714: the column at Seven Dials was a box on three octagons, with the same dial on it six times.
const parts = (): { m: string; g: THREE.BufferGeometry }[] => {
  const k = new Kit();
  dialColumn(k, 'dial');
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, g })));
};
it('stands where it stood, as wide and as high as before, and is not dear', () => {
  const box = new THREE.Box3();
  let tris = 0;
  for (const { g } of parts()) {
    box.union(new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
    tris += g.getAttribute('position').count / 3;
  }
  expect(box.max.x).toBeCloseTo(2.3, 1);
  expect(box.min.y).toBeGreaterThanOrEqual(-0.001);
  expect(box.max.y).toBeCloseTo(TOP, 1);
  expect(TOP).toBeGreaterThan(13);
  expect(tris).toBeLessThan(9000);
  expect(STEPS.map(([r]) => r)).toEqual([2.3, 1.95, 1.6]);
});
it('has its outsides out: every face of stone looks away from its middle or up or down', () => {
  for (const { m, g } of parts()) {
    if (m !== 'portland' && m !== 'granite') continue;
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      const face = b.clone().sub(a).cross(c.clone().sub(a));
      if (face.length() < 1e-7) continue;
      expect(face.normalize().dot(new THREE.Vector3().fromBufferAttribute(n, i))).toBeGreaterThan(0.5);
    }
  }
});
it('has a dial flat on every face of the block', () => {
  const faces = parts().filter((q) => q.m === 'dial').map(({ g }) => new THREE.Vector3().fromBufferAttribute(g.getAttribute('normal'), 0));
  expect(faces.length).toBe(6);
  for (const n of faces) {
    // The block's own faces look along x and every sixty degrees from it.
    const off = (Math.atan2(n.z, n.x) / (Math.PI / 3)) % 1;
    expect(Math.min(Math.abs(off), 1 - Math.abs(off))).toBeLessThan(0.001);
  }
});
it('has a different fan of hours on each of its six dials, all on the dial', () => {
  const all = [0, 1, 2, 3, 4, 5].map((i) => hourLines(i));
  expect(new Set(all.map((l) => JSON.stringify(l))).size).toBe(6);
  for (const l of all) {
    expect(l.length).toBeGreaterThan(6);
    for (const [x, y] of l) {
      expect(Math.abs(x)).toBeLessThan(0.32);
      expect(y).toBeGreaterThan(0.05);
      expect(y).toBeLessThan(1.05);
    }
  }
});

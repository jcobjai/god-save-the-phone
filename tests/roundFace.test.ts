import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 564: a thin disc that stands on its edge (a porthole in a theatre's door, a clock, a plate) shows its whole
// outline, and the town's lean kit gave it five or six sides.
const outline = (build: (k: Kit) => void): number => {
  const k = new Kit();
  k.lean = true;
  build(k);
  const g = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat()[0]!;
  const p = g.getAttribute('position');
  // (Its middles are no part of the outline.)
  return new Set(Array.from({ length: p.count }, (_, i) => `${p.getX(i).toFixed(3)} ${p.getY(i).toFixed(3)}`)).size - 1;
};
const porthole = (k: Kit): void => k.move(0, 1.5, 0, () => k.tube('shop', 0, 0, 0, 0.13, 0.13, 0.015, 1, 16), 0, Math.PI / 2);
it('a disc that stands on its edge is round', () => {
  expect(outline(porthole)).toBeGreaterThanOrEqual(16);
});
it('however the house stands', () => {
  const k = new Kit();
  k.lean = true;
  k.at(new THREE.Matrix4().makeRotationY(1.1), () => porthole(k));
  const g = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat()[0]!;
  expect(g.getAttribute('position').count / 3).toBe(64);
});
it('one that lies, one that is thick and one as small as a coin keep few sides', () => {
  expect(outline((k) => k.tube('shop', 0, 0, 0, 0.13, 0.13, 0.015, 1, 16))).toBeLessThan(16);
  expect(outline((k) => k.move(0, 1, 0, () => k.tube('shop', 0, 0, 0, 0.1, 0.1, 0.34, 1, 16), 0, Math.PI / 2))).toBeLessThan(10);
  expect(outline((k) => k.move(0, 1, 0, () => k.tube('shop', 0, 0, 0, 0.03, 0.03, 0.01, 1, 12), 0, Math.PI / 2))).toBeLessThan(10);
});

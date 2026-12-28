import * as THREE from 'three';
import { expect, it } from 'vitest';
import { undersides } from '../src/map/undersides';
import { Kit } from '../src/slice/kit';
import { UNDERPIN, piersOf, underpin, underpinned } from '../src/slice/underpin';

// GFX-MAP, step 699: storeys that stand out over the pavement were carried by nothing.
const partsOf = (build: (k: Kit) => void) => {
  const k = new Kit();
  k.lean = true;
  build(k);
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat().map((g) => ({ g, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) }));
};
it('a bracket goes from the wall to the beam, under it, over every head', () => {
  for (const long of [0.8, 1.5, 3]) {
    const all = partsOf((k) => underpin(k, long, 5.4)).reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(all.min.x).toBeGreaterThan(-0.02);
    expect(all.max.x).toBeLessThanOrEqual(Math.min(long, UNDERPIN.arm) + 0.01);
    expect(all.max.y).toBeCloseTo(5.4, 2);
    expect(all.min.y).toBeGreaterThan(5.4 - UNDERPIN.leg - 0.4);
  }
  expect(partsOf((k) => underpin(k, 0.5, 5.4))).toHaveLength(0);
});
it('they stand between the windows of the house below, as far as there is something to carry', () => {
  const [u] = undersides([[0, 0, 14, 0, 14, 1.6, 6], [0, 0, 14, 1.6, 0, 1.6, 6]], () => true);
  const piers = piersOf([12, 0], [2, 0], 5, 0.35);
  // (Of five windows, in the first gap and the third: windows' middles are at a tenth, three tenths...)
  expect(piers.map((p) => +((12 - p.x - 0.35) / 9.3).toFixed(3))).toEqual([0.2, 0.6]);
  for (const p of piers) expect([p.nx + 0, p.nz]).toEqual([0, -1]);
  const out = piers.map((p) => ({ ...p, nz: 1 }));
  const parts = partsOf((k) => underpinned(k, u!, out, [0, 0]));
  expect(parts.length).toBeGreaterThan(8);
  for (const p of parts) {
    expect(p.b.max.z).toBeLessThan(1.62);
    expect(p.b.min.z).toBeGreaterThan(-0.05);
    expect(p.b.max.y).toBeLessThan(6);
  }
  expect(parts.reduce((n, p) => n + (p.g.index?.count ?? p.g.getAttribute('position').count) / 3, 0)).toBeLessThan(700);
  // Those that look the other way, or have nothing over them, are not there.
  expect(partsOf((k) => underpinned(k, u!, piers, [0, 0]))).toHaveLength(0);
});

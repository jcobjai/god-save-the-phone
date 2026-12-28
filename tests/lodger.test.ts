import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { lodger, whoIsIn } from '../src/slice/lodger';

// GFX-MAP, step 294: a third of the windows had a light on and there was nobody home in the whole of Soho.
const built = (seed: number) => {
  const k = new Kit();
  k.lean = true;
  lodger(k, { x: 1, y: 5, z: -0.8, lamp: new THREE.Vector3(0.6, 6.6, -1.1), color: 0xffc684, seed });
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  return { parts, all: [...parts.values()].flat() };
};
describe('somebody at an upstairs window', () => {
  it('is in most lamplit rooms with nothing drawn, which are two in five of them', () => {
    const n = Array.from({ length: 2000 }, (_, i) => whoIsIn((i / 2000) * 0.35)).filter(Boolean).length / 2000;
    expect(n).toBeGreaterThan(0.55);
    expect(n).toBeLessThan(0.85);
  });
  it('stands behind the glass, on the floor below the sill, as tall as a person', () => {
    for (let s = 0; s < 20; s++) {
      const b = new THREE.Box3();
      for (const g of built(s).all) b.union((g.computeBoundingBox(), g.boundingBox!));
      expect(b.max.z).toBeLessThan(-0.35);
      expect(b.min.z).toBeGreaterThan(-1.5);
      expect(b.max.y - 5).toBeGreaterThan(0.75);
      expect(b.max.y - 5).toBeLessThan(1.3);
      expect(b.max.x - b.min.x).toBeLessThan(0.75);
    }
  });
  it('is lit by the lamp on one side', () => {
    const g = built(3).parts.get('roomLit')!;
    const c = g.flatMap((q) => Array.from(q.getAttribute('color').array).filter((_, i) => i % 3 === 0));
    expect(Math.max(...c)).toBeGreaterThan(Math.min(...c) * 4);
  });
  it('has a phone in hand, about half of them', () => {
    const n = Array.from({ length: 60 }, (_, s) => built(s).parts.has('strip')).filter(Boolean).length;
    expect(n).toBeGreaterThan(18);
    expect(n).toBeLessThan(42);
  });
  it('costs little', () => {
    for (let s = 0; s < 10; s++) expect(built(s).all.reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0)).toBeLessThan(420);
  });
});

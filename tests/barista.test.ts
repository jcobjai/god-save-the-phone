import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { espresso, grinder, MACHINES } from '../src/slice/barista';
import { made, room } from './lib/rooms';

// GFX-MAP, step 580: the coffee machine of some 970 cafés was a grey box with two sticks.
describe('a coffee machine', () => {
  const of = (i: number) => made((k) => espresso(k, 0, 0, 0, i), room(4, 3));
  const reach = (i: number, x: number, y: number): number => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const hit = new THREE.Raycaster(new THREE.Vector3(x, y, 2), new THREE.Vector3(0, 0, -1)).intersectObjects(of(i).parts.map((p) => new THREE.Mesh(p.g, mat)))[0];
    return hit ? hit.point.z : -9;
  };
  it('stands on its counter, no wider than its place, and is not made of too much', () => {
    for (let i = 0; i < MACHINES; i++) {
      const { parts, tris } = of(i);
      const b = parts.reduce((all, p) => all.union(p.b), new THREE.Box3());
      expect(b.min.y).toBeGreaterThan(-0.005);
      expect(b.max.y).toBeLessThan(0.95);
      expect(Math.max(-b.min.x, b.max.x)).toBeLessThan(0.47);
      expect(b.min.z).toBeGreaterThan(-0.33);
      expect(b.max.z).toBeLessThan(0.44);
      expect(tris, `kind ${i}`).toBeLessThan(1350);
    }
  });
  it('has room under its heads for a cup', () => {
    for (let i = 0; i < MACHINES; i++) {
      const x = i ? 0.1 : 0.19;
      expect(reach(i, x, 0.13), `kind ${i}`).toBeLessThan(reach(i, x, 0.24) - 0.08);
    }
  });
  it('is not the same in every café', () => {
    const tones = new Set(Array.from({ length: 12 }, (_, i) => of(i).parts.map((p) => p.g.getAttribute('color').getX(0).toFixed(3)).join()));
    expect(tones.size).toBeGreaterThanOrEqual(5);
  });
});

// Step 600: beside it stood two bricks with a funnel on each.
describe('a grinder', () => {
  it('stands on the counter with a clear hopper of beans on it and a mouth at the front', () => {
    const { parts, tris } = made((k) => grinder(k, 0, 0, 0, 3), room(4, 3));
    const b = parts.reduce((all, p) => all.union(p.b), new THREE.Box3());
    expect(b.min.y).toBeGreaterThan(-0.005);
    expect(b.max.y).toBeGreaterThan(0.45);
    expect(b.max.y).toBeLessThan(0.62);
    expect(Math.max(-b.min.x, b.max.x)).toBeLessThan(0.118);
    expect(b.max.z).toBeLessThan(0.24);
    expect(parts.some((p) => p.m === 'glassware')).toBe(true);
    expect(tris).toBeLessThan(300);
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { FLOORS, floorOf, shell } from '../src/slice/shell';

const mats = (): Map<string, THREE.Material> => new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) });
const built = (goods: Parameters<typeof floorOf>[0], w = 6, depth = 4): { box: THREE.Box3; tris: number; colours: number } => {
  const k = new Kit();
  shell(k, { x0: 1, x1: 1 + w, f0: 1, f1: 1 + w, depth, open: [false, false] }, goods, 0xd8d0c0, 0x8a7a64, 3);
  const box = new THREE.Box3();
  const seen = new Set<string>();
  let tris = 0;
  for (const o of k.build(mats()).children as THREE.Mesh[]) {
    const g = o.geometry;
    g.computeBoundingBox();
    box.union(g.boundingBox!);
    tris += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    const c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++) seen.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(2)).join());
  }
  return { box, tris, colours: seen.size };
};

describe('a shop has a floor and walls, not five flat colours (GFX-MAP, step 321)', () => {
  it('has something laid on it in every kind of shop, with more than a colour or two', () => {
    for (const goods of ['shelves', 'fryer', 'hotel', 'gallery', 'pub', 'barber'] as const) expect(built(goods).colours, goods).toBeGreaterThan(5);
    expect(new Set(['shelves', 'fryer', 'hotel', 'gallery'].map((g) => floorOf(g as 'shelves'))).size).toBe(4);
    expect(Object.keys(FLOORS)).toHaveLength(4);
  });
  it('keeps inside its room, whatever the size of it', () => {
    for (const goods of ['shelves', 'fryer', 'hotel', 'gallery'] as const)
      for (const [w, d] of [[1.2, 1], [3.3, 2.4], [11, 4.2]] as const) {
        const { box } = built(goods, w, d);
        expect(box.min.x).toBeGreaterThanOrEqual(1 - 1e-6);
        expect(box.max.x).toBeLessThanOrEqual(1 + w + 1e-6);
        expect(box.min.z).toBeGreaterThanOrEqual(-d - 1e-6);
        expect(box.max.z).toBeLessThanOrEqual(0);
        expect(box.max.y).toBeLessThanOrEqual(3.1);
      }
  });
  it('is no great number of triangles', () => {
    for (const goods of ['shelves', 'fryer', 'hotel', 'gallery'] as const) expect(built(goods, 8, 4.2).tris, goods).toBeLessThan(900);
  });
});

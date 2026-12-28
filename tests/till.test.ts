import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { till } from '../src/slice/till';
import { made, room } from './lib/rooms';

// GFX-MAP, step 631: bakers, chemists, grocers and cafes rang things up on a black brick.
const q = room(6, 4);
describe('a till', () => {
  it('stands on the counter within its place, and is light', () => {
    const it = made((k) => till(k, () => 1, 2, 1, -2, 5), q);
    expect(it.tris).toBeLessThan(190);
    const b = it.parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(b.min.y).toBeGreaterThanOrEqual(1 - 1e-6);
    expect(b.max.y).toBeLessThan(1.42);
    expect(b.min.x).toBeGreaterThan(1.75);
    expect(b.max.x).toBeLessThan(2.35);
    expect(b.max.z - b.min.z).toBeLessThan(0.42);
  });
  it('shows a price, not the same one everywhere', () => {
    const sum = (n: number): number => made((k) => till(k, () => 1, 2, 1, -2, n), q).tris;
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(sum)).size).toBeGreaterThan(2);
  });
  it('is used by every trade that had a brick', () => {
    for (const f of ['bakery', 'cabinets', 'shops', 'fryCounter']) expect(readFileSync(`src/slice/${f}.ts`, 'utf8'), f).toMatch(/\btill\(k,/);
  });
});

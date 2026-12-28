import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { counterFront, cupsAndTill, wallTiles } from '../src/slice/fryCounter';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';
import { made, room } from './lib/rooms';

// GFX-MAP, step 628: behind a fryer's counter were half a dozen great white blocks that stopped short of the wall, and on it one cup with no lid.
const q = room(6, 4);
const span = (parts: { b: THREE.Box3 }[]): THREE.Box3 => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
describe("a fryer's counter", () => {
  it('has a wall of small tiles from end to end behind it', () => {
    const { parts, tris } = made((k) => wallTiles(k, () => 1, 0.4, 5.6, 0.98, 2.1, -3.9, 0xc8382c), q);
    const b = span(parts);
    expect(b.min.x).toBeCloseTo(0.4, 3);
    expect(b.max.x).toBeCloseTo(5.6, 3);
    expect(tris).toBeGreaterThan(300);
    expect(tris).toBeLessThan(700);
  });
  it('is striped, and has a till, cups with lids and somebody\'s order on it', () => {
    const front = made((k) => counterFront(k, () => 1, 0.4, 5.6, 0.05, 0.98, -2, 0xc8382c), q);
    expect(front.tris).toBeLessThan(80);
    const top = made((k) => cupsAndTill(k, () => 1, 3, 1.05, -2, 5), q);
    const b = span(top.parts);
    expect(b.min.y).toBeGreaterThanOrEqual(1.05 - 1e-6);
    expect(b.max.x - b.min.x).toBeLessThan(0.75);
    expect(b.max.y - 1.05).toBeGreaterThan(0.2);
    expect(top.tris).toBeLessThan(900);
  });
  it('leaves the shop within its limit', () => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: 'sg:MANGAL & MATE', goods: 'fryer', door: 0.5, lights: 4, riser: 0.35, depth: 4 }, new Rng(7));
    const n = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([, l]) => l).reduce((t, g) => t + g.getAttribute('position').count / 3, 0);
    expect(n).toBeLessThan(19000);
  });
});

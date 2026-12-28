import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { BAR, roastBar } from '../src/slice/roastBar';
import { shopfront } from '../src/slice/shops';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 687: under the ducks stood a red box, a white slab and eight cubes to a dish.
it('keeps to the window, under the ducks and clear of the door', () => {
  for (const q of sizes) expect(misplaced((k, r) => roastBar(k, r), q).slice(0, 2)).toEqual([]);
});
it('has a block and dishes that are not one like the next', () => {
  const { parts, tris } = made((k, q) => roastBar(k, q), room(8, 4.2, 0.2));
  expect(tris).toBeLessThan(6000);
  const on = parts.filter((p) => p.m === 'shop' && p.b.min.y > BAR.top - 0.01 && p.b.min.y < BAR.top + 0.02 && p.b.max.x - p.b.min.x > 0.3 && p.b.max.x - p.b.min.x < 0.6);
  expect(on.length).toBeGreaterThan(5);
  const counts = on.map((p) => p.g.getAttribute('position').count);
  for (let i = 1; i < counts.length; i++) expect(counts[i]).not.toBe(counts[i - 1]);
});
it('a roast shop is within its budget', () => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: 'sg:LUCKY LANTERN', goods: 'roast', door: 0.5, lights: 4, riser: 0.6 }, new Rng(7));
  const mats = new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) });
  const tris = k.build(mats).children.reduce((s, o) => s + ((o as THREE.Mesh).geometry.index?.count ?? (o as THREE.Mesh).geometry.getAttribute('position').count) / 3, 0);
  expect(tris).toBeLessThan(22000);
});

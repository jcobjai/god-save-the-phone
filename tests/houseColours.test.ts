import { expect, it } from 'vitest';
import * as THREE from 'three';
import { shopType } from '../src/map/shops';
import { coloured, houseOf, lined, planted } from '../src/slice/houseColours';
import type { ShopSpec } from '../src/slice/shops';
import { made, room } from './lib/rooms';

// GFX-MAP, step 673: 866 restaurants were one brown, whatever stood on their boards.
const names = shopType('restaurant').names;
const spec = (name: string, over: Partial<ShopSpec> = {}): ShopSpec => ({ id: 't', paint: shopType('restaurant').frame, accent: 2, sign: `sg:${name}`, goods: 'restaurant', door: 0.5, lights: 4, riser: 0.55, ...over });
const span = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
it('every restaurant and bar has a colour of its own; one given a colour keeps it, and so does a modern block', () => {
  expect(new Set(names.map((n) => coloured(spec(n)).paint)).size).toBe(names.length);
  const bars = shopType('bar').names.map((n) => coloured(spec(n, { goods: 'bar', paint: shopType('bar').frame })).paint);
  expect(new Set(bars).size).toBe(bars.length);
  expect(coloured(spec(names[0]!, { paint: 0x123456 })).paint).toBe(0x123456);
  expect(houseOf(spec(names[0]!, { goods: 'books' }))).toBeUndefined();
});
it('the line stays in its panel, and none is put where there is no room', () => {
  const b = span(made((k) => lined(k, 1, 2, 0.2, 0.5, 0.1, spec(names[0]!)), room(6, 4)).parts);
  expect(b.min.x).toBeGreaterThan(0.99);
  expect(b.max.x).toBeLessThan(2.01);
  expect(b.max.y).toBeLessThan(0.51);
  expect(made((k) => lined(k, 1, 1.1, 0.2, 0.5, 0.1, spec(names[0]!)), room(6, 4)).tris).toBe(0);
});
it('some have boxes of flowers, off the ground and close to the wall, before the glass and not the door', () => {
  const with_ = names.filter((n) => made((k) => planted(k, [[0.3, 2.4], [3.5, 5.6]], 0.55, spec(n)), room(6, 4)).tris > 0);
  expect(with_.length).toBe(3);
  const { parts, tris } = made((k) => planted(k, [[0.3, 2.4], [3.5, 5.6]], 0.55, spec(with_[0]!)), room(6, 4));
  const b = span(parts);
  expect(b.min.y).toBeGreaterThan(0.05);
  expect(b.max.z).toBeLessThan(0.55);
  for (const p of parts) if (p.b.max.x - p.b.min.x < 2) expect(p.b.max.x < 2.5 || p.b.min.x > 3.4).toBe(true);
  expect(tris).toBeLessThan(1500);
});

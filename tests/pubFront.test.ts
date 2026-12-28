import { expect, it } from 'vitest';
import * as THREE from 'three';
import { shopType } from '../src/map/shops';
import { dressed, dressOf, pubPane, pubPost, pubRiser } from '../src/slice/pubFront';
import type { ShopSpec } from '../src/slice/shops';
import { made, room } from './lib/rooms';

// GFX-MAP, step 672: 351 pubs were one green, nearly black, in plain boards.
const spec = (name: string): ShopSpec => ({ id: 't', paint: shopType('pub').frame, accent: 0xe2c060, sign: `sg:${name}`, goods: 'pub', door: 0.5, lights: 4, riser: 0.95 });
const names = shopType('pub').names;
const span = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
it('each has a colour and tiles of its own; other shops, and pubs in modern blocks, keep theirs', () => {
  expect(new Set(names.map((n) => dressOf(`sg:${n}`).paint)).size).toBe(names.length);
  expect(new Set(names.map((n) => dressOf(`sg:${n}`).tile)).size).toBe(names.length);
  expect(dressed(spec(names[1]!)).tiled).toBeDefined();
  expect(dressed({ ...spec(names[1]!), paint: 0x123456 }).paint).toBe(0x123456);
  const bar = { ...spec(names[0]!), goods: 'bar' as const };
  expect(dressed(bar)).toBe(bar);
});
it('tiles lie on the wall under the sill, between its ends', () => {
  const { parts, tris } = made((k) => pubRiser(k, 1, 4, 3, 0.95, spec(names[0]!)), room(6, 4));
  const b = span(parts);
  expect(b.min.x).toBeGreaterThan(1);
  expect(b.max.x).toBeLessThan(4);
  expect(b.min.y).toBeGreaterThanOrEqual(0.12);
  expect(b.max.y).toBeLessThan(0.95);
  expect(b.min.z).toBeGreaterThan(0.12);
  expect(b.max.z).toBeLessThan(0.14);
  expect(tris).toBeLessThan(700);
  expect(span(made((k) => pubPost(k, 0.17, spec(names[0]!)), room(6, 4)).parts).max.x).toBeLessThan(0.34);
});
it('coloured glass stays in its pane and leaves the middle of it clear', () => {
  for (const w of [0.2, 0.34, 0.5]) {
    const { parts, tris } = made((k) => pubPane(k, 1, 1 + w, 2.46, 3, 0.05, 1, spec(names[2]!)), room(6, 4));
    const b = span(parts);
    expect(b.min.x).toBeGreaterThanOrEqual(1 - 1e-6);
    expect(b.max.x).toBeLessThanOrEqual(1 + w + 1e-6);
    expect(tris).toBeLessThan(50);
    const p = parts[0]!.g.getAttribute('position');
    let area = 0;
    for (let i = 0; i < p.count; i += 3) area += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getY(i + 1) - p.getY(i))) / 2;
    expect(area / (w * 0.54)).toBeLessThan(0.65);
  }
});

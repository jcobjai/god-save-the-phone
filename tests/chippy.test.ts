import { expect, it } from 'vitest';
import * as THREE from 'three';
import { boards, cruets, eateryOf, fish, hotFish, jars, rangeFront, supper } from '../src/slice/chippy';
import { lookOf } from '../src/slice/dining';
import { poster } from '../src/slice/fryHouse';
import { made, room } from './lib/rooms';

// GFX-MAP, step 680: a fish and chip shop had red tiles, drumsticks and a hamburger on the wall.
const q = room(6, 4);
const one = (): number => 1;
const span = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
const own = eateryOf(lookOf('sg:BATTER & BANTER'))!;
it('is the fish shop\'s alone', () => {
  expect(own.kind).toBe('fish');
  for (const n of ['FRY SOCIETY', 'CLUCK YEAH', 'THE HOT BOX']) expect(eateryOf(lookOf(`sg:${n}`))).toBeUndefined();
});
it('a fish is longer than it is wide, lies on its shelf, and no two are the same', () => {
  const seen = new Set<string>();
  for (let n = 0; n < 12; n++) {
    const b = span(made((k) => fish(k, one, 1, 1.3, -2, n), q).parts);
    const s = b.getSize(new THREE.Vector3());
    expect(s.x).toBeGreaterThan(s.z * 1.8);
    expect(b.min.y).toBeGreaterThan(1.299);
    expect(b.max.y).toBeLessThan(1.36);
    seen.add(s.toArray().map((v) => v.toFixed(4)).join());
  }
  expect(seen.size).toBe(12);
});
it('what is hot stays in the cabinet, between its shelves', () => {
  for (const w of [1.1, 1.62]) {
    const { parts, tris } = made((k) => hotFish(k, one, 3, w, 1.115, -2.4, 1.305, -2.58, 9), q);
    const b = span(parts);
    expect(b.min.x).toBeGreaterThan(3 - w / 2 - 0.02);
    expect(b.max.x).toBeLessThan(3 + w / 2 + 0.02);
    expect(b.max.y).toBeLessThan(1.42);
    expect(tris).toBeLessThan(4200);
  }
});
it('the range has a sun in each bay, inside it', () => {
  const { parts, tris } = made((k) => rangeFront(k, one, 0.5, 5.5, 0.02, 0.98, -2), q);
  const b = span(parts);
  expect(b.min.x).toBeCloseTo(0.5, 3);
  expect(b.max.x).toBeCloseTo(5.5, 3);
  expect(b.max.y).toBeLessThanOrEqual(0.98);
  expect(b.min.y).toBeGreaterThanOrEqual(0.019);
  expect(b.max.z - b.min.z).toBeLessThan(0.02);
  expect(tris).toBeLessThan(200);
});
it('jars, cruets and a supper stand on what they stand on, for few triangles', () => {
  for (const [put, most] of [[jars, 1500], [cruets, 260], [(k: Parameters<typeof jars>[0], s: typeof one, x: number, y: number, z: number) => supper(k, s, x, y, z, 4), 420]] as const) {
    const { parts, tris } = made((k) => put(k, one, 3, 1, -2), q);
    expect(span(parts).min.y).toBeGreaterThan(0.995);
    expect(tris).toBeLessThan(most);
  }
});
it('sells no hamburgers: its posters are its own, and its boards fill the row', () => {
  for (let n = 0; n < own.items.length; n++) {
    const b = span(made((k) => poster(k, n, 0.64, 0.85, own), q).parts);
    expect(b.max.x).toBeLessThanOrEqual(0.3201);
    expect(b.max.y).toBeLessThanOrEqual(0.4251);
  }
  for (const n of [2, 3, 4]) {
    const b = span(made((k) => boards(k, own, 3, 2.12, -3, n, 1), q).parts);
    expect(b.max.x - b.min.x).toBeCloseTo(n - 0.03, 2);
    expect(b.max.y).toBeLessThan(2.7);
  }
});

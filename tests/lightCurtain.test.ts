import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GFX } from '../src/config';
import { wiresOver } from '../src/map/overStreet';
import type { CollisionData, NavData } from '../src/map/types';
import { curtainOf, inCrown } from '../src/slice/lightCurtain';
import { made, room } from './lib/rooms';

// GFX-MAP, step 655: over the widest shopping street there was nothing but sky.
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${f}`, 'utf8')) as T;
const C = GFX.curtain;
it('curtains hang over the west of Oxford Street and over no other', () => {
  const nav = read<NavData>('nav.json');
  const wires = wiresOver(nav, read<CollisionData>('collision.json').walls, C);
  expect(wires.length).toBeGreaterThan(3);
  expect(wires.length).toBeLessThan(20);
  for (const w of wires) {
    expect(w.street).toBe('Oxford Street');
    expect((w.a[0] + w.b[0]) / 2).toBeLessThan(C.west + C.span[1] / 2);
  }
});
it('a crown is a crown: a band, three points and gaps between them', () => {
  expect(inCrown(0, -0.5)).toBe(true);
  expect(inCrown(0, 0.3)).toBe(true);
  expect(inCrown(0.36, 0)).toBe(false);
  expect(inCrown(0.98, -0.5)).toBe(false);
});
it('hangs over the buses, between its walls, for few triangles', () => {
  for (const span of [12, 24, 36]) {
    const { parts, tris } = made((k) => curtainOf(k, span), room(8, 4));
    const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(C.up + b.min.y).toBeGreaterThan(5.8);
    expect(b.min.x).toBeGreaterThan(-0.01);
    expect(b.max.x).toBeLessThan(span + 0.01);
    expect(tris).toBeLessThan(9000);
  }
});

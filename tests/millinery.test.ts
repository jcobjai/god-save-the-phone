import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { department } from '../src/slice/departments';
import { HATS, hat } from '../src/slice/millinery';
import { made, room } from './lib/rooms';

// GFX-MAP, step 644: a hat was a paper disc with a cone on it.
const q = room(8, 4.2);
const one = (kind: number) => made((k) => k.move(3, 1.5, -2, () => hat(k, kind, 0xc8323a, 0x1c1c22, 0xe8d8b0)), q);
it('six shapes, none of them flat, each with something round it', () => {
  expect(HATS).toBeGreaterThanOrEqual(6);
  const seen = new Set<string>();
  for (let i = 0; i < HATS; i++) {
    const { parts, tris } = one(i);
    const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3()).getSize(new THREE.Vector3());
    expect(tris, String(i)).toBeLessThan(170);
    expect(Math.max(b.x, b.z), String(i)).toBeLessThan(0.45);
    expect(b.y, String(i)).toBeGreaterThan(0.07);
    expect(parts.length, String(i)).toBeGreaterThan(1);
    // Brim or crown: no single height all the way round, or an oval.
    seen.add([b.x, b.y, b.z].map((v) => v.toFixed(2)).join());
  }
  expect(seen.size).toBe(HATS);
});
it('a wall of them is no dearer than the flat ones were', () => {
  const { parts, tris } = made((k, r) => department(k, r, 2, new Rng(3)), q);
  expect(parts.length).toBeGreaterThan(60);
  expect(tris).toBeLessThan(8200);
});

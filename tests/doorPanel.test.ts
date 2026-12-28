import { expect, it } from 'vitest';
import * as THREE from 'three';
import { doorLeaf, LEAVES } from '../src/slice/doorLeaf';
import { KNOCKERS, brassOf, doorPanel, knocker } from '../src/slice/doorPanel';
import { made, room } from './lib/rooms';

// GFX-MAP, step 679: a panel was a box in a dark border, and every door had the same ring.
it('a panel is moulded: it stands proud of the frame, goes in behind it, and faces the street all over', () => {
  const { parts } = made((k) => k.fine(() => doorPanel(k, 0, 0.2, 0.8, 0.28, 0x1c2f4a)), room(6, 4));
  const near = parts.filter((p) => p.g.getAttribute('position').count > 100);
  expect(near.length).toBe(1);
  const { b, g } = near[0]!;
  expect(b.max.z).toBeGreaterThan(0.05);
  expect(b.min.z).toBeLessThan(0.033);
  expect(b.max.x - b.min.x).toBeCloseTo(0.28, 3);
  const at = g.getAttribute('position') as THREE.BufferAttribute;
  const v = (i: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(at, i);
  for (let i = 0; i < at.count; i += 3) expect(new THREE.Triangle(v(i), v(i + 1), v(i + 2)).getNormal(new THREE.Vector3()).z).toBeGreaterThan(0);
});
it('a street has every knocker, some knobs in the middle and some plates, and a door keeps its own', () => {
  const all = Array.from({ length: 80 }, (_, i) => brassOf(i + 1, 0x1c2f4a));
  expect(new Set(all.map((a) => a.knocker)).size).toBe(KNOCKERS);
  for (const has of [all.filter((a) => a.middle).length, all.filter((a) => a.plate).length]) {
    expect(has).toBeGreaterThan(8);
    expect(has).toBeLessThan(50);
  }
  expect(brassOf(12, 5)).toEqual(brassOf(12, 5));
});
it('each knocker is on the wood between the panels, whatever the door', () => {
  for (let i = 0; i < KNOCKERS; i++) for (const L of LEAVES) {
    const { parts } = made((k) => knocker(k, i, L.knocker, 0xd9b65a), room(6, 4));
    const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
    expect(Math.max(-b.min.x, b.max.x)).toBeLessThan(0.065);
    expect(b.max.z).toBeLessThan(0.1);
  }
});
it('a whole door stays light, whichever it is', () => {
  for (let n = 1; n < 40; n++) for (let kind = 0; kind < LEAVES.length; kind++) expect(made((k) => doorLeaf(k, kind, 0x1c2f4a, n, true), room(6, 4)).tris).toBeLessThan(1500);
});

import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { damask, HUNG_FROM, lampsOn } from '../src/slice/damask';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 683: a theatre's foyer had three bare sheets of paint for walls, on the brightest street there is.
const BLUE = 0x22365e;
it('a foyer is hung with figured cloth, lit from its lamps, inside its room', () => {
  for (const q of sizes) expect(misplaced((k, r) => damask(k, r, BLUE), q).slice(0, 2)).toEqual([]);
  const { parts, tris } = made((k, q) => damask(k, q, BLUE), room(8, 4.2));
  expect(tris).toBeLessThan(4500);
  // Many figures, and lighter near a lamp than away from it.
  const cloth = parts.find((p) => p.m === 'shop' && p.b.min.z > -4.2 && p.b.max.z < -4.1 && p.b.max.x - p.b.min.x > 7)!;
  const [at, c] = [cloth.g.getAttribute('position'), cloth.g.getAttribute('color')];
  const near: number[] = [];
  const far: number[] = [];
  const lamps = lampsOn(7.6);
  for (let i = 0; i < at.count; i++) {
    if (at.getY(i) < HUNG_FROM.dado + 0.1 || at.getY(i) > HUNG_FROM.cloth - 0.01) continue;
    const d = Math.min(...lamps.map((l) => Math.hypot(at.getX(i) - 4 - l.u, at.getY(i) - l.v)));
    (d < 0.35 ? near : d > 1.2 ? far : []).push(c.getX(i) + c.getY(i) + c.getZ(i));
  }
  expect(near.length * far.length).toBeGreaterThan(0);
  expect(Math.min(...near)).toBeGreaterThan(Math.max(...far) * 1.2);
});
it('has no cloth on an end that is open, and its lamps glow', () => {
  const q = { ...room(8, 4.2), open: [true, false] as const };
  const { parts } = made((k, r) => damask(k, r, BLUE), q);
  expect(parts.filter((p) => p.b.max.x < q.x0 + 0.2)).toEqual([]);
  expect(parts.some((p) => p.m === 'bulb')).toBe(true);
});
it('is in a theatre, and the whole front is within its budget', () => {
  const mats = new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) });
  const tris = (['CROWN PICTURE HOUSE', 'LANTERN THEATRE', 'THE LAST ACT', 'BEHIND A PILLAR'] as const).map((n) => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: `sg:${n}`, goods: 'theatre', door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
    expect([...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shop')!].some((g) => { g.computeBoundingBox(); return g.getAttribute('position').count > 1200 && g.boundingBox!.max.z - g.boundingBox!.min.z < 0.05; }), n).toBe(true);
    return k.build(mats).children.reduce((s, o) => s + ((o as THREE.Mesh).geometry.index?.count ?? (o as THREE.Mesh).geometry.getAttribute('position').count) / 3, 0);
  });
  expect(Math.max(...tris)).toBeLessThan(22000);
});

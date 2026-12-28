import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Rng } from '../src/core/rng';
import { eateryOf } from '../src/slice/chippy';
import { lookOf } from '../src/slice/dining';
import { poster } from '../src/slice/fryHouse';
import { charcoal, doner, flatbreads, salads, starTiles, tray } from '../src/slice/grillHouse';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';
import { made, room } from './lib/rooms';

// GFX-MAP, step 681: there was no kebab in the kebab shop.
const q = room(6, 4);
const one = (): number => 1;
const span = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
it('the spit stands in its frame, the meat widest near the top, the fire behind it', () => {
  const { parts, tris } = made((k) => doner(k, one, 2, 1, -3.7, 3), q);
  const b = span(parts);
  expect(b.min.y).toBeGreaterThanOrEqual(0.999);
  expect(b.max.y).toBeLessThan(2.0);
  expect(b.max.x - b.min.x).toBeLessThan(0.5);
  const fire = span(parts.filter((p) => p.m === 'bulb'));
  expect(fire.max.z).toBeLessThan(-3.7 - 0.15);
  const meat = parts.map((p) => p.g).sort((a, z) => z.getAttribute('position').count - a.getAttribute('position').count)[0]!.getAttribute('position');
  const wide = (lo: number, hi: number): number => Math.max(...Array.from({ length: meat.count }, (_, i) => (meat.getY(i) > lo && meat.getY(i) < hi ? Math.abs(meat.getX(i) - 2) : 0)));
  expect(wide(1.5, 1.7)).toBeGreaterThan(wide(1.08, 1.18) * 1.3);
  expect(tris).toBeLessThan(900);
});
it('the charcoal is against the wall under its hood, which goes up to the ceiling and not through it', () => {
  for (const w of [0.9, 1.25]) {
    const { parts, tris } = made((k) => charcoal(k, one, 3, -4, w), q);
    const b = span(parts);
    expect(b.min.z).toBeGreaterThanOrEqual(-4);
    expect(b.max.z).toBeLessThan(-4 + 0.76);
    expect(b.max.y).toBeGreaterThan(3);
    expect(b.max.y).toBeLessThan(3.12);
    expect(b.max.x - b.min.x).toBeLessThan(w + 0.16);
    expect(tris).toBeLessThan(2600);
  }
});
it('salad is in its tubs, the back row higher than the front', () => {
  const { parts, tris } = made((k) => salads(k, one, 3, 1.045, -2.5, 1.7, 2), q);
  const b = span(parts);
  expect(b.max.x - b.min.x).toBeLessThan(1.72);
  expect(b.max.y).toBeLessThan(1.045 + 0.4);
  const g = parts.map((p) => p.g).sort((u, v) => v.getAttribute('position').count - u.getAttribute('position').count)[0]!.getAttribute('position');
  const top = (lo: number, hi: number): number => Math.max(...Array.from({ length: g.count }, (_, i) => (g.getZ(i) > lo && g.getZ(i) < hi ? g.getY(i) : 0)));
  expect(top(-2.72, -2.5)).toBeGreaterThan(top(-2.45, -2.26) + 0.05);
  expect(tris).toBeLessThan(700);
});
it('tiles fill their wall, a tray hangs flat on it, bread lies on the counter', () => {
  const t = span(made((k) => starTiles(k, 0.5, 5.5, 1, 2.1, 1), q).parts);
  expect(t.max.x - t.min.x).toBeCloseTo(5, 3);
  expect(t.max.z).toBeLessThan(0.012);
  const d = span(made((k) => tray(k, 0.3), q).parts);
  expect(d.max.x).toBeCloseTo(0.3, 2);
  expect(d.min.z).toBeGreaterThan(0);
  expect(d.max.z).toBeLessThan(0.03);
  expect(span(made((k) => flatbreads(k, one, 2, 1, -2), q).parts).min.y).toBeGreaterThanOrEqual(1);
});
it('has its own posters', () => {
  const own = eateryOf(lookOf('sg:MANGAL & MATE'))!;
  expect(own.kind).toBe('grill');
  for (let n = 0; n < own.items.length; n++) {
    const b = span(made((k) => poster(k, n, 0.64, 0.85, own), q).parts);
    expect(b.max.x).toBeLessThanOrEqual(0.3201);
    expect(b.max.y).toBeLessThanOrEqual(0.4251);
  }
});
it('neither takeaway has anything that blows in the wind, deep or shallow, wide or narrow', () => {
  for (const name of ['MANGAL & MATE', 'BATTER & BANTER']) for (const w of [4, 5.5, 8]) for (const depth of [1.6, 2.6, 4]) {
    const k = new Kit();
    k.lean = true;
    shopfront(k, w, { id: 't', paint: 1, accent: 2, sign: `sg:${name}`, goods: 'fryer', door: 0.5, lights: 4, riser: 0.35, depth }, new Rng(7));
    const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
    expect(parts.has('blown'), `${name} ${w} ${depth}`).toBe(false);
    expect([...parts.values()].flat().reduce((t, g) => t + g.getAttribute('position').count / 3, 0)).toBeLessThan(22000);
  }
});

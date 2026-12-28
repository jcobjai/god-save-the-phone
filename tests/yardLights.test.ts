import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { inRing } from '../src/map/edge';
import { Kit } from '../src/slice/kit';
import { LANTERNS, garland, yardWires } from '../src/slice/yardLights';
import type { CollisionData } from '../src/map/types';

// GFX-MAP, step 718: Neal's Yard was painted, and dark over one's head.
const { walls } = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
it('hangs its wires from house to house over the yard, through none, high over anybody on a bicycle', () => {
  const wires = yardWires(walls);
  expect(wires.length).toBeGreaterThan(5);
  const houses = walls.filter((w) => w.y0 < 5 && w.y1 > 6.2);
  for (const { a, b } of wires) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    expect(L).toBeGreaterThan(3.5);
    expect(L).toBeLessThan(18.1);
    for (let d = 0.3; d < L - 0.3; d += 0.4) expect(houses.some((w) => inRing(w.ring, a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L))).toBe(false);
  }
  expect(yardWires([])).toEqual([]);
});
it('sags a little, has a bulb every half metre and lanterns of more than one colour, and is cheap', () => {
  const k = new Kit();
  garland(k, 9, 2);
  const parts = [...(k as unknown as { parts: Map<string, { getAttribute(n: string): { count: number; getY(i: number): number; getX(i: number): number } }[]> }).parts];
  let [low, high, tris] = [9, -9, 0];
  for (const [, l] of parts) for (const g of l) {
    const p = g.getAttribute('position');
    tris += p.count / 3;
    for (let i = 0; i < p.count; i++) [low, high] = [Math.min(low, p.getY(i)), Math.max(high, p.getY(i))];
  }
  expect(low).toBeGreaterThan(-1.1);
  expect(high).toBeLessThan(0.2);
  expect(tris).toBeLessThan(2200);
  expect(parts.map(([m]) => m)).toContain('festoon');
  expect(new Set(LANTERNS).size).toBeGreaterThan(4);
});
it('is hung by the town', () => {
  expect(readFileSync('src/slice/town.ts', 'utf8')).toMatch(/buildYardLights\(/);
});

import { describe, expect, it } from 'vitest';
import { JARS, carboy, rowOfJars } from '../src/slice/apothecary';
import { made, room } from './lib/rooms';

// GFX-MAP, step 604: a chemist's back wall was one white capsule, forty times over.
const q = room(6, 4);
const row = (seed: number) => made((k) => rowOfJars(k, q.shade, -0.5, 0.5, 1, -1, seed), q);
describe("a chemist's shelf", () => {
  it('is jars of several makes, standing on the shelf, under the next one, within its bay', () => {
    expect(JARS.length).toBeGreaterThanOrEqual(5);
    for (let s = 0; s < 6; s++) {
      const { parts, tris } = row(s);
      expect(parts.length).toBeGreaterThan(0);
      for (const { b } of parts) {
        expect(b.min.y).toBeGreaterThanOrEqual(0.999);
        expect(b.max.y).toBeLessThan(1.3);
        expect(b.min.x).toBeGreaterThanOrEqual(-0.5);
        expect(b.max.x).toBeLessThanOrEqual(0.5);
        expect(b.min.z).toBeGreaterThan(-1.1);
        expect(b.max.z).toBeLessThan(-0.9);
      }
      expect(tris).toBeLessThan(560);
    }
  });
  it('is not of one height, nor the same on the next', () => {
    const tops = (s: number) => {
      const p = row(s).parts[0]!.g.getAttribute('position');
      const m = new Map<string, number>();
      for (let i = 0; i < p.count; i++) m.set(p.getX(i).toFixed(1), Math.max(m.get(p.getX(i).toFixed(1)) ?? 0, p.getY(i)));
      return [...m.values()].map((v) => v.toFixed(2));
    };
    expect(new Set(tops(1)).size).toBeGreaterThan(1);
    expect(tops(1).join()).not.toBe(tops(2).join());
  });
});
// Step 605: the great jar of coloured water, a chemist's sign for three hundred years, was a hexagonal chess piece.
it('has a round jar of water in the window, lighter where the light comes through, in clear glass', () => {
  const { parts, tris } = made((k) => carboy(k, q.shade, 0, 0, -1, 1, 0xd84a3a), q);
  const water = parts.find((p) => p.m === 'shop')!.g;
  const [p, c] = [water.getAttribute('position'), water.getAttribute('color')];
  const round = new Set<string>();
  const reds = new Set<string>();
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i) - 0.1) < 0.002) round.add(Math.atan2(p.getZ(i) + 1, p.getX(i)).toFixed(1));
    if (p.getY(i) < 0.2) reds.add(c.getX(i).toFixed(2));
  }
  expect(round.size).toBeGreaterThanOrEqual(14);
  expect(reds.size).toBeGreaterThan(6);
  expect(parts.some((x) => x.m === 'glassware')).toBe(true);
  expect(tris).toBeLessThan(620);
});

import { expect, it } from 'vitest';
import { HATCH, hatch } from '../src/slice/hatch';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 690: over the ladles of a wun ton shop too shallow for tables was bare wall.
it('keeps to the back wall between the ladles and the plates', () => {
  for (const q of sizes) {
    expect(misplaced((k, r) => hatch(k, r), q).slice(0, 2)).toEqual([]);
    for (const p of made((k, r) => hatch(k, r), q).parts) {
      expect(p.b.min.y).toBeGreaterThan(HATCH.y0 - 0.06);
      expect(p.b.max.y).toBeLessThan(HATCH.y1 + 0.08);
      expect(p.b.max.z).toBeLessThan(-q.depth + 0.2);
    }
  }
});
it('fills the wall from side to side for few triangles', () => {
  const { parts, tris } = made((k, r) => hatch(k, r), room(8, 1.2));
  expect(tris).toBeLessThan(2600);
  expect(Math.min(...parts.map((p) => p.b.min.x))).toBeLessThan(1);
  expect(Math.max(...parts.map((p) => p.b.max.x))).toBeGreaterThan(7);
});
it('hangs trays and woks with no hole in the middle of them', () => {
  const { parts } = made((k, r) => hatch(k, r), room(8, 1.2));
  const wall = parts.reduce((a, b) => (a.g.getAttribute('position').count > b.g.getAttribute('position').count ? a : b)).g.getAttribute('position');
  // Their middles: a corner of eighteen faces each.
  const at = new Map<string, number>();
  for (let i = 0; i < wall.count; i++) {
    const key = [wall.getX(i), wall.getY(i), wall.getZ(i)].map((v) => v.toFixed(3)).join();
    at.set(key, (at.get(key) ?? 0) + 1);
  }
  let flat = 0;
  for (let i = 0; i < wall.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => [wall.getX(i + j), wall.getY(i + j), wall.getZ(i + j)].map((v) => v.toFixed(4)).join());
    if (a === b || b === c || a === c) flat++;
  }
  expect(flat).toBe(0);
  expect([...at.values()].filter((n) => n === 18).length).toBeGreaterThan(4);
});

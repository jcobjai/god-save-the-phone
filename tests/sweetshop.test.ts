import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { ARTS, SORTS, cartons, luggage, pickAndMix, sweetSteps } from '../src/slice/sweetshop';
import { made, misplaced, room } from './lib/rooms';

// GFX-MAP, step 569: a sweet shop's wall was boxes of one colour with a blank square on each, and its tubs held packing chips.
const q = room(8, 4.2);
it('has a picture on every carton, several kinds of them', () => {
  expect(new Set(SORTS.map((s) => s.art)).size).toBe(Object.keys(ARTS).length);
  for (const [name, polys] of Object.entries(ARTS)) for (const [, pts] of polys) for (const [u, v] of pts) {
    expect(Math.abs(u), name).toBeLessThan(0.46);
    expect(v > 0.04 && v < 0.96, name).toBe(true);
  }
  // Every sort can be told from its own card.
  for (const s of SORTS) for (const c of s.inks) expect(c).not.toBe(s.card);
});
it('stacks them in runs of one sort, within the room, for fewer triangles than the plain boxes were', () => {
  const { parts, tris } = made((k, r) => cartons(k, r, new Rng(3)), q);
  for (const { b } of parts) {
    expect(b.min.x).toBeGreaterThan(q.x0 - 0.02);
    expect(b.max.x).toBeLessThan(q.x1 + 0.02);
    expect(b.min.z).toBeGreaterThan(-q.depth - 0.02);
    expect(b.max.y).toBeLessThan(3.12);
  }
  expect(parts.length).toBeLessThan(80);
  expect(tris).toBeGreaterThan(3000);
  expect(tris).toBeLessThan(9000);
});
it('sells sweets by the tub, one kind in each, heaped and not over the edge', () => {
  for (let kind = 0; kind < 4; kind++) {
    const { parts, tris } = made((k) => pickAndMix(k, 0, 0, 0, kind, new Rng(kind)), q);
    expect(tris, `${kind}`).toBeLessThan(260);
    for (const { b } of parts) expect(Math.max(Math.abs(b.min.x), b.max.x, Math.abs(b.min.z), b.max.z)).toBeLessThan(0.21);
  }
});
it('hangs up a suitcase with ribs, a handle and wheels', () => {
  const { parts } = made((k) => luggage(k, 0, 1.95, -0.2, 0xff2f7a), q);
  expect(parts.length).toBeGreaterThan(6);
  for (const { b } of parts) expect(b.max.z).toBeLessThan(-0.05);
});
// Many cartons in one part: one that reaches out of a slanted room must not take all the others of its colour with it.
it('leaves out only the cartons that reach outside', () => {
  const all = made((k, r) => cartons(k, r, new Rng(3)), q);
  const cut = made((k, r) => k.within(-4.2, 0, () => cartons(k, r, new Rng(3)), 0.6, 7.4), q);
  expect(cut.tris).toBeLessThan(all.tris * 0.95);
  expect(cut.tris).toBeGreaterThan(all.tris * 0.55);
  for (const { b } of cut.parts) expect(b.min.x > 0.57 && b.max.x < 7.43).toBe(true);
});
// Step 707: the pink block the tubs stood on ran across the way in, and the upper row stood on nothing.
it('has steps for its tubs, clear of the door', () => {
  for (const door of [0.2, 0.5, 0.8]) {
    const at = room(6, 3, door);
    const { parts } = made((k, r) => sweetSteps(k, r), at);
    expect(misplaced((k, r) => sweetSteps(k, r), at)).toEqual([]);
    for (const [z, y] of [[-0.285, 0.62], [-0.655, 0.95]] as const) expect(parts.some(({ b }) => Math.abs(b.max.y - y) < 0.001 && b.min.z < z - 0.15 && b.max.z > z + 0.15), `${y}`).toBe(true);
  }
});
it('has jars one can see the sweets in: three colours lying every way in each', () => {
  const { parts } = made((k, r) => cartons(k, r, new Rng(3)), room(3, 2.4));
  expect(parts.some((p) => new Set(Array.from({ length: p.g.getAttribute('color').count }, (_, i) => p.g.getAttribute('color').getX(i).toFixed(2))).size > 20)).toBe(true);
});

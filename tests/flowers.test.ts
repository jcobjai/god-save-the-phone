import { expect, it } from 'vitest';
import { BUNCH, BUNCHES, HANGING, bunch, hanging } from '../src/slice/flowers';
import { Kit } from '../src/slice/kit';
import { STAND_MODELS } from '../src/slice/stands';
import { flowerShop } from '../src/slice/stockists';
import { made, room } from './lib/rooms';

// GFX-MAP, step 493: the flowers were octahedra on pails. They are painted now, on one sheet with nothing round them.
const kit = (build: (k: Kit) => void) => {
  const k = new Kit();
  k.lean = true;
  build(k);
  return k.pack(false) as unknown as { name: string; position: Float32Array }[];
};

it('a bunch stands on its foot, faces who looks, and costs next to nothing', () => {
  const parts = kit((k) => bunch(k, 3, 1, 0.5, -1, 0.5));
  expect(parts.map((p) => p.name)).toEqual(['bunches']);
  const p = parts[0]!.position;
  const at = (a: number) => Array.from(p).filter((_, i) => i % 3 === a);
  expect(p.length / 9).toBeLessThanOrEqual(12);
  expect(Math.min(...at(1))).toBeGreaterThan(0.42);
  expect(Math.min(...at(1))).toBeLessThan(0.52);
  expect(Math.max(...at(1))).toBeGreaterThan(0.92);
  expect(Math.max(...at(1))).toBeLessThan(1.1);
});

it('every kind has its own place on the sheet', () => {
  expect(BUNCHES).toBe(16);
  expect(BUNCH.w % BUNCH.cell[0]).toBe(0);
  expect(BUNCH.h % BUNCH.cell[1]).toBe(0);
  expect((BUNCH.w / BUNCH.cell[0]) * (BUNCH.h / BUNCH.cell[1])).toBe(BUNCHES + HANGING);
});

// Step 496: what hung was diamonds folded out of green paper.
it('what hangs goes down from the rim of its pot, with a tuft over it', () => {
  for (let i = 0; i < HANGING; i++) {
    const parts = kit((k) => hanging(k, i, 1, 2.5, -1, 0.8));
    expect(parts.map((p) => p.name)).toEqual(['bunches']);
    const ys = Array.from(parts[0]!.position).filter((_, n) => n % 3 === 1);
    expect(parts[0]!.position.length / 9).toBeLessThanOrEqual(8);
    expect(Math.min(...ys)).toBeLessThan(2.0);
    expect(Math.max(...ys)).toBeGreaterThan(2.55);
    expect(Math.max(...ys)).toBeLessThan(2.75);
  }
});

it('a flower shop and its stand on the pavement are full of them, the stand in what takes the daylight', () => {
  const inside = made(flowerShop, room(7.5, 4.2)).k.pack(false) as unknown as { name: string; position: Float32Array }[];
  expect(inside.find((p) => p.name === 'bunches')!.position.length / 9).toBeGreaterThan(200);
  const out = kit((k) => STAND_MODELS['stand_blooms']!(k));
  expect(out.find((p) => p.name === 'bunchesOut')!.position.length / 9).toBeGreaterThan(60);
  expect(out.some((p) => p.name === 'bunches')).toBe(false);
});

import { expect, it } from 'vitest';
import { OVERHEAD, ceiling } from '../src/slice/ceilings';
import { made, misplaced, sizes } from './lib/rooms';

// GFX-MAP, step 650: every shop's ceiling was one flat colour.
const over = (goods: string) => (k: Parameters<typeof ceiling>[0], q: (typeof sizes)[number]): void => ceiling(k, { x0: q.x0, x1: q.x1, depth: q.depth, open: [false, false] }, goods, 0xe8dcc8, q.look);
it('there is something overhead in every trade of it, out of the way and inside the room', () => {
  for (const goods of Object.keys(OVERHEAD)) for (const q of sizes) {
    expect(misplaced(over(goods), q), goods).toEqual([]);
    const { parts, tris } = made(over(goods), q);
    if (q.depth >= 1.6) expect(tris, goods).toBeGreaterThan(20);
    expect(tris, goods).toBeLessThan(260);
    for (const p of parts) expect(p.b.min.y, goods).toBeGreaterThan(2.7);
  }
});
it('one tile is missing where everything is cheap, and there is none where nothing was asked', () => {
  const q = sizes.at(-1)!;
  const g = made(over('piles'), q).parts[0]!.g;
  const tone = g.userData.marks as number[];
  let dark = 0;
  for (let i = 0; i < tone.length; i += 9) if (tone[i]! < 0.03) dark++;
  expect(dark).toBe(2);
  expect(made(over('pub'), q).tris).toBe(0);
});

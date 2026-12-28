import { expect, it } from 'vitest';
import { pearlParlour } from '../src/slice/pearls';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 488: pearl clutchers, on Old Compton Street, was a white room with cups along the glass and nothing to be clutched.
it('a hand clutches its pearls in the window, under a necklace of lamps', () => {
  const { parts, tris } = made(pearlParlour, room(6.4, 4));
  const beads = parts.filter((p) => p.m === 'bulb' && p.b.max.x - p.b.min.x < 0.3 && p.b.min.y > 2);
  expect(beads.length).toBeGreaterThan(20);
  // It hangs: lowest between its hooks.
  const y = beads.map((p) => p.b.min.y);
  expect(Math.max(...y) - Math.min(...y)).toBeGreaterThan(0.25);
  expect(tris).toBeGreaterThan(1500);
  // (Step 693: 11,500 before one could see into its cups and jars; there is one such shop, and 22,000 for a whole one.)
  expect(tris).toBeLessThan(12500);
});
it('keeps to the room', () => {
  for (const q of sizes) expect(misplaced(pearlParlour, q).slice(0, 2)).toEqual([]);
});

import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { hands } from '../src/slice/frontJob';

// GFX-MAP, step 397: two threads built the street whatever the machine; with four it stands in three fifths of the time.
describe('how many threads build fronts', () => {
  it('goes by the machine, and leaves it room for the game itself', () => {
    expect([undefined, 2, 4, 6, 8, 10, 16, 64].map(hands)).toEqual([2, 2, 2, 2, 3, 4, 4, 4]);
    expect(GFX.fronts.workers).toEqual([2, 4]);
  });
});

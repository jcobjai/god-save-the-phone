import { describe, expect, it } from 'vitest';
import { roofStays } from '../src/slice/party';

// GFX-MAP, step 298: a flat roof went with the old front wherever its corners were at the fronts of a small house, and
// nothing is built for it: the sun shone into the rooms from above.
describe('the flat roof of a house whose fronts are rebuilt', () => {
  const own: [number, number][] = [[0, 0], [8, 0], [8, -5.2]];
  it('stays', () => {
    expect(roofStays(13.4, 8, 13.4, 1, own)).toBe(true);
    expect(roofStays(13.4, 8, 13.7, 1, own)).toBe(true);
  });
  it('stays where it is the lower house’s next door or across a corner', () => {
    expect(roofStays(13.4, 8, 10, 1, [[8, 0], [15, 0], [15, -6]])).toBe(true);
    expect(roofStays(13.4, 8, 10, 1, [[0, 0], [0, 5], [8, 5]])).toBe(true);
  });
  it('is not a coping, a ceiling, a wall, or a floor inside the new front', () => {
    expect(roofStays(13.4, 8, 13.4, 1, [[0, 0], [8, 0], [8, -0.4]])).toBe(false);
    expect(roofStays(13.4, 8, 13.4, -1, own)).toBe(false);
    expect(roofStays(13.4, 8, 13.4, 0.1, own)).toBe(false);
    expect(roofStays(13.4, 8, 10.7, 1, own)).toBe(false);
  });
});

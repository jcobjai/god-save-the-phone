import { expect, it } from 'vitest';
import { endHidden } from '../src/slice/party';

// GFX-MAP, step 422: a shop gave its corner to one whose own room there was built over by a third house, so nobody's room stood behind the glass.
it('says how much of a front, from the end asked for, stands behind other houses', () => {
  expect(endHidden([[0, 6.54]], 7.4, 0)).toBeCloseTo(6.54);
  expect(endHidden([[0, 6.54]], 7.4, 1)).toBe(0);
  expect(endHidden([[1, 2], [5, 7.4]], 7.4, 0)).toBe(0);
  expect(endHidden([[1, 2], [5, 7.4]], 7.4, 1)).toBeCloseTo(2.4);
  expect(endHidden([], 7.4, 0)).toBe(0);
});

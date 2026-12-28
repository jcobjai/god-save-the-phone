import { expect, it } from 'vitest';
import { endsAt } from '../src/slice/party';
import { WALLS, byHand } from '../src/slice/stretch';

// GFX-MAP, step 451: the side of the record shop's house, taken for a free end, came 3.2 m round the corner and across the shop.
it('a wall that meets the hand-built street at an end is not free there', () => {
  expect(endsAt([316.91, 72.03], WALLS)).toBe(true);
  expect(endsAt([322.07, 69.05], WALLS)).toBe(true);
  expect(endsAt([325.49, 77.37], WALLS)).toBe(false);
  expect(endsAt([320.89, 80], WALLS)).toBe(false);
  expect(endsAt([316.91, 72.03], [])).toBe(false);
});

// Step 452: two walls at its ends were left alone as if the hand-built street had them, and nobody built them.
it('only what is built by hand is left alone', () => {
  for (const { a, b } of WALLS) expect(byHand((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)).toBe(true);
  expect(byHand((327.3 + 322.1) / 2, (65.9 + 69) / 2)).toBe(false);
  expect(byHand((291.4 + 288) / 2, (87.7 + 89.7) / 2)).toBe(false);
});

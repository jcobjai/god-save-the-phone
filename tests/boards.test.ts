import { expect, it } from 'vitest';
import { BOARDS } from '../src/slice/boards';
import { PICTURES } from '../src/slice/prints';

// GFX-MAP, step 482: the boards over the counters and in the pubs were written in letters of no alphabet.
it('every board has words for its lines, short enough for it, and none twice on one board', () => {
  for (const [kind, n, long] of [['slate', 4, 15], ['dishes', 4, 15], ['bowls', 4, 15], ['chalk', 6, 14]] as const) {
    expect(BOARDS[kind].length).toBe(PICTURES[kind].length);
    for (const b of BOARDS[kind]) {
      expect(b.length).toBe(n);
      expect(new Set(b.map(([what]) => what)).size).toBe(n);
      for (const [what, cost] of b) {
        expect(what.length, what).toBeLessThanOrEqual(long);
        expect(what).toMatch(/^[a-z][a-z ,']+$/);
        expect(cost).toMatch(/^\d{1,2}\.\d\d$/);
      }
    }
  }
});

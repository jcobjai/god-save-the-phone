import { expect, it } from 'vitest';
import { PICTURES } from '../src/slice/prints';
import { BOOKS, GIGS_BILLED, OLD_CAPTIONS, RECORDS } from '../src/slice/titles';

// GFX-MAP, step 483: books, records and a bar's posters had titles in letters of no alphabet.
it('every book, record, poster and old picture is called something of its own that fits on it', () => {
  expect([BOOKS.length, RECORDS.length, GIGS_BILLED.length, OLD_CAPTIONS.length]).toEqual([PICTURES.cover.length, PICTURES.sleeve.length, PICTURES.gig.length, PICTURES.old.length]);
  for (const l of [BOOKS.map((b) => b[0] + b[1]), RECORDS, GIGS_BILLED.map((b) => b[0]), OLD_CAPTIONS]) expect(new Set(l).size).toBe(l.length);
  for (const [a, b, of] of BOOKS) for (const [s, n] of [[a, 9], [b, 10], [of, 14]] as const) expect(s.length, s).toBeLessThanOrEqual(n);
  for (const s of RECORDS) expect(s.length, s).toBeLessThanOrEqual(15);
  for (const [who, ...rest] of GIGS_BILLED) {
    expect(who!.length, who).toBeLessThanOrEqual(16);
    expect([2, 3]).toContain(rest.length);
    for (const s of rest) expect(s.length, s).toBeLessThanOrEqual(24);
  }
});

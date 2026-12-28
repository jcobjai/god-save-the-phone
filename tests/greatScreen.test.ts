import { expect, it } from 'vitest';
import { SCREEN } from '../src/config';
import { ADS, across, cornerSet, screenGlow, showing } from '../src/slice/greatScreen';
import { made, misplaced, room, sizes } from './lib/rooms';

it('shows every advertisement in turn, for as long as it says, all over the wall at once (GFX-MAP, step 414)', () => {
  const seen = new Set<number>();
  for (let t = 0; t < ADS.length * SCREEN.each; t += SCREEN.each / 4) {
    const s = showing(t + 0.01);
    seen.add(s.ad);
    expect(s.far).toBeGreaterThanOrEqual(0);
    expect(s.far).toBeLessThan(1);
  }
  expect(seen.size).toBe(ADS.length);
  expect(showing(ADS.length * SCREEN.each + 1).ad).toBe(0);
});

it('is one picture over its fronts: each takes up where the last leaves off, the middle one round the middle (step 414)', () => {
  expect(across(1, 0.5)).toBeCloseTo(0);
  for (const n of [0, 1]) expect(across(n + 1, 0) - across(n, 1)).toBeCloseTo(0);
  expect(across(0, 0)).toBeLessThan(across(2, 1));
});

it('lights the pavement in its own colour, with no jump from one advertisement to the next (step 414)', () => {
  let last = screenGlow(0);
  for (let t = 0.02; t < ADS.length * SCREEN.each; t += 0.02) {
    const c = screenGlow(t);
    for (let i = 0; i < 3; i++) expect(Math.abs(c[i]! - last[i]!)).toBeLessThan(0.12);
    last = c;
  }
  const [red, white] = [screenGlow(SCREEN.each * 1.5), screenGlow(SCREEN.each * 5.5)];
  expect(red[0]).toBeGreaterThan(red[2] * 2);
  expect(white[0]).toBeCloseTo(white[2], 1);
});

it('is on in the corner of places that have one, inside the room, and nowhere else (step 415)', () => {
  for (const q of sizes) expect(misplaced((k, r) => cornerSet(k, r, 'wash'), q)).toEqual([]);
  expect(made((k, r) => cornerSet(k, r, 'wash'), room(7.5, 4.2)).parts.length).toBeGreaterThan(2);
  expect(made((k, r) => cornerSet(k, r, 'books'), room(7.5, 4.2)).parts.length).toBe(0);
});

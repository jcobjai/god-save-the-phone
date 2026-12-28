import { describe, expect, it } from 'vitest';
import { BEACONS } from '../src/config';
import { Beacons, Searchlight, flash } from '../src/gfx/beacons';

// GFX-MAP, step 180: the Patrol's lights changed colour and lit nothing.
describe('the searchlight', () => {
  it('is as wide where it lands as it is said to be, and is off when it is not said to be on', () => {
    const s = new Searchlight();
    expect(s.at.w).toBe(0);
    s.aim(0, 58, 0, 30, 0.2, 0, 9, 2);
    expect(s.at.w).toBe(2);
    const d = Math.hypot(30, 57.8);
    expect(s.axis.length()).toBeCloseTo(1);
    expect(s.widen.value * d).toBeCloseTo(9);
    s.off();
    expect(s.at.w).toBe(0);
  });
});

describe('the flashing lights', () => {
  it('go one after the other, never both, never harder than three flashes a second', () => {
    let rises = 0;
    let was = 0;
    for (let i = 0; i <= 600; i++) {
      const [a, b] = flash(i / 60);
      expect(a * b).toBe(0);
      expect(Math.max(a, b)).toBeLessThanOrEqual(1);
      if (a > 0.5 && was <= 0.5) rises++;
      expect(Math.abs(a - was)).toBeLessThan(0.5);
      was = a;
    }
    expect(rises / 10).toBeGreaterThan(1.5);
    expect(rises / 10).toBeLessThan(3);
  });
  it('are kept for the nearest when there are more than can be shown', () => {
    const b = new Beacons();
    b.begin(0, 0);
    for (let i = 0; i < BEACONS.most + 3; i++) b.add(60 - i * 5, 1.5, 0, 1, 0, 0, 1);
    expect(b.count).toBe(BEACONS.most);
    const xs = Array.from({ length: b.count }, (_, i) => b.at[i]!.x);
    expect(Math.max(...xs)).toBeLessThan(60 - 2 * 5);
    b.begin(0, 0);
    expect(b.count).toBe(0);
  });
  it('are not spent on what is too far to light anything seen, or on what is out', () => {
    const b = new Beacons();
    b.begin(0, 0);
    b.add(BEACONS.from + 1, 1, 0, 1, 1, 1, 1);
    b.add(3, 1, 0, 1, 1, 1, 0);
    expect(b.count).toBe(0);
  });
});

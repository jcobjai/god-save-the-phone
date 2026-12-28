import { describe, expect, it } from 'vitest';
import { brakesOn } from '../src/sim/brakes';

describe('a Patrol car shows its brake lamps when it is slowing (GFX-MAP, step 24)', () => {
  it('on when it wants to go slower than it is going', () => {
    expect(brakesOn(12, 0)).toBe(true);
    expect(brakesOn(12, 8)).toBe(true);
  });
  it('off when it is speeding up, holding its speed, or parked', () => {
    expect(brakesOn(5, 12)).toBe(false);
    expect(brakesOn(12, 12)).toBe(false);
    expect(brakesOn(12, 11.99)).toBe(false);
    expect(brakesOn(0, 0)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { batteryPack } from '../src/slice/pack';

// GFX-MAP, step 173: the battery to pick up was an eight-sided can.
describe('the battery', () => {
  const k = new Kit();
  batteryPack(k);
  const parts = k.pack(false);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (let i = 0; i < p.position.length; i++) [lo[i % 3], hi[i % 3]] = [Math.min(lo[i % 3]!, p.position[i]!), Math.max(hi[i % 3]!, p.position[i]!)];
  it('is as big as the can was, from its foot up, and centred on where it turns', () => {
    expect(lo[1]).toBeCloseTo(0, 1);
    expect(hi[1]).toBeGreaterThan(0.5);
    expect(hi[1]).toBeLessThan(0.7);
    for (const i of [0, 2]) {
      expect(hi[i]! - lo[i]!).toBeGreaterThan(0.12);
      expect(Math.max(-lo[i]!, hi[i]!)).toBeLessThan(0.21);
      expect(Math.abs(hi[i]! + lo[i]!)).toBeLessThan(0.04);
    }
  });
  it('has its charge lights, in a material of their own, and is cheap', () => {
    expect(parts.some((p) => p.name === 'charge')).toBe(true);
    expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(2500);
  });
});

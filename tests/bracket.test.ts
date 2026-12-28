import { describe, expect, it } from 'vitest';
import { ancon } from '../src/slice/bracket';
import { doorcase } from '../src/slice/house';
import { made, room } from './lib/rooms';

// GFX-MAP, step 591: what held up the ends of every shop's board was three rounded blocks like pillows on a shelf.
describe('the bracket at the end of a shop\'s board', () => {
  const { parts, tris } = made((k) => ancon(k, 'paint', 0, 0, 0, 0.34, 0.68, 0.46, 0x808080), room(5, 3));
  const body = parts[0]!;
  it('is a scroll: far out above, narrow in the waist, out again at the foot', () => {
    const pos = body.g.getAttribute('position');
    const out = (a: number, b: number): number => {
      let m = 0;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) >= a && pos.getY(i) <= b) m = Math.max(m, pos.getZ(i));
      return m;
    };
    expect(out(0.45, 0.62)).toBeGreaterThan(0.44);
    expect(out(0.13, 0.24)).toBeLessThan(0.24);
    expect(out(0.02, 0.1)).toBeGreaterThan(out(0.13, 0.24));
  });
  it('is round where it curls: light turns over it bit by bit', () => {
    const n = body.g.getAttribute('normal');
    const ups = new Set(Array.from({ length: n.count }, (_, i) => n.getY(i).toFixed(1)));
    expect(ups.size).toBeGreaterThan(9);
  });
  it('keeps to its place and costs little more than the blocks did (244)', () => {
    for (const { b } of parts) {
      expect(Math.max(-b.min.x, b.max.x)).toBeLessThanOrEqual(0.2);
      expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
      expect(b.max.y).toBeLessThanOrEqual(0.7);
      expect(b.max.z).toBeLessThan(0.5);
    }
    expect(tris).toBeLessThan(290);
  });
});
// Step 592: the hood over a front door stood on three steps of toy bricks a side.
it('a front door\'s hood stands on two such scrolls, small teeth under its edge', () => {
  const { parts } = made((k) => doorcase(k, 0, 1, 'granite', 0xc8c4b8), room(5, 3));
  const scrolls = parts.filter(({ g, b }) => b.max.y < 3.21 && b.min.y > 2.6 && new Set(Array.from({ length: g.getAttribute('normal').count }, (_, i) => g.getAttribute('normal').getY(i).toFixed(1))).size > 9);
  expect(new Set(scrolls.map(({ b }) => Math.sign(b.min.x + b.max.x))).size).toBe(2);
  for (const { b } of scrolls) { expect(b.max.x - b.min.x).toBeLessThan(0.17); expect(b.max.z).toBeLessThan(0.5); }
  expect(parts.filter(({ b }) => b.max.x - b.min.x < 0.07 && b.min.y > 3.1 && b.max.y < 3.22 && b.max.z > 0.4).length).toBeGreaterThan(8);
});

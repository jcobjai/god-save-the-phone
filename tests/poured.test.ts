import { describe, expect, it } from 'vitest';
import { COCKTAILS, cocktail, pint } from '../src/slice/poured';
import { made, room } from './lib/rooms';

// GFX-MAP, step 599: a bar's drinks were pink and orange lampshades, a pub's pints brown pegs.
const q = room(5, 4);
const size = (parts: ReturnType<typeof made>['parts']) => ({
  y0: Math.min(...parts.map((p) => p.b.min.y)), y1: Math.max(...parts.map((p) => p.b.max.y)),
  r: Math.max(...parts.flatMap((p) => [p.b.max.x, -p.b.min.x, p.b.max.z, -p.b.min.z])),
});
describe('what is poured', () => {
  it('cocktails are four kinds, in clear glass, each with something in it', () => {
    expect(COCKTAILS.length).toBe(4);
    for (const [i, kind] of COCKTAILS.entries()) {
      const { parts, tris } = made((k) => cocktail(k, q.shade, 0, 1, 0, i), q);
      expect(parts.some((p) => p.m === 'glassware'), kind).toBe(true);
      expect(tris, kind).toBeLessThan(190);
      const { y0, y1, r } = size(parts);
      expect(y0).toBeGreaterThanOrEqual(0.999);
      expect(y1).toBeGreaterThan(1.07);
      expect(y1).toBeLessThan(1.24);
      expect(r).toBeLessThan(0.08);
    }
  });
  it('a pint has a head on it, or is half drunk', () => {
    const full = made((k) => pint(k, q.shade, 0, 1, 0, 0xc9852a, 1), q);
    const less = made((k) => pint(k, q.shade, 0, 1, 0, 0xc9852a, 0.4), q);
    const beer = (m: typeof full) => Math.max(...m.parts.filter((p) => p.m === 'shop').map((p) => p.b.max.y));
    expect(beer(full)).toBeGreaterThan(beer(less) + 0.05);
    expect(size(full.parts).y1).toBeCloseTo(size(less.parts).y1, 1);
    expect(full.tris).toBeLessThan(120);
  });
});
import { publicTable, stool, tableLamp } from '../src/slice/poured';
describe('and what it stands on', () => {
  it('a pub\'s stool has three legs and a padded top; its table an iron foot', () => {
    const s = made((k) => stool(k, q.shade, 0, 0, 0x7a1c1c), q);
    expect(size(s.parts).y0).toBeCloseTo(0, 2);
    expect(size(s.parts).y1).toBeCloseTo(0.48, 1);
    expect(s.tris).toBeLessThan(190);
    const t = made((k) => publicTable(k, q.shade, 0, 0), q);
    expect(size(t.parts).y0).toBeCloseTo(0, 2);
    expect(size(t.parts).y1).toBeCloseTo(0.755, 2);
    expect(t.tris).toBeLessThan(330);
  });
  it('a bar\'s table has a lamp that stands on it', () => {
    const { parts } = made((k) => tableLamp(k, 0, 1, 0, 0xff5aa0), q);
    expect(size(parts).y0).toBeCloseTo(1, 3);
    expect(parts.some((p) => p.m === 'bulb')).toBe(true);
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { type Behind, seenFrom, spansBehind, spansRaised } from '../src/slice/behind';

// GFX-MAP, step 470: a house with a shed or a shop of one storey right before it: what of it stands over that was the bake's flat wall.
type W = Parameters<typeof spansBehind>[0][number];
const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): W => ({ ring: [x0, z0, x1, z0, x1, z1, x0, z1], y0, y1 });
const O = GFX.behind;
const long = (q: Behind): number => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);

describe('a house behind a lower one', () => {
  const house = box(0, 0, 10, 10, 0, 12);
  it('has a wall over its roof, along as much as it covers, looking out over it', () => {
    const s = spansBehind([house, box(2, 10, 8, 12, 0, 3)], O);
    expect(s).toHaveLength(1);
    expect(long(s[0]!)).toBeCloseTo(6, 0);
    expect(s[0]!.foot).toBe(3);
    expect(s[0]!.top).toBe(12);
    // The street is on the side (-dz, dx).
    expect(s[0]!.b[0] - s[0]!.a[0]).toBeGreaterThan(0);
  });
  it('not over one nearly as high, nor one of a few storeys, nor where another stands on it', () => {
    expect(spansBehind([house, box(2, 10, 8, 12, 0, 10.5)], O)).toHaveLength(0);
    expect(spansBehind([box(0, 0, 10, 10, 0, 40), box(2, 10, 8, 12, 0, 20)], O)).toHaveLength(0);
    expect(spansBehind([house, box(2, 10, 8, 12, 0, 3), box(2, 10, 8, 12, 3, 12)], O)).toHaveLength(0);
    // Two of two heights: two walls.
    expect(spansBehind([house, box(0, 10, 5, 12, 0, 3), box(5, 10, 10, 12, 0, 6)], O).filter((q) => q.top === 12).map((q) => q.foot).sort()).toEqual([3, 6]);
  });
  // Step 501: storeys that stand out over the pavement on posts, as the opera house's do on the piazza: flat, with black windows.
  it('takes storeys that stand on posts, along all of each open side, from their own foot', () => {
    const up = box(0, 10, 20, 14, 5, 17);
    const posts = [2, 7, 12, 17].map((x) => box(x, 13.6, x + 0.5, 14.1, 0, 17));
    const s = spansRaised([box(0, 0, 20, 10, 0, 24), ...posts], [up], O);
    // (Its two ends and its front; at its back is the house.)
    expect(s.map((q) => Math.round(long(q))).sort((p, q) => p - q)).toEqual([4, 4, 20]);
    for (const q of s) expect([q.foot, q.top, q.air]).toEqual([5, 17, true]);
    // A thin roof on posts is not one, nor what is far up, nor what a house stands under.
    expect(spansRaised([], [box(0, 10, 20, 14, 5, 6)], O)).toHaveLength(0);
    expect(spansRaised([], [box(0, 10, 20, 14, 12, 20)], O)).toHaveLength(0);
    expect(spansRaised([box(0, 10, 20, 14, 0, 5)], [up], O)).toHaveLength(0);
  });
  it('counts only if it is seen from a street, over what stands between', () => {
    const [q] = spansBehind([house, box(2, 10, 8, 12, 0, 3)], O);
    const street = [[[-20, 25], [30, 25]]] as [[number, number], [number, number]][];
    const none = (): boolean => false;
    expect(seenFrom(street, O)(q!, none)).toBe(true);
    // Not through a terrace as high as itself, nor from a street behind it, nor from very far.
    expect(seenFrom(street, O)(q!, (_x, z, y) => z > 15 && z < 20 && y < 12)).toBe(false);
    expect(seenFrom(street, O)(q!, (_x, z, y) => z > 15 && z < 20 && y < 3)).toBe(true);
    expect(seenFrom([[[-20, -25], [30, -25]]], O)(q!, none)).toBe(false);
    expect(seenFrom([[[-20, 250], [30, 250]]], O)(q!, none)).toBe(false);
  });
  for (const stage of ['']) {
    const C = `public/assets/map/${stage}collision.json`;
    it.skipIf(!existsSync(C))(`there are many on the map ${stage}`, () => {
      expect(spansBehind((JSON.parse(readFileSync(C, 'utf8')) as { walls: W[] }).walls, O).length).toBeGreaterThan(200);
    });
  }
});

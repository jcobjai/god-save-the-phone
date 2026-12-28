import { describe, expect, it } from 'vitest';
import { surround, type WindowStyle } from '../src/slice/facade';
import { IRONS, windowIron } from '../src/slice/ironwork';
import { made, room } from './lib/rooms';

// GFX-MAP, step 593: every balcony before a first floor window was the same thirteen straight bars.
describe('the iron before a first floor window', () => {
  const all = IRONS.map((_, i) => made((k) => windowIron(k, i, 0, 1.4, 3, 0.2), room(5, 3)));
  it('is of four patterns, each as wide as its window and under the top rail\'s height', () => {
    expect(IRONS.length).toBe(4);
    for (const { parts } of all) {
      expect(Math.min(...parts.map((p) => p.b.min.x))).toBeCloseTo(0, 1);
      expect(Math.max(...parts.map((p) => p.b.max.x))).toBeCloseTo(1.4, 1);
      expect(Math.max(...parts.map((p) => p.b.max.y))).toBeLessThan(3.8);
      expect(Math.min(...parts.map((p) => p.b.min.y))).toBeGreaterThan(2.95);
      expect(Math.max(...parts.map((p) => p.b.max.z))).toBeLessThan(0.36);
      expect(new Set(parts.map((p) => p.m))).toEqual(new Set(['iron']));
    }
  });
  it('no two with as many parts, and none as dear as the old, 756', () => {
    expect(new Set(all.map((a) => a.parts.length)).size).toBe(4);
    for (const { tris } of all) expect(tris).toBeLessThan(600);
  });
  it('goes by the house', () => {
    const style = (iron?: number): WindowStyle => ({ dress: 'plain', panes: [2, 1], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff, guard: true, iron });
    const n = (iron?: number): number => made((k) => surround(k, { x: 1, y: 3, w: 1.2, h: 2 }, style(iron)), room(5, 3)).parts.filter((p) => p.m === 'iron').length;
    expect(new Set([0, 1, 2, 3].map(n)).size).toBe(4);
    expect(n(undefined)).toBe(n(0));
  });
});

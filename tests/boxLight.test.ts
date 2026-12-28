import { describe, expect, it } from 'vitest';
import { DRESSING } from '../src/config';
import { discGeometry, lightBelow } from '../src/render/Dressing';

// GFX-MAP, step 71: a phone box was lit inside by night and stood on a dark pavement.
describe('light on the pavement', () => {
  it('a phone box throws a small white one, round itself, less far than a street lamp', () => {
    const l = lightBelow('phone_box', undefined, 10, 20, 1)!;
    expect(l.white).toBe(true);
    expect([l.x, l.z]).toEqual([10, 20]);
    expect(l.level).toBeLessThan(0.5); // they stand in twos: a sheet of white otherwise
    expect(l.r).toBeGreaterThan(1.2); // past its own half metre
    expect(l.r).toBeLessThan(DRESSING.lampPool.white.radius / 2);
  });
  it('a lamp\'s is where its lantern hangs, as before; a bin has none', () => {
    const l = lightBelow('lamp', undefined, 0, 0, 0)!;
    expect(l).toEqual({ white: false, x: 0, z: -1.3, r: DRESSING.lampPool.amber.radius, level: 1 });
    expect(lightBelow('lamp', 1, 0, 0, 0)).toEqual({ white: true, x: 0, z: -1.2, r: DRESSING.lampPool.white.radius, level: 1 });
    expect(lightBelow('bin', undefined, 0, 0, 0)).toBeNull();
  });
  it('each disc is its own size, in one mesh', () => {
    const g = discGeometry([0, 0, 50, 0], 0, [7, 2]);
    const p = g.getAttribute('position');
    expect(p.count).toBe(8);
    expect(p.getX(1) - p.getX(0)).toBe(14);
    expect(p.getX(5) - p.getX(4)).toBe(4);
    const c = discGeometry([0, 0, 50, 0], 0, [7, 2], [1, 0.3]).getAttribute('color');
    expect(c.getX(0)).toBe(1);
    expect(c.getY(7)).toBeCloseTo(0.3, 5);
  });
});

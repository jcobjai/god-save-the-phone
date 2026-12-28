import { describe, expect, it } from 'vitest';
import { FLUNG } from '../src/config';
import { Flung, flungAt } from '../src/render/Flung';
import { Lawns } from '../src/render/grassLay';

// GFX-MAP, step 196: a bike went over a lawn and through a flower bed as if they were tar.
describe('a wheel on soft ground throws some of it up', () => {
  const thrown = (speed: number, slide: number, seconds = 1): Flung => {
    const f = new Flung();
    for (let i = 0; i < seconds * 60; i++) {
      f.begin(1 / 60);
      f.turf(0, 0.14, 0, 0, -1, speed, slide, 1 / 60, FLUNG.turf.lawn);
      f.end();
    }
    return f;
  };
  it('more the faster, much more in a slide, none at a walk', () => {
    expect(thrown(0.5, 0).thrown).toBe(0);
    expect(thrown(10, 0).thrown).toBeGreaterThan(thrown(4, 0).thrown);
    expect(thrown(4, 0).thrown).toBeGreaterThan(2);
    expect(thrown(8, 1).thrown).toBeGreaterThan(thrown(8, 0).thrown * 2);
  });
  it('up from the wheel and after it, falling behind, no higher than the saddle, and down again', () => {
    for (const p of thrown(9, 1).all()) {
      expect(p.hot).toBe(false);
      expect(p.v[2]).toBeLessThan(0);
      expect(p.v[2]).toBeGreaterThan(-9);
      let top = 0;
      for (let t = 0; t < 2; t += 0.02) top = Math.max(top, flungAt(p, t)[1]);
      expect(top).toBeLessThan(1.1);
      expect(flungAt(p, 3)[1]).toBeCloseTo(0.14, 2);
    }
  });
  it('knows a lawn from a bed from the paving', () => {
    const lawns = new Lawns([[0, 0, 20, 0, 0, 20]], [[[2, 2], [4, 2], [4, 4], [2, 4]]]);
    expect(lawns.under(8, 1)).toBe(0);
    expect(lawns.under(3, 3)).toBe(1);
    expect(lawns.under(30, 30)).toBe(null);
  });
});

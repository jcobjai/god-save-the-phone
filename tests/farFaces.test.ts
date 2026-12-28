import { describe, expect, it } from 'vitest';
import { farFace, type Seen } from '../src/slice/farFaces';
import { TILES } from '../src/map/tiles';

// GFX-MAP, step 241: a wall that has windows once rebuilt was a plain sheet from further off, and got them all at once at 105 m.
const wall = (o: Partial<Seen> = {}): Seen => ({ h: 16, length: 10, side: false, family: 'stucco', upper: { all: 4, blank: 4 }, lower: { all: 2, blank: 0 }, ...o });

describe('what a front looks like from where it is not rebuilt', () => {
  it('has windows upstairs if the baked wall has none: as many storeys and bays as it will have close to', () => {
    const [up, ...rest] = farFace(wall());
    expect(rest).toHaveLength(0);
    expect(up!.tile).toMatch(/^stucco_[ab]$/);
    // 16 m: three storeys over the shop, five windows across; the picture has two of each.
    expect(up!.v).toBeCloseTo(3 / 2);
    expect(up!.u).toBeCloseTo(5 / 2);
    expect(up!.y0).toBeGreaterThan(3.8);
    expect(up!.y1).toBeLessThan(16);
  });
  it('is left alone where the baked wall has windows, or some', () => {
    expect(farFace(wall({ upper: { all: 4, blank: 0 } }))).toEqual([]);
    expect(farFace(wall({ upper: { all: 4, blank: 2 } }))).toEqual([]);
    expect(farFace(wall({ upper: { all: 0, blank: 0 } }))).toEqual([]);
  });
  it('has a door and windows at the pavement if the baked wall is blank there, but not on a side wall', () => {
    const at = { upper: { all: 4, blank: 0 }, lower: { all: 2, blank: 2 } };
    const [low, ...rest] = farFace(wall(at));
    expect(rest).toHaveLength(0);
    expect(low!.tile).toBe('stucco_ground');
    expect(low!.y0).toBeLessThan(0.1);
    expect(low!.y1).toBeLessThan(4.3);
    expect(farFace(wall({ ...at, side: true }))).toEqual([]);
  });
  it('only ever asks for pictures there are, and none for a wall too low or too short for a window', () => {
    for (const p of farFace(wall({ lower: { all: 2, blank: 2 } }))) expect(TILES).toContain(p.tile);
    expect(farFace(wall({ h: 6 }))).toEqual([]);
    expect(farFace(wall({ length: 1.4 }))).toEqual([]);
  });
});

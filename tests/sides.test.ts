import { describe, expect, it } from 'vitest';
import { BIKE, GFX } from '../src/config';
import { Sides, past } from '../src/slice/sides';

// A 10 m square building, its south face (z = 10) on a street 5 m off; a neighbour touching its east face; a yard to the west.
const house = [0, 0, 10, 0, 10, 10, 0, 10];
const neighbour = [10, 0, 20, 0, 20, 10, 10, 10];
const far = [0, -80, 10, -80, 10, -70, 0, -70];
const street: [readonly [number, number], readonly [number, number]][] = [[[-40, 15], [60, 15]]];
const cfg = { min: 3, near: 1.5, open: 4, reach: 25 };
const s = new Sides([house, neighbour, far], street);

describe('side walls worth rebuilding (GFX-MAP)', () => {
  it('takes a wall that looks onto open ground within sight of a street', () => {
    // West face of the house, outward normal -x.
    expect(s.is([0, 10], [0, 0], -1, 0, cfg)).toBe(true);
  });

  it('leaves a wall that looks into the building next door', () => {
    expect(s.is([10, 0], [10, 10], 1, 0, cfg)).toBe(false);
  });

  it('leaves a wall no street is near, and one too short to matter', () => {
    expect(s.is([0, -70], [0, -80], -1, 0, cfg)).toBe(false);
    expect(s.is([0, 2], [0, 0], -1, 0, cfg)).toBe(false);
  });

  it('leaves a wall onto a slot between two buildings narrower than a yard', () => {
    const tight = new Sides([house, [-3, 0, -1, 0, -1, 10, -3, 10]], street);
    expect(tight.is([0, 10], [0, 0], -1, 0, cfg)).toBe(false);
  });

  it('takes the wall of a passage one can ride down (step 137), and still not of a slot', () => {
    const passage = (w: number): Sides => new Sides([house, [-w - 3, 0, -w, 0, -w, 10, -w - 3, 10]], street);
    const is = (w: number): boolean => passage(w).is([0, 10], [0, 0], -1, 0, { ...GFX.sides, ...GFX.sides.passage });
    expect([3.2, 2.6, 1.5].map(is)).toEqual([true, true, false]);
    // Only near the street: nobody sees far down one.
    expect(passage(3).is([0, 2], [0, -2], -1, 0, { ...GFX.sides, ...GFX.sides.passage })).toBe(false);
  });

  it('takes the wall of a lane one can ride down, however far the streets (step 307), and not one a lane only passes by', () => {
    const lane = (x: number): Sides => new Sides([house], [[[x, -40], [x, 40]]]);
    const rule = { ...GFX.sides, ...GFX.sides.lane };
    expect(lane(-2).is([0, 10], [0, 0], -1, 0, rule)).toBe(true);
    expect(lane(-20).is([0, 10], [0, 0], -1, 0, rule)).toBe(false);
    expect(new Sides([house, [-5, 0, -2, 0, -2, 10, -5, 10]], [[[-1, -40], [-1, 40]]]).is([0, 10], [0, 0], -1, 0, rule)).toBe(false);
  });

  it('takes a wall on a square for a front, and not one on a yard (step 209)', () => {
    const across = (d: number): boolean => new Sides([house, [-d - 5, -5, -d, -5, -d, 15, -d - 5, 15]], street).square([0, 10], [0, 0], -1, 0, GFX.sides.square);
    expect([30, 14, 9, 4].map(across)).toEqual([true, true, false, false]);
    // A gap between two houses at the far side of the square does not matter, one standing before a part of the wall does.
    expect(new Sides([house, [-9, 7, -6, 7, -6, 10, -9, 10]], street).square([0, 10], [0, 0], -1, 0, GFX.sides.square)).toBe(false);
  });

  it('knows what is inside a building', () => {
    expect(s.inside(5, 5)).toBe(true);
    expect(s.inside(-5, 5)).toBe(false);
  });
});

describe('bills posted on a side wall (GFX-MAP, step 37)', () => {
  it('are a run of sheets below the high windows, on some walls and not on short ones, the same every time', async () => {
    const { flyPosters } = await import('../src/slice/front');
    const { GFX } = await import('../src/config');
    const P = GFX.bills;
    const { PICTURES } = await import('../src/slice/prints');
    let walls = 0;
    let pairs = 0;
    for (let i = 0; i < 400; i++) {
      const w = 2 + (i % 40) * 0.37;
      const bills = flyPosters(w, 13 + (i % 7));
      expect(flyPosters(w, 13 + (i % 7))).toEqual(bills);
      if (w < P.least) expect(bills.length).toBe(0);
      if (bills.length) walls++;
      let last = -Infinity;
      // Step 486: whoever has paste seldom puts up only one.
      pairs += bills.filter((b, n) => n && b.print === bills[n - 1]!.print).length;
      for (const b of bills) {
        expect([b.w, b.h]).toEqual([bills[0]!.w, bills[0]!.h]);
        expect(Math.abs(b.y - bills[0]!.y)).toBeLessThan(0.05);
        expect(b.x - b.w / 2).toBeGreaterThanOrEqual(last - 0.001);
        last = b.x + b.w / 2;
        expect(b.x - b.w / 2).toBeGreaterThanOrEqual(P.inset - 0.001);
        expect(b.x + b.w / 2).toBeLessThanOrEqual(w - P.inset + 0.001);
        expect(b.y).toBeGreaterThanOrEqual(P.band[0]);
        expect(b.y + b.h).toBeLessThanOrEqual(P.band[1]);
        expect(PICTURES.gig[b.print]).toBeDefined();
      }
    }
    expect(walls).toBeGreaterThan(60);
    expect(walls).toBeLessThan(260);
    expect(pairs).toBeGreaterThan(60);
  });
});

// Step 86: 750 of the town's street fronts opened into another building: party walls inside a block, with shops on them.
describe('a front that opens into another building', () => {
  const box = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x1, z0, x1, z1, x0, z1];
  // A front along +x at z = 0 looks to +z.
  const [a, b] = [[0, 0], [8, 0]] as const;
  const at = (ring: number[], top: number): Sides => new Sides([ring], [], [top]);

  it('is found when the building in front is as tall, or a storey short of it', () => {
    expect(at(box(-1, -0.1, 9, 12), 15).blocked(a, b, 15)).toBe(true);
    expect(at(box(-1, 0.1, 9, 12), 12).blocked(a, b, 15)).toBe(true);
    // Its far end just past the building's corner.
    expect(at(box(1, -0.1, 9, 12), 15).blocked(a, b, 15)).toBe(true);
  });
  it('is found when that building is a shop unit with its upper floors as a ring of their own', () => {
    const unit = at(box(-1, 0.1, 9, 12), 4);
    const over = at(box(-1, 0.1, 9, 12), 16);
    expect(unit.blocked(a, b, 15, over)).toBe(true);
    // Only the upper floors: a front under an overhang.
    expect(at(box(-1, 40, 9, 50), 16).blocked(a, b, 15, over)).toBe(false);
  });
  it('is not one over a low building, half open, or across an alley', () => {
    expect(at(box(-1, 0.1, 9, 12), 4).blocked(a, b, 15)).toBe(false);
    expect(at(box(4, 0.1, 12, 12), 15).blocked(a, b, 15)).toBe(false);
    expect(at(box(-1, 1.6, 9, 12), 15).blocked(a, b, 15)).toBe(false);
    expect(at(box(-1, -12, 9, 0), 15).blocked(a, b, 15)).toBe(false);
  });
});

// GFX-MAP, step 751: a way one metre wide by St James's Residences had half of its long wall built; the bike goes down it.
describe('walls seen from where one rides that no rule took (step 751)', () => {
  const house = (x: number): number[] => [x, 0, x + 8, 0, x + 8, 20, x, 20];
  const gap = (wide: number, street: number): Sides => new Sides([house(-8), house(wide)], [[[-30, street], [30, street]]]);
  const rule = { ...GFX.sides, ...GFX.sides.gap };
  it('takes the two sides of any way the bike goes down, and none narrower', () => {
    const bike = 2 * (BIKE.capsuleRadius + BIKE.skin);
    expect(gap(bike + 0.04, -5).is([0, 5], [0, 12], 1, 0, rule)).toBe(true);
    expect(gap(0.7, -5).is([0, 5], [0, 12], 1, 0, rule)).toBe(false);
  });
  it('takes them well in from the street, but not in the middle of a block', () => {
    expect(gap(1, -30).is([0, 5], [0, 12], 1, 0, rule)).toBe(true);
    expect(gap(1, -60).is([0, 5], [0, 12], 1, 0, rule)).toBe(false);
  });
  it('takes a wall just past the barriers', () => {
    const b = { minX: 0, maxX: 100, minZ: 0, maxZ: 50 };
    expect(past(b, 50, 25)).toBe(-25);
    expect(past(b, 104, 25)).toBe(4);
    expect(past(b, 50, -6)).toBe(6);
    expect(GFX.sides.gap.past).toBeGreaterThan(4);
  });
});

import { describe, expect, it } from 'vitest';
import { STREET_NAMES } from '../src/config';
import { StreetNames } from '../src/map/streetNames';
import { Kit } from '../src/slice/kit';
import { PLATES, streetPlate } from '../src/slice/streetPlate';
import type { NavData } from '../src/map/types';

// GFX-MAP, step 472: no street in London said what it was called.
const road = (name: string | undefined, points: [number, number][], width = 7): unknown => ({ a: 0, b: 1, name, points, width, class: 'residential' });
/** Dean Street runs east, Frith Street crosses it at x 0; a house stands in the south-east of the crossing. */
const nav = { roads: { nodes: [], edges: [road('Dean Street', [[-50, 0], [0, 0]]), road('Dean Street', [[0, 0], [50, 0]]), road('Frith Street', [[0, -50], [0, 50]]), road(undefined, [[30, 0], [30, 50]])] } } as unknown as NavData;
const house = (x: number, z: number): boolean => x > 5.5 && x < 25 && z > 5.5 && z < 25;
describe('street names', () => {
  const names = new StreetNames(nav, house);
  it('are at the end of a wall by a crossing, each wall with the name of its own street', () => {
    // The street is on the side (-dz, dx) of a front: this one looks north on Dean Street, its end at the crossing.
    expect(names.at([25, 5.5], [5.5, 5.5])).toEqual([null, 'Dean Street']);
    expect(names.at([5.5, 5.5], [5.5, 25])).toEqual(['Frith Street', null]);
  });
  it('are on no wall that looks at no street, nor where the house goes on round no corner', () => {
    expect(names.at([5.5, 25], [25, 25])).toEqual([null, null]);
    const row = new StreetNames(nav, (x, z) => x > -1 && x < 25 && z > 5.5 && z < 25);
    expect(row.at([25, 5.5], [5.5, 5.5])).toEqual([null, null]);
  });
  it('are not on a wall too short for them', () => {
    expect(names.at([5.5 + STREET_NAMES.least - 0.1, 5.5], [5.5, 5.5])).toEqual([null, null]);
  });
  it('have a plate each, all different, on one sheet', () => {
    expect(names.all).toEqual(['Dean Street', 'Frith Street']);
    expect(STREET_NAMES.sheet.across * STREET_NAMES.sheet.down).toBeGreaterThan(175);
    const k = new Kit();
    streetPlate(k, 8, [1, null], 0.4, 0.68);
    const p = k.pack(false);
    const sheet = p.find((q) => q.name === PLATES)!;
    const xs = Array.from({ length: sheet.position.length / 3 }, (_, i) => sheet.position[i * 3]!);
    const ys = Array.from({ length: sheet.position.length / 3 }, (_, i) => sheet.position[i * 3 + 1]!);
    expect(Math.min(...xs)).toBeGreaterThan(0.15);
    expect(Math.max(...xs)).toBeLessThan(2);
    expect(Math.min(...ys)).toBeGreaterThan(4);
    expect(Math.max(...ys)).toBeLessThan(4.66);
  });
});

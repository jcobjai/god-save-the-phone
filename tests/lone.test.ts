import { describe, expect, it } from 'vitest';
import { atCorner, loneWalls, onLone } from '../src/slice/lone';

// GFX-MAP, step 307: an L of a building round a court. Fronts are built on two of its walls; the short one between them has none.
type XZ = [number, number];
const ring = [0, 0, 20, 0, 20, 10, 12, 10, 12, 6, 0, 6];
const inside = (x: number, z: number): boolean => x > 0 && x < 20 && z > 0 && (x < 12 ? z < 6 : z < 10);
const front = (a: XZ, b: XZ, free: [boolean, boolean] = [false, false]) => ({ a, b, free, party: false });
const south = front([0, 6], [12, 6]);
const end = front([12, 10], [20, 10]);
const rest = [front([20, 0], [0, 0]), front([20, 10], [20, 0]), front([0, 0], [0, 6])];
const walls = (fronts: ReturnType<typeof front>[], of = inside) => loneWalls([{ ring, y0: 0, y1: 15 }], (_a, _b) => fronts, of);

describe('a wall nothing is built for (step 307)', () => {
  it('is the one with open ground before it and no front along it', () => {
    const l = walls([south, end, ...rest]);
    expect(l.length).toBe(1);
    expect(l[0]!.n[0]).toBeCloseTo(-1, 5);
    expect(l[0]!.length).toBeCloseTo(4, 5);
  });
  it('is not one with a building before it, nor one that a front closes with its own side', () => {
    expect(walls([south, end, ...rest], (x, z) => inside(x, z) || (x < 12 && z > 6)).length).toBe(0);
    expect(walls([south, { ...end, free: [true, false] }, ...rest]).length).toBe(0);
  });
  it('is one again where its front is a party wall, never built', () => {
    expect(walls([south, end, ...rest, { ...front([12, 6], [12, 10]), party: true }]).length).toBe(1);
  });
  // Step 333: a straight wall that comes out from behind the next house, with a front along the rest of it (-116, 57).
  it('is the open part of a longer one', () => {
    const long = [0, 0, 20, 0, 20, 6, 0, 6];
    const hid = (x: number, z: number): boolean => (x > 0 && x < 20 && z > 0 && z < 6) || (x > 0 && x < 11 && z >= 6);
    const l = loneWalls([{ ring: long, y0: 0, y1: 15 }], () => [front([14, 6], [20, 6]), front([20, 0], [0, 0]), front([20, 6], [20, 0]), front([0, 0], [0, 6])], hid);
    expect(l.length).toBe(1);
    expect(Math.abs(Math.min(l[0]!.a[0], l[0]!.b[0]) - 10.8)).toBeLessThan(0.3);
    expect(Math.max(l[0]!.a[0], l[0]!.b[0])).toBeCloseTo(14, 5);
    expect(onLone(l[0]!, 12.5, 6, 0, 1)).toBe(true);
    expect(onLone(l[0]!, 16, 6, 0, 1)).toBe(false);
  });
  it('knows its own old faces: on its line, between its ends, looking its way', () => {
    const [w] = walls([south, end, ...rest]);
    expect(onLone(w!, 12, 8, -1, 0)).toBe(true);
    expect(onLone(w!, 12, 8, 1, 0)).toBe(false);
    expect(onLone(w!, 11.6, 8, -1, 0)).toBe(false);
    expect(onLone(w!, 12, 11, -1, 0)).toBe(false);
  });
});

// GFX-MAP, step 750: a house on Bucknall Street whose side goes back at a slant: the old wall stood before the side the new front had been given, dark and bare.
describe('a side that goes back at a slant (step 750)', () => {
  const slant = (out: number): ReturnType<typeof loneWalls> => {
    const r = [0, 0, 8, 0, 8 + out, 5, 0, 5];
    const within = (x: number, z: number): boolean => z > 0 && z < 5 && x > 0 && x < 8 + (out * z) / 5;
    const f = [front([8, 0], [0, 0], [true, false]), front([0, 0], [0, 5]), front([0, 5], [8 + out, 5])];
    return loneWalls([{ ring: r, y0: 0, y1: 15 }], () => f, within, true);
  };
  it('is not closed by the side of the front, which it stands before', () => {
    expect(slant(0.6).length).toBe(1);
    expect(slant(0.6)[0]!.length).toBeCloseTo(5.04, 1);
  });
  it('is closed where it goes straight back, or in behind that side', () => {
    for (const out of [0, -0.6]) for (const w of slant(out)) expect(w.length).toBeLessThan(2.2);
  });
});

// Step 750: and the map had that house in two parts, the ground floor 4.4 m high and the rest on it: too low to be asked about.
it('a wall of a ground floor with the house on it is asked about as high as the house', () => {
  const high = (h: number): number => loneWalls([{ ring, y0: 0, y1: 4.4 }], () => [south, end, ...rest], inside, true, () => h).length;
  expect(high(27)).toBe(1);
  expect(high(4.4)).toBe(0);
});

it('has a side to close at a corner of its building only (step 750)', () => {
  expect(atCorner(ring, [12, 6])).toBe(true);
  expect(atCorner(ring, [12.1, 9.9])).toBe(true);
  expect(atCorner(ring, [12, 8])).toBe(false);
});

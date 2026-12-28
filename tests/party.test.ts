import { describe, expect, it } from 'vitest';
import { backsOnto, buriedIn, coveredBy, roofBefore, shutIn } from '../src/slice/party';

type XZ = [number, number];
const seg = (a: XZ, b: XZ, road: number): { a: XZ; b: XZ; road: number } => ({ a, b, road });

// GFX-MAP: a shop was built facing into its neighbour on Gerrard Street, its room standing out in the street as a bare box.
describe('a wall that faces into the building behind it', () => {
  // The real pair: two overlapping blocks, cut into lengths that do not line up.
  const back = seg([273.1, 262.5], [279.7, 258.7], 12);
  const fronts = [seg([280.5, 258.2], [273.5, 262.3], 4), seg([278.2, 258.2], [272.1, 261.8], 4)];

  it('is found though the two are cut into different lengths', () => {
    expect(backsOnto(back, fronts)).toBe(true);
  });
  it('is found when the other wall is a metre inside it (overlapping blocks)', () => {
    expect(backsOnto(seg([279.7, 258.7], [286.3, 254.8], 12), [seg([284.4, 254.7], [278.2, 258.2], 4), seg([290.6, 251.2], [284.4, 254.7], 4)])).toBe(true);
  });
  it('is the one further from its street: the true front stays', () => {
    expect(backsOnto(fronts[0]!, [back])).toBe(false);
  });
  it('is not two fronts facing each other across an alley', () => {
    // f looks north (its street side is +z here), the other stands 1.2 m in front of it looking back.
    expect(backsOnto(seg([0, 0], [8, 0], 9), [seg([8, 1.2], [0, 1.2], 3)])).toBe(false);
  });
  it('is not a wall that only brushes a neighbour at one end', () => {
    expect(backsOnto(seg([0, 0], [8, 0], 9), [seg([2, -0.2], [-6, -0.2], 3)])).toBe(false);
  });
  it('is not a wall running the same way, or across', () => {
    expect(backsOnto(seg([0, 0], [8, 0], 9), [seg([0, -0.2], [8, -0.2], 3)])).toBe(false);
    expect(backsOnto(seg([0, 0], [8, 0], 9), [seg([4, -4], [4, 4], 3)])).toBe(false);
  });
  it('is not a wall with the other well inside the block (a courtyard, not a party wall)', () => {
    expect(backsOnto(seg([0, 0], [8, 0], 9), [seg([8, -3], [0, -3], 3)])).toBe(false);
  });
  it('is not a wall the other covers only half of', () => {
    expect(backsOnto(seg([0, 0], [8, 0], 9), [seg([4, -0.2], [0, -0.2], 3)])).toBe(false);
  });
});

// GFX-MAP, step 86: two shops were built on one face, their shelves and counters through each other.
describe('a front behind another one looking the same way', () => {
  const face = (a: XZ, b: XZ, h = 25, side = false): { a: XZ; b: XZ; h: number; side: boolean } => ({ a, b, h, side });
  // The real pair, on Regent Street: a block and a part of it, cut into different lengths.
  const part = face([-462.45, -54.14], [-463.5, -58.59]);
  const block = [face([-459.6, -43.6], [-461.6, -51.1]), face([-461.6, -51.1], [-463.5, -58.6]), face([-463.5, -58.6], [-467.8, -60.4])];

  it('is buried when the other covers its face', () => {
    expect(buriedIn(part, block, 4.2)).toBe(true);
    expect(buriedIn(block[1]!, [part], 4.2)).toBe(false);
  });
  it('is buried when it stands inside the room of the one in front', () => {
    // The street side of a -> b along +x is +z.
    expect(buriedIn(face([0, 0], [6, 0]), [face([-1, 3], [8, 3])], 4.2)).toBe(true);
    expect(buriedIn(face([-1, 3], [8, 3]), [face([0, 0], [6, 0])], 4.2)).toBe(false);
  });
  it('is not when it stands well back, looks another way, is taller, or shows for a good part of its length', () => {
    expect(buriedIn(face([0, 0], [6, 0]), [face([-1, 6], [8, 6])], 4.2)).toBe(false);
    expect(buriedIn(face([0, 0], [6, 0]), [face([8, 1], [-1, 1])], 4.2)).toBe(false);
    expect(buriedIn(face([0, 0], [6, 0], 25), [face([-1, 1], [8, 1], 4.4)], 4.2)).toBe(false);
    expect(buriedIn(face([0, 0], [6, 0]), [face([2, 1], [8, 1])], 4.2)).toBe(false);
  });
  it('is not a shop with a blind side wall on the same line', () => {
    expect(buriedIn(face([0, 0], [6, 0]), [face([-1, 0], [8, 0], 25, true)], 4.2)).toBe(false);
  });
});

// A prop Dressing stands down for the fine model must have one, or it vanishes near the camera.
describe('every prop with a fine model', async () => {
  const { MODELS, fineKey } = await import('../src/slice/props');
  const { FINE_PROPS } = await import('../src/slice/fineList');
  it('has that model, whichever kind of it is placed', () => {
    for (const type of FINE_PROPS)
      for (const s of [undefined, 0, 1, 2, 3]) {
        const key = fineKey({ type, x: 0, z: 0, h: 0, s } as never);
        expect(MODELS[key], `${type} ${s}`).toBeTypeOf('function');
      }
  });
});

// GFX-MAP, step 237: two mapped buildings a hand apart, the one behind taller: its shop stood inside the other's window.
describe('the part of a front that stands behind another', () => {
  // Looks to +z; 10 m long.
  const f = { a: [0, 0], b: [10, 0], id: 1 } as const;
  const o = (x0: number, x1: number, z: number, id = 2) => ({ a: [x0, z] as const, b: [x1, z] as const, id });
  it('is as much of it as the other is in front of', () => {
    expect(coveredBy(f, o(6, 14, 0.4))).toEqual([6, 10]);
    expect(coveredBy(f, o(-2, 12, 0.4))).toEqual([0, 10]);
    expect(coveredBy(f, o(3, 6, 0.4))).toEqual([3, 6]);
  });
  it('is none of the one in front, nor of one set well back, elsewhere, or across', () => {
    expect(coveredBy(f, o(6, 14, -0.4))).toBeNull();
    expect(coveredBy(f, o(6, 14, 1.5))).toBeNull();
    expect(coveredBy(f, o(9.7, 14, 0.4))).toBeNull();
    expect(coveredBy(f, { a: [14, 0.4], b: [6, 0.4], id: 2 })).toBeNull();
    expect(coveredBy(f, { a: [5, 0.4], b: [5, 8], id: 2 })).toBeNull();
  });
  it('is one of the two and not both where they are on one line, the shorter giving way', () => {
    expect(coveredBy(f, o(6, 20, 0))).toEqual([6, 10]);
    expect(coveredBy(o(6, 20, 0), f)).toBeNull();
    expect(coveredBy(f, o(5, 15, 0, 0))).toEqual([5, 10]);
    expect(coveredBy(o(5, 15, 0, 0), f)).toBeNull();
  });
});

// Step 275: over a lower building next door there are windows to be seen, but at the foot of the wall was a whole shop, lit and stocked, in the crack.
describe('a wall shut in by the building next door', () => {
  const f = { a: [0, 0] as XZ, b: [10, 0] as XZ }; // looks to +z
  const next = (from: number, to: number, gap: number) => (x: number, z: number): boolean => x > from && x < to && z > gap;
  it('is one with a building close before all of it', () => {
    expect(shutIn(f, next(-1, 11, 0.3), 0.5)).toBe(true);
    expect(shutIn(f, next(-1, 11, 0), 0.5)).toBe(true);
  });
  it('not one with a gap to look into, at an end or all along', () => {
    expect(shutIn(f, next(1.5, 11, 0.3), 0.5)).toBe(false);
    expect(shutIn(f, next(-1, 11, 0.9), 0.5)).toBe(false);
    expect(shutIn(f, () => false, 0.5)).toBe(false);
  });
  // Step 552: from its door up to that roof it was built whole, and its hall stood in the pub next door.
  it('is wanted from the roof of that building up', () => {
    const tall = (h: number, low = h) => (x: number, z: number, y: number): boolean => next(-1, 11, 0.3)(x, z) && y <= (x > 7 ? low : h);
    expect(roofBefore(f, 18, tall(12), 0.5)).toBeCloseTo(12, 0);
    expect(roofBefore(f, 18, tall(12, 6), 0.5)).toBeCloseTo(6, 0);
    expect(roofBefore(f, 18, tall(30), 0.5)).toBeCloseTo(18, 0);
    expect(roofBefore(f, 18, () => false, 0.5)).toBe(0);
  });
});

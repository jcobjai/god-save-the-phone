import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { building, type Building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { chimneySeats, leftHanging, overIt } from '../src/slice/rooms';
import { stacksOf, type Piece } from '../src/slice/stacks';

// GFX-MAP, step 478: the bake's chimneys went a face at a time, and half of one hung in the sky on Endell Street.
const box = (x: number, z: number, hw: number, hd: number, y0: number, y1: number, pot: boolean): Piece[] => {
  const q = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([i, j]) => [x + i!, z + j!] as const);
  const out: Piece[] = [];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [q[k]!, q[(k + 1) % 4]!];
    out.push({ pot, at: [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]]] }, { pot, at: [[a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]] });
  }
  return out;
};
const chimney = (x: number, z: number): Piece[] => [...box(x, z, 0.75, 0.31, 10, 14, false), ...box(x - 0.42, z, 0.16, 0.16, 14, 14.45, true), ...box(x + 0.42, z, 0.16, 0.16, 14, 14.45, true)];

it('a chimney is all its faces and its pots, and nothing of the house', () => {
  const wall: Piece = { pot: false, at: [[-5, 0, 0.42], [5, 0, 0.42], [5, 12, 0.42]] };
  const sill: Piece = { pot: false, at: [[-0.4, 5, 0.42], [0.4, 5, 0.42], [0.4, 5, 0.5]] };
  const one = chimney(0, 0);
  const two = chimney(4, 0.2);
  const all = [wall, ...one, sill, ...two];
  const got = stacksOf(all);
  expect(got.length).toBe(2);
  expect(got.map((s) => s.map((i) => all[i]))).toEqual([one, two]);
});
it('one with a single wide pot too', () => {
  const all = [...box(0, 0, 0.31, 0.75, 10, 14, false), ...box(0, 0, 0.16, 0.34, 14, 14.45, true)];
  expect(stacksOf(all)).toEqual([all.map((_, i) => i)]);
});

// The same floating thing on Endell Street: the ends of an upper floor that stood out over the pavement, whose face the new front had taken.
it('what is left in the air before a new front goes too, but not the side of the house next door', () => {
  const end = [{ x: 9, y: 9, z: 0 }, { x: 9, y: 9, z: 0.8 }, { x: 9, y: 15.6, z: 0.8 }];
  expect(leftHanging(end, 13, [])).toBe(true);
  // A house that stands forward from here on has a front of its own there.
  expect(leftHanging(end, 13, [{ a: [9, 0.8], b: [16, 0.8] }])).toBe(false);
  expect(leftHanging(end, 13, [{ a: [-6, 0], b: [0, 0] }])).toBe(true);
  // Nor what goes back into the building, what is by the shops, what is past the ends, or a thing across the street.
  expect(leftHanging(end.map((p) => ({ ...p, z: p.z - 0.6 })), 13, [])).toBe(false);
  expect(leftHanging(end.map((p) => ({ ...p, y: p.y - 6 })), 13, [])).toBe(false);
  expect(leftHanging(end.map((p) => ({ ...p, x: p.x + 5 })), 13, [])).toBe(false);
  expect(leftHanging(end.map((p) => ({ ...p, z: p.z * 4 })), 13, [])).toBe(false);
});

const plainHouse: Building = {
  a: [0, 0], b: [8, 0], h: 13, wall: 'brickSoot', wallColor: 0xffffff, bays: 3, storeys: 2, winW: 1.1,
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a },
  trim: 'portland', trimColor: 0xe2dac8, top: 'none',
  shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 },
};
// Drury Lane's back court: a wing two metres deep had its chimneys 2.2 m behind its face, over the yard beyond.
it('a new chimney stands on the roof, or not at all', () => {
  const f = { a: [0, 0] as [number, number], b: [10, 0] as [number, number], h: 9 };
  const roof = (deep: number, top = 9) => (x: number, z: number, h: number): boolean => x > 0 && x < 10 && z < 0 && z > -deep && h <= top;
  expect(chimneySeats(f, roof(8))).toEqual([true, true]);
  expect(chimneySeats(f, roof(2))).toEqual([false, false]);
  expect(chimneySeats(f, roof(8, 5))).toEqual([false, false]);
  expect(chimneySeats(f, (x, z, h) => roof(8)(x, z, h) && x < 5)).toEqual([true, false]);
  // The other way about.
  expect(chimneySeats({ a: [10, -8], b: [0, -8], h: 9 }, roof(8))).toEqual([true, true]);
});
it('and its place is left empty', () => {
  const tops = (stacks?: readonly [boolean, boolean]): number => {
    const k = new Kit();
    k.lean = true;
    building(k, 8, { ...plainHouse, stacks }, new Rng(3));
    return k.pack(false).filter((p) => p.name === 'terracottaPot').reduce((n, p) => n + p.position.length, 0);
  };
  expect(tops([false, false])).toBe(0);
  expect(tops([true, false]) * 2).toBe(tops());
});

// Step 480: Neal Street: the top floor of a tall house just behind a lower one went with the lower one's face, and its end stood there alone.
it('a storey over the top of a front is not the front\'s to hide', () => {
  const wall = (lo: number, hi: number, long = 5): { x: number; y: number; z: number }[] => [{ x: 0, y: lo, z: -0.4 }, { x: long, y: lo, z: -0.4 }, { x: long, y: hi, z: -0.4 }, { x: 0, y: hi, z: -0.4 }];
  expect(overIt(wall(12.29, 16), 12.29)).toBe(true);
  // Its own parapet, its own wall up to the top and on, and a narrow thing on the roof are.
  expect(overIt(wall(12.29, 13.3), 12.29)).toBe(false);
  expect(overIt(wall(4, 16), 12.29)).toBe(false);
  expect(overIt(wall(12.29, 16, 0.6), 12.29)).toBe(false);
});

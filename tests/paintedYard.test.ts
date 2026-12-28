import { expect, it } from 'vitest';
import type { Building } from '../src/slice/front';
import { YARD, inYard, yardColour } from '../src/slice/paintedYard';

// GFX-MAP, step 715: Neal's Yard was as brown as the streets about it.
const lane: [number, number][] = [[614.81, -55.88], [618.84, -50.72]];
const plain = { wall: 'brickStock', wallColor: 0xffffff, boxes: false, win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xa04020 } } as unknown as Building;
it('paints what looks into the yard, and nothing that does not', () => {
  expect(yardColour(lane[0]!, lane[1]!, 1)).toBeDefined();
  // The same wall seen from its back, a wall on Neal Street, one a long way off, and those at the two mouths.
  expect(yardColour(lane[1]!, lane[0]!, 1)).toBeUndefined();
  expect(yardColour([639.54, -60.77], [632.01, -69.32], 1)).toBeUndefined();
  expect(yardColour([100, 100], [110, 100], 1)).toBeUndefined();
  expect(yardColour([584.4, -72], [584.4, -66], 1)).toBeUndefined();
});
it('gives a house one colour all round, with flowers at the windows, and leaves the rest of it as it was', () => {
  const b = inYard(plain, { a: lane[0]!, b: lane[1]!, house: 5 });
  expect(b.wall).toBe('brickPaint');
  expect(b.boxes).toBe(true);
  expect(b.wallColor).toBe(inYard(plain, { a: [616.8, -53.3], b: lane[1]!, house: 5 }).wallColor);
  expect(b.win.frame).not.toBe(b.wallColor);
  expect(b.win.panes).toEqual(plain.win.panes);
  expect(inYard(plain, { a: [100, 100], b: [110, 100], house: 5 })).toBe(plain);
  expect(new Set(YARD.map(([wall]) => wall)).size).toBe(YARD.length);
});
it('leaves offices alone', () => {
  const office = { ...plain, office: {} } as unknown as Building;
  expect(inYard(office, { a: lane[0]!, b: lane[1]!, house: 5 })).toBe(office);
});

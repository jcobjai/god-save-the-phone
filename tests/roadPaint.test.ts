import { describe, expect, it } from 'vitest';
import { BUS_WORD, CYCLE_SIGN, paintAt } from '../scripts/lib/roadPaint';

// GFX-MAP, step 226: "BUS" on the road was three blots run together, and the cycle lane's bicycle was a lozenge.
/** How often it goes from bare to painted along a line (m), and how much of the line is paint. */
const along = (sign: typeof BUS_WORD, from: [number, number], to: [number, number]): { starts: number; share: number } => {
  let [starts, share, was] = [0, 0, false];
  for (let i = 0; i <= 600; i++) {
    const on = paintAt(sign, from[0] + ((to[0] - from[0]) * i) / 600, from[1] + ((to[1] - from[1]) * i) / 600) > 0.5;
    if (on && !was) starts++;
    if (on) share++;
    was = on;
  }
  return { starts, share: share / 601 };
};

describe('what is written on the road', () => {
  it('reads BUS: three letters apart, each stroke with bare road beside it', () => {
    const { wide, long } = BUS_WORD;
    const across = (y: number): { starts: number; share: number } => along(BUS_WORD, [-wide / 2, y * long], [wide / 2, y * long]);
    // Two strokes of the B, two of the U and one of the S, a quarter of the way up and three quarters.
    expect(across(-0.25).starts).toBe(5);
    expect(across(0.25).starts).toBe(5);
    expect(across(0.25).share).toBeLessThan(0.5);
    // Up the middle of the B: its foot, its waist and its head.
    expect(along(BUS_WORD, [-0.52, -long / 2], [-0.52, long / 2]).starts).toBe(3);
    // Up the middle of the U: only its foot.
    expect(along(BUS_WORD, [0, -long / 2], [0, long / 2]).starts).toBe(1);
    expect(along(BUS_WORD, [0.52, -long / 2], [0.52, long / 2]).starts).toBe(3);
  });
  it('is a bicycle: two wheels side by side with open middles, and handlebars at one end only', () => {
    const { wide, long } = CYCLE_SIGN;
    let [left, right, top] = [0, 0, 0];
    for (let i = 0; i < 200; i++)
      for (let j = 0; j < 200; j++) {
        const [x, y] = [(i / 199 - 0.5) * wide, (j / 199 - 0.5) * long];
        const v = paintAt(CYCLE_SIGN, x, y);
        if (y < 0) x < 0 ? (left += v) : (right += v);
        else top += v;
      }
    expect(left / right).toBeGreaterThan(0.6);
    expect(left / right).toBeLessThan(1.7);
    expect(top).toBeGreaterThan(200);
    expect((left + right + top) / 40000).toBeLessThan(0.3);
    // Nothing runs off its own piece of road.
    for (let i = 0; i <= 100; i++) {
      expect(paintAt(CYCLE_SIGN, wide / 2, (i / 100 - 0.5) * long)).toBe(0);
      expect(paintAt(CYCLE_SIGN, (i / 100 - 0.5) * wide, long / 2)).toBe(0);
    }
  });
});

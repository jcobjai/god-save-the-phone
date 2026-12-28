import { describe, expect, it } from 'vitest';
import { paintGone } from '../src/render/look';

// GFX-MAP, step 142: every line on the road was as the day it was painted.
const mean = (worn: number): number => {
  let s = 0;
  for (let i = 0; i < 40000; i++) s += paintGone((i % 200) * 0.031 + 40, Math.floor(i / 200) * 0.029 - 70, worn);
  return s / 40000;
};
describe('paint on the road wears', () => {
  it('a little everywhere, and much more where wheels run, but a line is still a line', () => {
    expect(mean(0)).toBeGreaterThan(0.02);
    expect(mean(0)).toBeLessThan(0.14);
    expect(mean(1)).toBeGreaterThan(0.25);
    expect(mean(1)).toBeLessThan(0.55);
  });
  it('in chips: at most places it is there or gone', () => {
    let between = 0;
    for (let i = 0; i < 10000; i++) {
      const g = paintGone((i % 100) * 0.031, Math.floor(i / 100) * 0.029, 1);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(1);
      if (g > 0.1 && g < 0.9) between++;
    }
    expect(between / 10000).toBeLessThan(0.4);
  });
  // Step 221: it came off in black blots a hand wide, like a cow's back.
  it('down to the stones in it, not in blots: a gap is a few centimetres across', () => {
    let [gaps, gone] = [0, 0];
    for (let line = 0; line < 40; line++) {
      let inside = false;
      for (let i = 0; i < 4000; i++) {
        const off = paintGone(i * 0.002 + line * 3.7, line * 1.9, 1) > 0.5;
        if (off) gone++;
        if (off && !inside) gaps++;
        inside = off;
      }
    }
    expect((gone * 0.002) / gaps).toBeLessThan(0.045);
    expect((gone * 0.002) / gaps).toBeGreaterThan(0.004);
  });
  it('more in some places than in others', () => {
    const at = (x: number, z: number): number => {
      let s = 0;
      for (let i = 0; i < 900; i++) s += paintGone(x + (i % 30) * 0.011, z + Math.floor(i / 30) * 0.011, 0.6);
      return s / 900;
    };
    const all = Array.from({ length: 60 }, (_, i) => at(i * 2.3, i * 1.1)).sort((a, b) => a - b);
    expect(all[50]! - all[9]!).toBeGreaterThan(0.15);
  });
});

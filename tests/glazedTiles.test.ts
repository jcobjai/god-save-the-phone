import { describe, expect, it } from 'vitest';
import * as T from '../src/slice/textures';

// GFX-MAP, step 418: white tiles in the passages had near-black joints and all lay in one plane.
const [cols, rows] = [10, 20];
const raw = T.rawOf({ kind: 'tiles', args: [[226, 226, 216], 61, cols, rows, 1.5, 1.5] });
const g = (x: number, y: number): number => raw.map[(y * raw.w + x) * 4 + 1]!;
const [cw, ch] = [raw.w / cols, raw.h / rows];
const row = (y: number): number => { let s = 0; for (let x = 0; x < raw.w; x++) s += g(x, y); return s / raw.w; };

describe('glazed tiles', () => {
  it('have joints of old cement: darker than the tile, far from black', () => {
    const joint = row(Math.round(ch * 5)) / row(Math.round(ch * 5.5));
    expect(joint).toBeGreaterThan(0.45);
    expect(joint).toBeLessThan(0.75);
  });
  it('do not all lie in one plane, so that each has its own light on it', () => {
    const lean: number[] = [];
    for (let j = 0; j < rows; j++) for (let i = 1; i < cols - 1; i++) {
      const [x, y] = [Math.round((i + (j % 2 ? 1 : 0.5)) * cw), Math.round((j + 0.5) * ch)];
      lean.push(raw.normal[(y * raw.w + x) * 4]!);
    }
    expect(Math.max(...lean) - Math.min(...lean)).toBeGreaterThan(4);
    expect(Math.max(...lean) - Math.min(...lean)).toBeLessThan(40);
  });
});

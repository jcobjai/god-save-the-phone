import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import * as T from '../src/slice/textures';

// GFX-MAP, step 365: the joints of the stone houses were half as light as the stone and a centimetre wide: from across the street a sheet of squared paper.
const raw = T.rawOf({ kind: 'ashlar', args: [...GFX.stone.portland] });
const lum = (x: number, y: number): number => { const i = (y * raw.w + x) * 4; return 0.3 * raw.map[i]! + 0.59 * raw.map[i + 1]! + 0.11 * raw.map[i + 2]!; };
const row = (y: number): number => { let s = 0; for (let x = 0; x < raw.w; x++) s += lum(x, y); return s / raw.w; };

// Step 366: and those of the pavement were 14 mm of near black.
describe('paving', () => {
  const p = T.rawOf({ kind: 'paving', args: [89] });
  const at = (y: number): number => { let s = 0; for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4; s += p.map[i + 1]!; } return s / p.w; };
  const mid = (at(150) + at(190)) / 2;
  it('has joints of a mason\'s width, darker than the slabs and not black', () => {
    expect(at(0) / mid).toBeGreaterThan(0.56);
    expect(at(0) / mid).toBeLessThan(0.8);
    const dark = Array.from({ length: 24 }, (_, i) => at((i + p.h - 12) % p.h)).filter((v) => v < mid * 0.82).length;
    expect((dark / p.h) * GFX.slabs.metres).toBeLessThan(0.0125);
    expect(dark).toBeGreaterThan(2);
  });
});

describe('Portland stone', () => {
  it('has fine joints one can just see', () => {
    const [joint, stone] = [row(0), (row(60) + row(130)) / 2];
    expect(joint / stone).toBeGreaterThan(0.7);
    expect(joint / stone).toBeLessThan(0.93);
  });
  it('does not repeat a dark cloud every couple of metres', () => {
    const n = 8, side = raw.w / n, means: number[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (let y = 0; y < side; y += 4) for (let x = 0; x < side; x += 4) s += lum(i * side + x, j * side + y); means.push(s / (side / 4) ** 2); }
    const m = means.reduce((a, b) => a + b) / means.length;
    expect(Math.sqrt(means.reduce((a, b) => a + (b - m) ** 2, 0) / means.length) / m).toBeLessThan(0.035);
  });
  it('is on average the stone that the far walls are tinted to', () => {
    const lin = (c: number): number => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    for (const ch of [0, 1, 2]) { let s = 0; for (let i = ch; i < raw.map.length; i += 4) s += lin(raw.map[i]!); expect(Math.abs(s / (raw.w * raw.h) / GFX.farWall.near.portland![ch]! - 1)).toBeLessThan(0.03); }
  });
  it('is what the streets are built with', () => {
    expect(readFileSync('src/slice/slice.ts', 'utf8')).toContain('T.ashlar(...GFX.stone.portland)');
  });
});

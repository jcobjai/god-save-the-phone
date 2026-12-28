import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { sack } from '../src/slice/furniture';
import { MODELS } from '../src/slice/props';

// GFX-MAP, step 77: a heap of rubbish sacks was four smooth balls, each with a neck.
const corners = (r: number, sy: number, seed: number): [number, number, number][] => {
  const k = new Kit();
  sack(k, 0, 0, 0, r, sy, 0x141516, seed);
  return k.pack(false).flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => [p.position[i * 3]!, p.position[i * 3 + 1]!, p.position[i * 3 + 2]!] as [number, number, number]));
};

describe('a rubbish sack is a bag, not a ball', () => {
  const c = corners(0.3, 0.8, 1);
  const round = (lo: number, hi: number): number[] => c.filter(([, y]) => y > lo && y < hi).map(([x, , z]) => Math.hypot(x, z));
  it('sits on the ground on a wide flat bottom, and nothing of it is under it', () => {
    expect(Math.min(...c.map((p) => p[1]))).toBeGreaterThanOrEqual(-1e-6);
    const bottom = c.filter(([, y]) => y < 0.012).map(([x, , z]) => Math.hypot(x, z));
    expect(Math.max(...bottom)).toBeGreaterThan(0.3 * 0.55);
  });
  it('is drawn in to a tied neck with the loose end open above it', () => {
    const top = Math.max(...c.map((p) => p[1]));
    expect(top).toBeGreaterThan(0.3 * 0.8 * 1.6);
    expect(top).toBeLessThan(0.3 * 0.8 * 1.75 + 0.16);
    const neck = Math.min(...Array.from({ length: 12 }, (_, i) => Math.max(0, ...round(top - 0.12 + i * 0.01, top - 0.1 + i * 0.01))).filter((v) => v > 0));
    expect(neck).toBeLessThan(0.05);
    expect(Math.max(...round(top - 0.02, top + 1))).toBeGreaterThan(neck);
  });
  it('is creased: at one height it is not equally wide all round', () => {
    const r = round(0.17, 0.24);
    expect(Math.max(...r) / Math.min(...r)).toBeGreaterThan(1.12);
    expect(Math.max(...r)).toBeLessThan(0.3 * 1.15);
  });
  it('no two alike, and the same every time', () => {
    expect(corners(0.3, 0.8, 1)).toEqual(c);
    expect(corners(0.3, 0.8, 2)).not.toEqual(c);
  });
  it('and a heap is of them, for no more triangles than it can afford', () => {
    const k = new Kit();
    MODELS.sacks!(k, 'none' as never);
    const tris = k.pack(false).reduce((n, p) => n + p.position.length / 9, 0);
    expect(tris).toBeGreaterThan(1500);
    expect(tris).toBeLessThan(6000);
  });
});

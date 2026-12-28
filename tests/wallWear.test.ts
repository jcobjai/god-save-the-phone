import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { wallShares } from '../src/slice/merge';
import { wallWear } from '../src/slice/wear';

// GFX-MAP, step 147: every wall was as clean as the day it was built.
const W = 300;
const at = (i: number, y: number): number => wallWear(12 + i * 0.05, y, -40);
const row = (y: number): number[] => Array.from({ length: W }, (_, i) => at(i, y));
const mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / a.length;
const rough = (a: number[]): number => mean(a.slice(1).map((v, i) => Math.abs(v - a[i]!)));

describe('a wall has stood in the rain', () => {
  it('a little, everywhere, and never black', () => {
    const all = Array.from({ length: 40 }, (_, j) => row(2 + j * 0.3)).flat();
    expect(mean(all)).toBeGreaterThan(0.03);
    expect(mean(all)).toBeLessThan(0.16);
    expect(Math.max(...all)).toBeLessThan(0.45);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
  });
  it('in marks that run down it, not across', () => {
    const down = Array.from({ length: W }, (_, i) => Array.from({ length: 60 }, (_, j) => at(i, 3 + j * 0.05)));
    expect(mean(down.map(rough))).toBeLessThan(0.4 * mean(Array.from({ length: 60 }, (_, j) => rough(row(3 + j * 0.05)))));
  });
  it('and is dirtiest at the foot, where the street splashes it', () => {
    expect(mean(row(0.25))).toBeGreaterThan(mean(row(3)) + 0.06);
  });
  it('whichever way it faces', () => {
    const z = Array.from({ length: W }, (_, i) => wallWear(12, 5, -40 + i * 0.05));
    expect(rough(z)).toBeGreaterThan(0.5 * rough(row(5)));
  });
  it('and only what is a wall', () => {
    const walls = Object.keys(GFX.wallWear.walls);
    for (const yes of ['brickStock', 'stuccoWhite', 'portland']) expect(walls).toContain(yes);
    for (const no of ['paint', 'timber', 'marble', 'glazed']) expect(walls).not.toContain(no);
    const plan = new Map([['portland', { to: 'surf', data: [2, 0.8, 0, 0] as const }], ['timber', { to: 'surf', data: [1, 0.8, 0, 0] as const }], ['stuccoBlue', { to: 'surf', data: [0, 1, 0, 0] as const }]]);
    expect(wallShares(plan as never, 4)).toEqual([0, 0, 1, 0]);
  });
});

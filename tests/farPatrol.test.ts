import { describe, expect, it } from 'vitest';
import { POLICE_MODEL } from '../src/config';
import { FORK_Z, farMoped } from '../src/render/scooter';
import { SHEET } from '../src/map/tiles';
import { paintTile } from '../scripts/lib/atlas';

/** Mean colour (0 to 1) of a piece of a tile, in 128ths. */
const mean = (name: string, x: number, y: number, w: number, h: number): [number, number, number] => {
  const t = paintTile(name);
  const k = SHEET.size / 128;
  const sum = [0, 0, 0];
  for (let j = y * k; j < (y + h) * k; j++) for (let i = x * k; i < (x + w) * k; i++) for (let c = 0; c < 3; c++) sum[c]! += t.rgb[(j * SHEET.size + i) * 3 + c]!;
  return sum.map((v) => v / (w * h * k * k * 255)) as [number, number, number];
};
const teal = ([r, g, b]: number[]): boolean => g! > r! * 1.8 && b! > r! * 1.8;
const lime = ([r, g, b]: number[]): boolean => g! > b! * 1.6 && r! > b! * 1.4;

// GFX-MAP, step 63: the sculpted officer (`src/people/shade.ts`, stuff 14, 24, 47) has a teal yoke and cap over lime; the old
// figure who takes over at 42 m was lime all over, in a black cap and black trousers.
describe('an officer far off wears the kit of one near by', () => {
  it('has teal shoulders and sleeve tops over lime, front and back', () => {
    for (const x of [2, 50]) {
      expect(teal(mean('fig_patrol', x, 14, 8, 24)), `yoke at ${x}`).toBe(true);
      expect(lime(mean('fig_patrol', x, 60, 8, 24)), `body at ${x}`).toBe(true);
    }
    expect(teal(mean('fig_patrolarm', 40, 10, 40, 30))).toBe(true);
    expect(lime(mean('fig_patrolarm', 40, 60, 40, 14))).toBe(true);
  });
  it('has bare hands, a teal cap and a lime stripe down the leg', () => {
    expect(paintTile('fig_patrolarm').glow[(120 * SHEET.size * 2 + 128) | 0]).toBe(0.5);
    expect(teal(mean('fig_patrolhat', 10, 10, 100, 40))).toBe(true);
    expect(lime(mean('fig_patrolleg', 30, 20, 4, 60))).toBe(true);
  });
});

describe('a Patrol moped far off is the one near by', () => {
  const g = farMoped(POLICE_MODEL.moped);
  it('has white panniers, not blue', () => {
    const c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++) expect(c.getZ(i)).toBeLessThan(c.getX(i) * 2.5);
  });
  it('has a leg shield that narrows to the foot, as wide as the real one', () => {
    const p = g.getAttribute('position');
    const wide = (y0: number, y1: number): number => {
      let w = 0;
      for (let i = 0; i < p.count; i++) if (p.getY(i) >= y0 && p.getY(i) <= y1 && Math.abs(p.getZ(i) - FORK_Z - 0.115) < 0.03) w = Math.max(w, Math.abs(p.getX(i)));
      return w;
    };
    expect(wide(0.68, 0.76)).toBeGreaterThan(0.18);
    // The footboard's front edge is close by at that height, so its corners are told apart by depth.
    const foot: number[] = [];
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - 0.3) < 1e-4 && Math.abs(p.getZ(i) - FORK_Z - 0.11) < 1e-4) foot.push(Math.abs(p.getX(i)));
    expect(Math.max(...foot)).toBeLessThan(0.12);
  });
  it('stays cheap', () => expect((g.index ? g.index.count : g.getAttribute('position').count) / 3).toBeLessThanOrEqual(400));
});

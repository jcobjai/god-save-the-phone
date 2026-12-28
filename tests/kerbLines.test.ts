import { describe, expect, it } from 'vitest';
import { band, kerbRuns } from '../scripts/lib/kerbLines';
import type { Pt } from '../src/map/geom2d';

// GFX-MAP, step 95: the lines at the kerb follow the kerb, round the corners too.
// A crossroads' south-west corner and its two kerbs, the road on the left: up a side street, round, and away west.
const arc = (n: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (Math.PI / 2); return [-2 + 2 * Math.cos(a), -2 + 2 * Math.sin(a)] as const; });
const kerb: Pt[] = [[0, -40], ...arc(6), [-40, 0], [-40, 30], [30, 30], [30, -40]];
const RULE = { step: 1, reach: 6, least: 2 };
const len = (p: readonly Pt[]): number => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0);

describe('the lines at the kerb', () => {
  // Lined along the main road (north of the corner's end), not up the side street.
  const kind = (p: Pt): number => (p[1] > -0.4 && p[1] < 0.5 && p[0] > -39.5 ? 1 : 0);
  it('go round the corner and a little way into the side street, in one piece', () => {
    const runs = kerbRuns([kerb], kind, RULE);
    expect(runs).toHaveLength(1);
    const south = Math.min(...runs[0]!.pts.map((p) => p[1]));
    expect(south).toBeLessThan(-4.5);
    expect(south).toBeGreaterThan(-9);
    // On the kerb all the way: through every point of the arc.
    for (const q of arc(6)) expect(runs[0]!.pts.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6)).toBe(true);
  });
  it('take no more points than the bends need', () => {
    expect(kerbRuns([kerb], kind, RULE)[0]!.pts.length).toBeLessThan(14);
  });
  it('stop at a crossing and do not reach over it', () => {
    const runs = kerbRuns([kerb], (p) => (p[0] < -10 && p[0] > -20 ? -1 : kind(p)), RULE);
    expect(runs).toHaveLength(2);
    for (const r of runs) for (const p of r.pts) expect(p[0] > -10.01 || p[0] < -18.99).toBe(true);
  });
  it('leave out scraps, and go right round an island', () => {
    expect(kerbRuns([kerb], (p) => (p[0] < -10 && p[0] > -11.5 && p[1] > -0.4 ? 1 : 0), { ...RULE, reach: 0 })).toHaveLength(0);
    const island: Pt[] = [[0, 0], [0, 4], [9, 4], [9, 0]];
    const [r] = kerbRuns([island], () => 1, RULE);
    expect(r!.closed).toBe(true);
    expect(r!.pts).toHaveLength(4);
  });
  it('are as wide on a bend as on the straight, with no gap at the joints', () => {
    const quads = band(arc(6), false, 0.2, 0.08);
    expect(quads).toHaveLength(6);
    quads.forEach((q, i) => {
      if (i) {
        expect(q[0]).toEqual(quads[i - 1]![1]);
        expect(q[3]).toEqual(quads[i - 1]![2]);
      }
      // 0.2 m further on to the road (left of the way it runs) than the line it follows.
      const r = Math.hypot(q[0]![0] + 2, q[0]![1] + 2);
      expect(Math.abs(r - 2)).toBeCloseTo(0.16, 1);
    });
    expect(len([quads[2]![0]!, quads[2]![3]!])).toBeCloseTo(0.08, 2);
  });
});

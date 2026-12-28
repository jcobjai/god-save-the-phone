import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLEANERS, TABLES } from '../src/config';
import { withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { cleanerSpots, cleanersAt, cleanerwear, wiping } from '../src/slice/cleaners';
import { Held } from '../src/slice/held';
import { NAV } from './harness';

// GFX-MAP, step 387: every window in town was clean and nobody had ever been seen to clean one.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const nav = withTables(NAV, COLLISION);
const spots = cleanerSpots(nav, COLLISION.walls);
const pose = () => ({ armL: 0, armR: 0, elbow: 0, elbowL: 0, lean: 0, turn: 0, twist: 0, sit: false, tip: 0 });

describe('window cleaners', () => {
  it('are at some shops, well apart, the same every time', () => {
    expect(spots.length).toBeGreaterThan(12);
    expect(spots.length).toBeLessThan(125);
    for (const p of spots) for (const q of spots) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(CLEANERS.apart);
    expect(cleanerSpots(nav, COLLISION.walls)).toEqual(spots);
  });
  it('have room: nothing else stands there', () => {
    for (const p of spots) for (const q of nav.props) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(TABLES.propClear);
  });
  it('face the glass', () => {
    const all = cleanersAt(spots, 0.14);
    expect(all.length).toBe(spots.length);
    all.forEach((q, i) => {
      // They face -z of their own place; `h` of the spot looks at the street.
      const h = spots[i]!.h!;
      expect(-q.at[8]!).toBeCloseTo(-Math.sin(h), 3);
      expect(-q.at[10]!).toBeCloseTo(Math.cos(h), 3);
      expect(q.has).toBe('blade');
      expect(q.out).toBe(true);
    });
  });
  it('draw the blade down the glass from side to side, then stoop to the bucket', () => {
    const l = Array.from({ length: 400 }, (_, k) => ({ ...wiping(3, k * 0.05, pose()) }));
    const range = (f: (p: (typeof l)[number]) => number): number => Math.max(...l.map(f)) - Math.min(...l.map(f));
    expect(range((p) => p.armR)).toBeGreaterThan(0.9);
    expect(range((p) => p.twist)).toBeGreaterThan(0.5);
    expect(Math.max(...l.map((p) => p.lean))).toBeGreaterThan(0.45);
    // Never a jump.
    for (let k = 1; k < l.length; k++) for (const f of ['armR', 'elbow', 'twist', 'lean', 'turn'] as const) expect(Math.abs(l[k]![f] - l[k - 1]![f]), f).toBeLessThan(0.2);
  });
  it('dress for it, and have a blade and a bucket', () => {
    for (const i of [0, 1, 2]) expect(['cap', 'beanie', 'flatcap']).toContain(cleanerwear(i).hair);
    const names: string[] = [];
    new Held(2).root.traverse((o) => names.push(o.name));
    expect(names).toEqual(expect.arrayContaining(['held_blade', 'held_bucket']));
  });
});

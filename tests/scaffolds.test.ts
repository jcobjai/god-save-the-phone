import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCAFFOLD } from '../src/config';
import { inRing } from '../src/map/edge';
import { toSeg } from '../src/map/backStreets';
import { polesOf, scaffoldsOn } from '../src/map/scaffolds';
import type { CollisionData, NavData } from '../src/map/types';
import { streetSolids } from '../src/sim/streetSolids';
import { Kit } from '../src/slice/kit';
import { scaffoldOf } from '../src/slice/scaffold';

// GFX-MAP, step 377: no house in either town ever had the builders in.
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${f}`, 'utf8')) as T;
const S = SCAFFOLD;
describe.each([['the West End', '']] as const)('scaffolding in %s', (_, dir) => {
  const nav = read<NavData>(`${dir}nav.json`);
  const collision = read<CollisionData>(`${dir}collision.json`);
  const all = scaffoldsOn(nav, collision);
  it('is on some houses, the same every time, apart', () => {
    expect(all.length).toBeGreaterThanOrEqual(5);
    expect(all.length).toBeLessThanOrEqual(S.most);
    expect(scaffoldsOn(nav, collision)).toEqual(all);
  });
  it('stands on the pavement, out of every house and of the way people walk, and is hard', () => {
    for (const s of all)
      for (const [x, z] of polesOf(s).at) {
        expect(collision.walls.some((w) => w.y0 < 2 && inRing(w.ring, x, z)), `${x},${z}`).toBe(false);
        for (const e of nav.roads.edges) for (let i = 1; i < e.points.length; i++) expect(toSeg(x, z, e.points[i - 1]![0], e.points[i - 1]![1], e.points[i]![0], e.points[i]![1])).toBeGreaterThan(e.width / 2);
        for (const e of nav.pavements.edges) for (let i = 1; i < e.points.length; i++) expect(toSeg(x, z, e.points[i - 1]![0], e.points[i - 1]![1], e.points[i]![0], e.points[i]![1])).toBeGreaterThanOrEqual(S.walk - 0.01);
      }
    expect(streetSolids({ ...nav, scaffolds: all }).length - streetSolids(nav).length).toBe(all.reduce((n, s) => n + polesOf(s).at.length, 0));
  });
});

describe('a scaffold', () => {
  const k = new Kit();
  scaffoldOf(k, 9, 15, 4, 3, () => 'paint');
  const parts = k.pack(false);
  it('leaves room for people under it, stops short of the roof, and has lamps', () => {
    const cloth = parts.find((p) => p.name === 'blown' || p.name.startsWith('wrap'))!;
    const ys = [...cloth.position].filter((_, i) => i % 3 === 1);
    expect(Math.min(...ys)).toBeGreaterThan(S.deck);
    expect(Math.max(...ys)).toBeLessThan(15);
    expect(parts.some((p) => p.name === 'festoon')).toBe(true);
    const n = parts.reduce((t, p) => t + p.position.length / 9, 0);
    expect(n).toBeLessThan(9000);
  });
  // Step 412: a great blank sheet over a whole house, stiff as a board.
  const made = (seed: number): ReturnType<Kit['pack']> => { const q = new Kit(); scaffoldOf(q, 9, 15, 4, seed, () => 'paint'); return q.pack(false); };
  const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
  const printed = seeds.filter((s) => made(s).some((p) => p.name.startsWith('wrap')));
  it('of some, is hung with a picture of the house, whole from the boards to the top', () => {
    expect(printed.length).toBeGreaterThan(3);
    expect(printed.length).toBeLessThan(16);
    const p = made(printed[0]!).find((q) => q.name.startsWith('wrap'))!;
    const [us, vs] = [0, 1].map((o) => [...p.uv].filter((_, i) => i % 2 === o));
    expect(Math.min(...vs!)).toBeLessThan(0.05);
    expect(Math.max(...vs!)).toBeGreaterThan(0.97);
    // Whole windows, whatever the length of it: the picture begins and ends with itself.
    const p0 = [...p.position];
    const front = us!.filter((_, i) => p0[i * 3]! >= 0 && p0[i * 3]! <= 9 && p0[i * 3 + 2]! > S.outer);
    expect((Math.max(...front) - Math.min(...front)) % 1).toBeCloseTo(0, 5);
  });
  it('and of the rest, in cloth that stirs, fast at its ties', () => {
    const cloth = made(seeds.find((s) => !printed.includes(s))!).find((p) => p.name === 'blown')!;
    const far = [...cloth.uv].filter((_, i) => i % 2 === 1);
    expect(far.some((v) => Math.abs(v) < 1e-6)).toBe(true);
    expect(Math.max(...far)).toBeGreaterThan(0.08);
    expect(Math.max(...far)).toBeLessThan(0.3);
  });
});

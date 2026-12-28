import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CUTS } from '../src/config';
import { CUT_LIST } from '../src/map/cuts';
import type { CollisionData } from '../src/map/types';
import { CutThroughs } from '../src/sim/CutThroughs';
import { newProfile, repairProfile } from '../src/sim/profile';
import { Surface, blankSurface } from '../src/sim/surface';
import { DT, NAV, makeGame } from './harness';
import { STAGE } from '../src/map/stage';

const walls = (JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData).walls.filter((w) => w.y0 <= 1.5);
const cross = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): boolean => {
  const o = (p: readonly number[], q: readonly number[], r: readonly number[]): number => (q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const hitsWall = (a: readonly number[], b: readonly number[]): boolean =>
  walls.some((w) => {
    for (let i = 0; i < w.ring.length; i += 2) if (cross(a, b, [w.ring[i]!, w.ring[i + 1]!], [w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!])) return true;
    return false;
  });
const surface = new Surface(NAV.roads.edges);

describe('signposted cut-throughs', () => {
  it('are many, and have a name of their own', () => {
    expect(CUT_LIST.length).toBeGreaterThanOrEqual(35);
    expect(new Set(CUT_LIST.map((c) => c.name)).size).toBe(CUT_LIST.length);
    for (const name of ['WARDOUR MEWS', 'SOHO SQUARE PATH', 'CROWN PASSAGE']) expect(CUT_LIST.some((c) => c.name === name)).toBe(true);
  });
  it('can be ridden along their whole line, off every road the Patrol drives on', () => {
    const hit = blankSurface();
    for (const c of CUT_LIST) {
      if (c.kind === 'arcade') continue;
      for (let i = 0; i + 1 < c.path.length; i++) expect(hitsWall(c.path[i]!, c.path[i + 1]!), c.name).toBe(false);
      const mid = c.path[Math.floor(c.path.length / 2)]!;
      if (c.path.length > 2) expect(surface.at(mid[0], mid[1], hit).road, c.name).toBe(false);
    }
  });
  it('have posts that stand on the pavement with their boards clear of the walls, and arcade doors that exist', () => {
    const hit = blankSurface();
    for (const c of CUT_LIST) {
      for (const s of c.signs) {
        const L = CUTS.sign.length * (s.out ? -1 : 1);
        surface.at(s.x, s.z, hit);
        // On the same side of the walls as the way in (arcades: as the street in front of a door).
        const open = c.kind === 'arcade' ? (c.doors ?? []).map((d) => NAV.venues.find((v) => v.id === d)!).map((v) => [v.x + Math.sin(v.h) * 2, v.z - Math.cos(v.h) * 2]) : c.path;
        expect(open.some((p) => Math.hypot(p[0]! - s.x, p[1]! - s.z) < 16 && !hitsWall([s.x, s.z], p)), `${c.name} at ${s.x}, ${s.z}`).toBe(true);
        expect(hit.road || hit.alley, c.name).toBe(false);
        expect(hitsWall([s.x, s.z], [s.x + Math.sin(s.h) * L, s.z - Math.cos(s.h) * L]), c.name).toBe(false);
      }
      for (const d of c.doors ?? []) expect(NAV.venues.find((v) => v.id === d)?.name).toBe(c.name);
      if (c.kind !== 'arcade') expect(c.signs.length, c.name).toBeGreaterThanOrEqual(1);
    }
  });
  it('point at one ahead before one behind, do not dither, and spare a wide ride the narrow ones', () => {
    const cut = (name: string, x: number, kind: 'through' | 'arcade'): (typeof CUT_LIST)[number] => ({ name, kind, path: [[x, 0], [x, 400]], signs: [], paint: [] });
    const c = new CutThroughs([cut('A', -20, 'through'), cut('B', 26, 'arcade')]);
    expect(c.nearest(0, 0, Math.PI / 2)?.cut.name).toBe('B');
    expect(c.nearest(-2, 0, 0)?.cut.name).toBe('B'); // a little nearer A, but not worth changing for
    expect(c.nearest(0, 0, Math.PI / 2, false)?.cut.name).toBe('A');
    expect(c.nearest(900, 900, 0)).toBeNull();
  });
  it('pay once, the first time, and not for a look at the mouth', () => {
    const { g, bike, run } = makeGame();
    const c = CUT_LIST.find((q) => q.name === 'WARDOUR MEWS')!;
    bike.to(c.path[0]![0], c.path[0]![1]);
    expect(run(0.2).some((e) => e.type === 'cut_found')).toBe(false);
    const cash = g.profile.cash;
    bike.motion.charge = 0;
    const deep = c.path.at(-1)!;
    bike.to(deep[0], deep[1]);
    expect(run(0.2).filter((e) => e.type === 'cut_found')).toHaveLength(1);
    expect(g.profile.cash).toBe(cash + CUTS.cash);
    expect(bike.motion.charge).toBeCloseTo(Math.min(bike.tuning.boostTank, CUTS.charge), 0);
    bike.to(c.path[0]![0], c.path[0]![1]);
    run(0.2);
    bike.to(deep[0], deep[1]);
    expect(run(0.5).some((e) => e.type === 'cut_found')).toBe(false);
    expect(g.profile.cash).toBe(cash + CUTS.cash);
  });
  it('are pointed out when wanted, and not when nobody is looking', () => {
    const { g, bike } = makeGame();
    const c = CUT_LIST.find((q) => q.name === 'MEARD STREET')!;
    bike.to(c.path[0]![0], c.path[0]![1]);
    g.step(DT, false);
    expect(g.wayOut).toBeNull();
    g.wanted.golden = false;
    g.wanted.stars = 2;
    g.wanted.heat = 120;
    g.wanted.hidden = false;
    g.step(DT, false);
    expect(g.wayOut).not.toBeNull();
  });
  it('survive a save, without names that are not real', () => {
    expect(repairProfile({ ...newProfile(), cuts: ['MEARD STREET', 'MEARD STREET', 'ATLANTIS', 3 as never] }).cuts).toEqual(['MEARD STREET']);
    expect(repairProfile({}).cuts).toEqual([]);
  });
});

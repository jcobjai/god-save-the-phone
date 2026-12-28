import { describe, expect, it } from 'vitest';
import { makeGame, NAV } from './harness';

// GFX-MAP, step 121: put back at the start (R, or after a bust), the rider came to a street with nobody in it: walkers turn up
// 124 m away and cars 180 m, and nothing had told them the rider was somewhere else.
const [s, far] = [NAV.spawns[0]!, NAV.spawns.reduce((a, b) => (Math.hypot(b.x - NAV.spawns[0]!.x, b.z - NAV.spawns[0]!.z) > Math.hypot(a.x - NAV.spawns[0]!.x, a.z - NAV.spawns[0]!.z) ? b : a))];
const near = (list: { active: boolean; x: number; z: number }[], x: number, z: number, r: number): number => list.filter((p) => p.active && Math.hypot(p.x - x, p.z - z) < r).length;
const moved = Math.hypot(far.x - s.x, far.z - s.z);

describe('put down somewhere else', () => {
  it('has a street with people and cars in it, not the ones left behind', () => {
    const { g, bike, run } = makeGame(undefined, far.x, far.z);
    expect(moved).toBeGreaterThan(250);
    run(3);
    bike.to(s.x, s.z);
    g.arrive(moved);
    run(3);
    expect(near(g.peds.peds, s.x, s.z, 60)).toBeGreaterThan(15);
    expect(near(g.traffic.cars, s.x, s.z, 170)).toBeGreaterThan(3);
  });
  it('is the same street, with the same people, if it is only round the corner', () => {
    const { g, bike, run } = makeGame(undefined, s.x, s.z);
    run(3);
    const looks = g.peds.peds.map((p) => p.look);
    bike.to(s.x + 10, s.z);
    g.arrive(10);
    run(0.1);
    expect(g.peds.peds.filter((p, i) => p.look === looks[i]).length).toBeGreaterThan(looks.length * 0.9);
  });
});

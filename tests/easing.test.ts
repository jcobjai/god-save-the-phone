import { describe, expect, it } from 'vitest';
import { SIM, TRAFFIC, TRAFFIC_MODEL } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavGraph, RoadEdge } from '../src/map/types';
import { Traffic } from '../src/sim/Traffic';

// GFX-MAP, step 212: every car braked at 1.4 g for whatever it came to, as if it had hit a wall, and took corners at full speed.
const DT = 1 / SIM.hz;
const road = (points: [number, number][], a: number, b: number): RoadEdge => ({ a, b, points, name: 'r', class: 'primary', width: 12, oneway: false });
const straight: NavGraph<RoadEdge> = { nodes: [[-400, 0], [400, 0]], edges: [road([[-400, 0], [400, 0]], 0, 1)] };
const put = (t: Traffic, i: number, x: number, speed: number): void => {
  Object.assign(t.cars[i]!, { active: true, kind: 'car', edge: 0, dist: 400 + x, dir: 1, speed, heading: Math.PI / 2, x, z: -TRAFFIC.laneOffset, px: x, pz: -TRAFFIC.laneOffset, pheading: Math.PI / 2 });
};
const AWAY = { x: 0, z: 90, vx: 0, vz: 0 };
/** The hardest it brakes from above walking pace (m/s2), and whether it slid, over `s` seconds. */
const ride = (t: Traffic, s: number, player: () => typeof AWAY): { hard: number; slid: boolean } => {
  const c = t.cars[0]!;
  let [hard, slid] = [0, false];
  for (let i = 0; i < s / DT; i++) {
    const was = c.speed;
    t.step(DT, player());
    if (was > 3) hard = Math.max(hard, (was - c.speed) / DT);
    slid ||= c.slides;
  }
  return { hard, slid };
};

describe('how a car slows down', () => {
  it('eases up to one standing in the road, well before it', () => {
    const t = new Traffic(straight, new Rng(2), 2);
    put(t, 0, 0, TRAFFIC.speed);
    put(t, 1, 60, 0);
    const held = { x: 60 + TRAFFIC_MODEL.kinds.car.length / 2 + 3, z: -TRAFFIC.laneOffset, vx: 0, vz: 0 };
    const { hard, slid } = ride(t, 14, () => held);
    expect(hard).toBeLessThan(6);
    expect(slid).toBe(false);
    expect(t.cars[0]!.speed).toBe(0);
    const gap = t.cars[1]!.x - t.cars[0]!.x - TRAFFIC_MODEL.kinds.car.length;
    expect(gap).toBeGreaterThan(0.5);
    expect(gap).toBeLessThan(9);
  });
  it('follows a slower one at its speed, without a stab at the brakes', () => {
    const t = new Traffic(straight, new Rng(2), 2);
    put(t, 0, -60, TRAFFIC.speed);
    put(t, 1, -30, 5);
    const lead = t.cars[1]!;
    const { hard, slid } = ride(t, 14, () => {
      lead.speed = 5;
      return AWAY;
    });
    expect(hard).toBeLessThan(6);
    expect(slid).toBe(false);
    expect(t.cars[0]!.speed).toBeGreaterThan(4);
    expect(t.cars[0]!.speed).toBeLessThan(6);
    const gap = lead.x - t.cars[0]!.x - TRAFFIC_MODEL.kinds.car.length;
    expect(gap).toBeGreaterThan(1.5);
    expect(gap).toBeLessThan(8);
  });
  it('stands on its brakes for a rider who cuts in, and slides', () => {
    const t = new Traffic(straight, new Rng(2), 1);
    put(t, 0, 0, TRAFFIC.speed);
    for (let i = 0; i < 30; i++) t.step(DT, AWAY);
    const { hard, slid } = ride(t, 2, () => ({ x: 13, z: -TRAFFIC.laneOffset, vx: 0, vz: 0 }));
    expect(hard).toBeGreaterThan(12);
    expect(slid).toBe(true);
    expect(t.cars[0]!.slides).toBe(false);
  });
  it('slows for a corner and gathers speed after it', () => {
    const corner: NavGraph<RoadEdge> = { nodes: [[-200, 0], [0, 0], [0, 200], [0, -8]], edges: [road([[-200, 0], [0, 0]], 0, 1), road([[0, 0], [0, 200]], 1, 2), { ...road([[0, 0], [0, -8]], 1, 3), alley: true } as RoadEdge] };
    const t = new Traffic(corner, new Rng(2), 1);
    Object.assign(t.cars[0]!, { active: true, kind: 'car', edge: 0, dist: 140, dir: 1, speed: TRAFFIC.speed, heading: Math.PI / 2, x: -60, z: -2.1, px: -60, pz: -2.1, pheading: Math.PI / 2 });
    const c = t.cars[0]!;
    let [least, hard, after] = [99, 0, 0];
    for (let i = 0; i < 60 * 18; i++) {
      const was = c.speed;
      t.step(DT, { x: 60, z: 60, vx: 0, vz: 0 });
      hard = Math.max(hard, (was - c.speed) / DT);
      if (Math.hypot(c.x, c.z) < 6) least = Math.min(least, c.speed);
      if (c.edge === 1 && c.z > 40) after = Math.max(after, c.speed);
    }
    expect(least).toBeLessThan(TRAFFIC.corner + 0.6);
    expect(least).toBeGreaterThan(2);
    expect(hard).toBeLessThan(6);
    expect(after).toBeGreaterThan(TRAFFIC.speed - 0.5);
  });
});

import { describe, expect, it } from 'vitest';
import { ARCADE, BIKE, BOOST, PATROL, PAVEMENT, POLICE, WANTED } from '../src/config';
import { Rng } from '../src/core/rng';
import { NEUTRAL_INPUT, createMotion, forwardSpeed, stepMotion } from '../src/sim/bikeModel';
import { arcadeEntry } from '../src/sim/arcades';
import { GraphPaths } from '../src/sim/PavementPaths';
import { RouteField, VEHICLE_EDGE, ANY_EDGE } from '../src/sim/RoadMover';
import { Traffic } from '../src/sim/Traffic';
import { DT, NAV, makeGame } from './harness';

describe('boost', () => {
  const hold = { ...NEUTRAL_INPUT, throttle: 1, boost: true };
  const ride = { ...NEUTRAL_INPUT, throttle: 1 };
  const run = (m: ReturnType<typeof createMotion>, input: typeof hold, seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i++) stepMotion(m, input, DT, true);
  };
  it('drains while held, stops when empty, and is quicker than the throttle', () => {
    const m = createMotion();
    run(m, hold, BIKE.boostTank - 0.2);
    expect(m.boosting).toBe(true);
    expect(forwardSpeed(m)).toBeGreaterThan(BIKE.maxSpeed);
    run(m, hold, 0.3);
    expect(m.boosting).toBe(false);
    expect(m.charge).toBeLessThan(BOOST.minStart);
  });
  it('recharges slowly on the throttle and faster coasting, up to the tank', () => {
    const a = createMotion();
    run(a, ride, 3);
    a.charge = 0;
    const b = { ...a };
    run(a, ride, 1);
    run(b, { ...NEUTRAL_INPUT }, 1);
    expect(a.charge).toBeCloseTo(BOOST.recharge, 1);
    expect(b.charge).toBeGreaterThan(a.charge * 2);
    run(a, ride, 60);
    expect(a.charge).toBe(BIKE.boostTank);
  });
  it('does not outrun a five-star patrol car on an open road', () => {
    const car = POLICE.speed.car * (1 + POLICE.speedPerStar * 4) * PATROL.effort[5]!.speed;
    expect(BIKE.boostMaxSpeed).toBeLessThanOrEqual(car);
    expect(BIKE.boostMaxSpeed).toBeGreaterThan(car * 0.9);
  });
  it('pickups sit in alleys and parks and refill the tank', () => {
    const { g, bike, run: play } = makeGame();
    expect(g.pickups.length).toBeGreaterThanOrEqual(12);
    const p = g.pickups[0]!;
    bike.motion.charge = 0;
    bike.to(p.x, p.z);
    expect(play(0.1).filter((e) => e.type === 'pickup')).toHaveLength(1);
    expect(bike.motion.charge).toBeGreaterThan(1);
    expect(play(0.5).some((e) => e.type === 'pickup')).toBe(false);
  });
});

describe('car-proof edges', () => {
  const roads = new GraphPaths(NAV.roads, 12, 40);
  it('the map has alleys, and a car has no route into one while a rider does', () => {
    const alleys = NAV.roads.edges.filter((e) => e.alley);
    expect(alleys.length).toBeGreaterThan(40);
    const car = new RouteField(roads, VEHICLE_EDGE);
    const foot = new RouteField(roads, ANY_EDGE);
    car.rebuild(0, 0);
    foot.rebuild(0, 0);
    // Yards whose only way in is an alley: reachable on foot, not by car.
    let inside = 0;
    NAV.roads.nodes.forEach((_, n) => {
      const es = roads.edgesAt(n);
      if (es.length === 0 || !es.every((e) => NAV.roads.edges[e]!.alley)) return;
      expect(car.cost[n]).toBe(Infinity);
      if (Number.isFinite(foot.cost[n]!)) inside++;
    });
    expect(inside).toBeGreaterThan(5);
  });
  it('civilian traffic stays out of them', () => {
    const t = new Traffic(NAV.roads, new Rng(9));
    for (let i = 0; i < 60 * 60; i++) {
      t.step(DT, { x: 0, z: -150, vx: 0, vz: 0 });
      for (const c of t.cars) if (c.active) expect(NAV.roads.edges[c.edge]!.alley ?? false).toBe(false);
    }
  });
  it('knows road from pavement from alley', () => {
    const { g } = makeGame();
    const hit = { edge: -1, distance: 0, alley: false, road: false };
    const main = NAV.roads.edges.find((e) => e.name === 'Oxford Street')!;
    expect(g.surface.at(main.points[0]![0], main.points[0]![1], hit).road).toBe(true);
    const yard = NAV.roads.edges.find((e) => e.alley && Math.hypot(e.points[0]![0] - e.points.at(-1)![0], e.points[0]![1] - e.points.at(-1)![1]) > 20)!;
    const pt = roads.pointAt(NAV.roads.edges.indexOf(yard), roads.lengths[NAV.roads.edges.indexOf(yard)]! / 2, { x: 0, z: 0, tx: 0, tz: 0 });
    expect(g.surface.at(pt.x, pt.z, hit)).toMatchObject({ alley: true, road: false });
  });
});

describe('pavements and arcades', () => {
  it('the pavement slows you, and annoys witnesses without ever calling the Patrol out on its own', () => {
    const { g, bike, run } = makeGame();
    run(0.5);
    const ped = g.peds.peds.find((p) => p.active)!;
    let nags = 0;
    for (let i = 0; i < 60 * 60; i++) {
      bike.to(ped.x + 3, ped.z);
      bike.curr.y = NAV.kerbHeight;
      bike.motion.vz = -6;
      g.step(DT, false);
      nags += g.events.filter((e) => e.type === 'pavement_ride').length;
      if (g.onPavement) expect(bike.motion.speedScale).toBe(PAVEMENT.speedScale);
    }
    expect(nags).toBeGreaterThan(0);
    expect(g.wanted.heat).toBeLessThan(WANTED.starThresholds[0]);
    expect(g.wanted.stars).toBe(0);
  });
  it('every arcade has two doors that point at each other', () => {
    const doors = NAV.venues.filter((v) => v.kind === 'arcade');
    expect(doors.length).toBeGreaterThanOrEqual(6);
    for (const d of doors) expect(NAV.venues.find((v) => v.id === d.link)?.link).toBe(d.id);
  });
  it('riding into a door takes you out of sight and out of the other side', () => {
    const { g, bike, run } = makeGame();
    const door = NAV.venues.find((v) => v.kind === 'arcade')!;
    const to = NAV.venues.find((v) => v.id === door.link)!;
    expect(arcadeEntry([door], door.x, door.z, door.h, 8)).toBeNull(); // heading out
    expect(arcadeEntry([door], door.x, door.z, door.h + Math.PI, 1)).toBeNull(); // too slow
    bike.to(door.x, door.z);
    bike.motion.heading = door.h + Math.PI;
    bike.motion.vx = Math.sin(bike.motion.heading) * 8;
    bike.motion.vz = -Math.cos(bike.motion.heading) * 8;
    const first = run(0.1);
    expect(first.some((e) => e.type === 'passage')).toBe(true);
    expect(g.passage).not.toBeNull();
    const rest = run(ARCADE.maxTime + 0.1);
    expect(rest.some((e) => e.type === 'passage_exit')).toBe(true);
    expect(Math.hypot(bike.curr.x - to.x, bike.curr.z - to.z)).toBeLessThan(0.5);
    expect(forwardSpeed(bike.motion)).toBeGreaterThan(3);
    expect(g.passage).toBeNull();
  });
});

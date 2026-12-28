import { describe, expect, it } from 'vitest';
import { PATROL, POLICE, WANTED } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavGraph, RoadEdge } from '../src/map/types';
import { GraphPaths } from '../src/sim/PavementPaths';
import { type LosTest, Police } from '../src/sim/Police';
import { addHeat, climbShare, coolProgress, createWanted, endGolden, snatchHeat, starsForHeat, tickWanted } from '../src/sim/wanted';

const DT = 1 / 60;
const run = (w: ReturnType<typeof createWanted>, seconds: number, seen: boolean): string[] => {
  const out: string[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const r = tickWanted(w, DT, seen);
    if (r !== 'none') out.push(r);
  }
  return out;
};

describe('wanted level', () => {
  it('maps heat to stars at the thresholds', () => {
    expect(starsForHeat(0)).toBe(0);
    WANTED.starThresholds.forEach((t, i) => {
      expect(starsForHeat(t - 0.01)).toBe(i);
      expect(starsForHeat(t)).toBe(i + 1);
    });
    expect(starsForHeat(9999)).toBe(5);
  });

  it('no single phone is worth a star, however many people saw it', () => {
    for (const [seen, police] of [[false, false], [true, false], [true, true]] as const) {
      const w = createWanted();
      snatchHeat(w, seen, police);
      expect(w.stars, `${seen} ${police}`).toBe(0);
      expect(w.heat).toBeGreaterThan(0);
    }
    const quiet = createWanted();
    snatchHeat(quiet, false, false);
    expect(quiet.heat).toBeCloseTo(WANTED.unseenSnatchHeat * climbShare(0));
  });

  it('uses the reachable thresholds, and leaves the lazy Patrol as it was', () => {
    expect(WANTED.starThresholds).toEqual([35, 80, 130, 185, 240]);
    expect(WANTED.maxHeat).toBe(300);
    expect(PATROL.effort.slice(1, 4)).toEqual([
      { speed: 0.45, searchAfter: 1, giveUp: 2, stall: 0 },
      { speed: 0.55, searchAfter: 1.2, giveUp: 3, stall: 0.14 },
      { speed: 0.65, searchAfter: 1.6, giveUp: 4, stall: 0.1 },
    ]);
    expect(POLICE.roster.slice(1, 4)).toEqual([['foot'], ['foot', 'foot', 'moped'], ['foot', 'foot', 'moped', 'car']]);
    expect(PATROL.oneTurnStars).toBe(3);
    expect(WANTED.byStar.decay).toEqual([10, 9, 7, 5, 3, 1.6]);
  });

  it('after the feast, counting starts from nothing; four stars is a long way, and three to four the longest step (D-023)', () => {
    for (const gap of [4, 10, 15]) {
      const w = createWanted();
      w.golden = true;
      for (let i = 0; i < WANTED.goldenSnatches; i++) snatchHeat(w, true, false);
      expect(w.stars).toBe(0);
      endGolden(w);
      expect(w.stars).toBe(0);
      const at: number[] = [];
      for (let n = 1; n <= 60 && w.stars < 5; n++) {
        run(w, gap, true); // somebody has an eye on them: nothing drains
        snatchHeat(w, true, false);
        at[w.stars] ??= n;
      }
      expect(at[1], `${gap} s`).toBeGreaterThanOrEqual(4);
      expect(at[4], `${gap} s`).toBeGreaterThanOrEqual(20);
      expect(at[4], `${gap} s`).toBeLessThan(at[5]!);
      expect(at[5], `${gap} s`).toBeLessThanOrEqual(45);
      expect(at[4]! - at[3]!, `${gap} s`).toBeGreaterThan(at[3]! - at[2]!);
    }
  });

  it('a messy spree gets to four and five stars, but not in a couple of phones', () => {
    const w = createWanted();
    const at: number[] = [];
    for (let n = 1; n <= 60; n++) {
      snatchHeat(w, true, false);
      at[w.stars] ??= n;
    }
    expect(at[1]).toBeGreaterThanOrEqual(3);
    expect(at[4]).toBeGreaterThanOrEqual(20);
    expect(at[5]).toBeLessThanOrEqual(45);
  });

  it('repeat snatches and snatching in front of police add more', () => {
    const a = createWanted();
    const first = snatchHeat(a, true, false);
    const second = snatchHeat(a, true, false);
    expect(second).toBeCloseTo(first + WANTED.repeatHeat * climbShare(0));
    const b = createWanted();
    expect(snatchHeat(b, true, true)).toBeCloseTo(first + WANTED.nearPoliceHeat * climbShare(0));
  });

  it('caps heat and stars', () => {
    const w = createWanted();
    addHeat(w, 1e6);
    expect(w.heat).toBe(WANTED.maxHeat);
    expect(w.stars).toBe(5);
  });

  it('does not decay while police can see the player', () => {
    const w = createWanted();
    addHeat(w, 95);
    run(w, 60, true);
    expect(w.stars).toBe(2);
    expect(w.heat).toBe(95);
    expect(w.hidden).toBe(false);
  });

  it('holds for the hide delay, then drains, then clears: escape when not seen for long enough', () => {
    const w = createWanted();
    addHeat(w, 40);
    // The alert after a reported crime comes first: no hiding yet.
    run(w, WANTED.alertTime, false);
    expect(w).toMatchObject({ heat: 40, hidden: false, unseenTime: 0 });
    run(w, WANTED.hideDelay - 0.1, false);
    expect(w.heat).toBe(40);
    expect(w.hidden).toBe(false);
    const events = run(w, 0.2, false);
    expect(events).toContain('hidden');
    expect(w.hidden).toBe(true);
    // Not yet: still draining.
    run(w, 40 / WANTED.decayRate - 1, false);
    expect(w.stars).toBe(1);
    const end = run(w, 1.5 + WANTED.clearDelay, false);
    expect(end).toContain('escaped');
    expect(w).toMatchObject({ stars: 0, heat: 0, hidden: false });
  });

  it('being spotted while hidden cancels the escape and restores the star level', () => {
    const w = createWanted();
    addHeat(w, 65);
    run(w, WANTED.alertTime + WANTED.hideDelay + 2, false);
    const stars = w.stars;
    expect(w.heat).toBeLessThan(65);
    expect(tickWanted(w, DT, true)).toBe('spotted');
    expect(w.hidden).toBe(false);
    expect(w.heat).toBeGreaterThanOrEqual(WANTED.starThresholds[stars - 1]!);
    expect(w.unseenTime).toBe(0);
  });

  it('a fresh crime restarts the alert, so you cannot stay hidden straight after a snatch', () => {
    const w = createWanted();
    addHeat(w, 45);
    run(w, WANTED.alertTime + WANTED.hideDelay + 0.5, false);
    expect(w.hidden).toBe(true);
    snatchHeat(w, true, false);
    expect(w.hidden).toBe(false);
    const heat = w.heat;
    run(w, WANTED.alertTime - 0.5, false);
    expect(w.hidden).toBe(false);
    expect(w.heat).toBe(heat);
  });

  it('the snatch streak fades', () => {
    const w = createWanted();
    snatchHeat(w, false, false);
    snatchHeat(w, false, false);
    expect(w.streak).toBe(2);
    run(w, WANTED.streakFade * 2 + 1, false);
    expect(w.streak).toBe(0);
  });
});

describe('golden hour', () => {
  it('counts nothing while it lasts, and starts from nothing after (D-023)', () => {
    const w = createWanted();
    w.golden = true;
    for (let i = 0; i < 12; i++) snatchHeat(w, true, true);
    addHeat(w, WANTED.officerHitHeat);
    run(w, 30, false);
    expect(w.stars).toBe(0);
    expect(w.heat).toBe(0);
    endGolden(w);
    expect(w.golden).toBe(false);
    expect(w.stars).toBe(0);
    expect(w.heat).toBe(0);
    expect(w.streak).toBe(0);
    // Now it counts.
    snatchHeat(w, true, false);
    expect(w.heat).toBeGreaterThan(0);
  });
});

describe('the climb (D-023)', () => {
  it('each new heat counts for less as the stars go up, least at three', () => {
    const { climb } = WANTED.byStar;
    for (let s = 1; s <= 3; s++) expect(climb[s]!).toBeLessThan(climb[s - 1]!);
    expect(Math.min(...climb)).toBe(climb[3]);
  });
  it('three to four takes more of the same crime than two to three', () => {
    const phonesBetween = (from: number, to: number): number => {
      const w = createWanted();
      w.heat = WANTED.starThresholds[from - 1]!;
      w.stars = from;
      let n = 0;
      while (w.stars < to && n < 500) {
        snatchHeat(w, true, false);
        w.streak = 0; // same phone each time, no streak
        n++;
      }
      return n;
    };
    expect(phonesBetween(3, 4)).toBeGreaterThan(phonesBetween(2, 3));
    expect(phonesBetween(3, 4)).toBeGreaterThan(phonesBetween(4, 5));
  });
});

describe('cooling off', () => {
  it('runs from nothing to clear while hidden, and only while hidden', () => {
    const w = createWanted();
    addHeat(w, 60);
    expect(coolProgress(w)).toBeNull();
    run(w, WANTED.alertTime + WANTED.hideDelay + 0.1, false);
    let last = coolProgress(w)!;
    expect(last).toBeLessThan(0.1);
    while (w.stars > 0) {
      run(w, 0.5, false);
      const p = coolProgress(w);
      if (p === null) break;
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
    expect(last).toBeGreaterThan(0.85);
  });
});

describe('police', () => {
  // A 3 x 3 grid of roads, 80 m blocks.
  const nodes: [number, number][] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) nodes.push([(i - 1) * 80, (j - 1) * 80]);
  const edges: RoadEdge[] = [];
  const road = (a: number, b: number): void => {
    edges.push({ a, b, points: [nodes[a]!, nodes[b]!], name: 'r', class: 'residential', width: 7, oneway: false });
  };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) road(j * 3 + i, j * 3 + i + 1);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) road(j * 3 + i, (j + 1) * 3 + i);
  const graph: NavGraph<RoadEdge> = { nodes, edges };
  const make = (los: LosTest = () => true) => new Police(new GraphPaths(graph, POLICE.roadSampleSpacing, POLICE.roadCellSize), new Rng(11), los);
  const still = { x: 0, z: 0, vx: 0, vz: 0 };

  it('stays off the street at zero stars', () => {
    const police = make();
    for (let i = 0; i < 600; i++) police.step(DT, still, 0);
    expect(police.activeCount).toBe(0);
  });

  it('spawns units out of sight, which then close in and bust a stationary player', () => {
    // Blind until close: lets them spawn anywhere in the ring, then see the player at 30 m.
    const police = make((ax, az, bx, bz) => Math.hypot(ax - bx, az - bz) < 30);
    let busted = false;
    let minSpawnDist = Infinity;
    let seenCount = 0;
    for (let i = 0; i < 60 * 60 && !busted; i++) {
      const before = police.activeCount;
      const r = police.step(DT, still, 2);
      if (police.activeCount > before) {
        const u = police.units.filter((x) => x.active).at(-1)!;
        minSpawnDist = Math.min(minSpawnDist, Math.hypot(u.x, u.z));
      }
      if (r.seen) seenCount++;
      busted = r.busted;
    }
    expect(minSpawnDist).toBeGreaterThanOrEqual(POLICE.spawnMin - 5);
    expect(seenCount).toBeGreaterThan(0);
    expect(busted).toBe(true);
  });

  it('does not bust a player who keeps moving, and gets rammed instead', () => {
    const police = make();
    let busted = false;
    let rams = 0;
    for (let i = 0; i < 60 * 30; i++) {
      const r = police.step(DT, { x: 0, z: 0, vx: 10, vz: 0 }, 4);
      busted ||= r.busted;
      rams += r.rams.length;
    }
    expect(busted).toBe(false);
    expect(rams).toBeGreaterThan(0);
  });

  it('never has more units than the roster for the star level, and sends them home when the stars clear', () => {
    const police = make(() => false);
    for (let i = 0; i < 60 * 40; i++) police.step(DT, still, 1);
    expect(police.activeCount).toBeLessThanOrEqual(POLICE.roster[1]!.length);
    expect(police.activeCount).toBeGreaterThan(0);
    for (let i = 0; i < 60 * 60; i++) police.step(DT, still, 0);
    expect(police.activeCount).toBe(0);
  });

  it('converges on a reported crime scene even when nobody has seen the player', () => {
    const police = make(() => false);
    police.report(80, 80);
    let closest = Infinity;
    // Four stars: the ones who mean it. (At one they look at the first corner and go home.)
    for (let i = 0; i < 60 * 120; i++) {
      police.step(DT, still, 4);
      for (const u of police.units) if (u.active) closest = Math.min(closest, Math.hypot(u.x - 80, u.z - 80));
    }
    expect(police.lastKnownX).toBe(80);
    expect(closest).toBeLessThan(20);
  });

  it('units keep to the roads while they cannot see the player', () => {
    const police = make(() => false);
    for (let i = 0; i < 60 * 30; i++) {
      police.step(DT, still, 3);
      for (const u of police.units) {
        if (!u.active) continue;
        const nearRoadX = Math.min(...[-80, 0, 80].map((v) => Math.abs(u.x - v)));
        const nearRoadZ = Math.min(...[-80, 0, 80].map((v) => Math.abs(u.z - v)));
        expect(Math.min(nearRoadX, nearRoadZ)).toBeLessThan(6);
      }
    }
  });
});

describe('traffic', () => {
  it('keeps a few cars on the main roads, recycles them, and reports crashes', async () => {
    const { Traffic } = await import('../src/sim/Traffic');
    const { TRAFFIC } = await import('../src/config');
    // One long main road with a minor side street.
    const nodes: [number, number][] = [[-400, 0], [0, 0], [400, 0], [0, 200]];
    const road = (a: number, b: number, cls: string): RoadEdge => ({ a, b, points: [nodes[a]!, nodes[b]!], name: 'r', class: cls, width: 12, oneway: false });
    const graph: NavGraph<RoadEdge> = { nodes, edges: [road(0, 1, 'primary'), road(1, 2, 'primary'), road(1, 3, 'service')] };
    const traffic = new Traffic(graph, new Rng(4));
    const player = { x: 0, z: 0, vx: 0, vz: 0 };
    for (let i = 0; i < 60 * 30; i++) {
      traffic.step(DT, player);
      for (const c of traffic.cars) if (c.active) expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(TRAFFIC.despawn + 1);
    }
    expect(traffic.activeCount).toBeGreaterThan(0);
    expect(traffic.activeCount).toBeLessThanOrEqual(TRAFFIC.count);

    const car = traffic.cars.find((c) => c.active)!;
    traffic.step(DT, { x: car.x, z: car.z, vx: 8, vz: 0 });
    expect(traffic.crashes.length).toBeGreaterThanOrEqual(1);

    traffic.step(DT, { x: 9000, z: 9000, vx: 0, vz: 0 });
    expect(traffic.activeCount).toBe(0);
  });
});

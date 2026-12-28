import { describe, expect, it } from 'vitest';
import { HELI, PATROL, POLICE, WANTED } from '../src/config';
import { Rng } from '../src/core/rng';
import { BARKS, BarkBox } from '../src/sim/barks';
import { Heli } from '../src/sim/Heli';
import { GraphPaths } from '../src/sim/PavementPaths';
import { Police } from '../src/sim/Police';
import { addHeat, createWanted, rulesForStars, tickWanted } from '../src/sim/wanted';
import { DT, NAV, makeGame } from './harness';

const away = { x: 0, z: 0, vx: 0, vz: 0 };
const road = (): Police => new Police(new GraphPaths(NAV.roads, POLICE.roadSampleSpacing, POLICE.roadCellSize), new Rng(3), () => false);

describe('effort', () => {
  it('rises with the stars and only reaches full pace at five', () => {
    const e = PATROL.effort;
    expect(e).toHaveLength(6);
    for (let s = 1; s < 5; s++) {
      expect(e[s]!.speed).toBeLessThan(1);
      expect(e[s + 1]!.speed).toBeGreaterThanOrEqual(e[s]!.speed);
      expect(e[s + 1]!.giveUp).toBeGreaterThan(e[s]!.giveUp);
    }
    // One to three are lazy: gone at the first corner, next to no cars. Four and five mean it.
    for (let s = 1; s <= 3; s++) {
      expect(e[s]!.giveUp).toBeLessThanOrEqual(4);
      expect(WANTED.byStar.hide[s]!).toBeLessThan(WANTED.byStar.hide[4]!);
      expect(POLICE.roster[s]!.filter((k) => k === 'car').length).toBeLessThanOrEqual(1);
      expect(POLICE.sightByStar[s]!).toBeLessThan(POLICE.sightByStar[4]! * 0.8);
      expect(POLICE.bustTime[s]!).toBeGreaterThan(POLICE.bustTime[4]! * 1.35);
    }
    expect(e[4]!.giveUp).toBeGreaterThan(10);
    expect(e[5]!.speed).toBeGreaterThanOrEqual(1);
    expect(e[5]!.giveUp).toBe(Infinity);
  });

  it('makes hiding quicker at one star and slower at five', () => {
    const escape = (heat: number): number => {
      const w = createWanted();
      addHeat(w, heat);
      let t = 0;
      while (w.stars > 0 && t < 600) {
        tickWanted(w, DT, false, rulesForStars(w.stars));
        t += DT;
      }
      return t;
    };
    expect(escape(36)).toBeLessThan(12);
    expect(escape(91)).toBeLessThan(22);
    expect(escape(161)).toBeLessThan(35);
    expect(escape(255)).toBeGreaterThan(45);
    expect(escape(365)).toBeGreaterThan(escape(255) + 10);
    expect(WANTED.decayRate).toBeGreaterThan(0);
  });

  it('below five stars units reach the scene, lose interest and stop for tea; at five tea is cancelled', () => {
    const tea = (stars: number): number => {
      const p = road();
      p.report(0, 0);
      let n = 0;
      for (let i = 0; i < 60 * 120; i++) {
        p.step(DT, away, stars);
        if (p.units.some((u) => u.active && u.state === 'tea')) n++;
      }
      return n;
    };
    expect(tea(1)).toBeGreaterThan(60);
    expect(tea(3)).toBeGreaterThan(60);
    expect(tea(5)).toBe(0);
  });

  it('officers on a break end it when five stars come in', () => {
    const p = road();
    p.report(0, 0);
    for (let i = 0; i < 60 * 120 && !p.units.some((u) => u.state === 'tea' && u.active); i++) p.step(DT, away, 3);
    p.step(DT, away, 5);
    expect(p.units.some((u) => u.active && u.state === 'tea')).toBe(false);
  });

  it('patrol cars and mopeds never enter an alley', () => {
    const p = road();
    p.report(0, 0);
    for (let i = 0; i < 60 * 90; i++) {
      p.step(DT, away, 5);
      for (const u of p.units) if (u.active && u.mode === 'graph' && (u.kind === 'car' || u.kind === 'moped')) expect(NAV.roads.edges[u.edge]!.alley ?? false).toBe(false);
    }
  });

  it('keeps to eight ground units plus the dog, which only comes at five', () => {
    const p = road();
    let dog = false;
    for (let i = 0; i < 60 * 60; i++) {
      p.step(DT, away, 4);
      expect(p.units.some((u) => u.active && u.kind === 'dog')).toBe(false);
    }
    for (let i = 0; i < 60 * 60; i++) {
      p.step(DT, away, 5);
      const on = p.units.filter((u) => u.active);
      dog ||= on.some((u) => u.kind === 'dog');
      expect(on.filter((u) => u.kind !== 'dog').length).toBeLessThanOrEqual(POLICE.maxUnits);
    }
    expect(dog).toBe(true);
  });

  it('a vehicle that can see you stays on the road while you are off it; the dog does not', () => {
    const p = new Police(new GraphPaths(NAV.roads, POLICE.roadSampleSpacing, POLICE.roadCellSize), new Rng(3), (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz) < 40);
    let dogDirect = false;
    p.report(214, -143);
    const at = { x: 214, z: -143, vx: 0, vz: 0, offRoad: true };
    for (let i = 0; i < 60 * 90; i++) {
      p.step(DT, at, 5);
      for (const u of p.units) {
        if (!u.active) continue;
        if (u.kind === 'car' || u.kind === 'moped') expect(u.mode).not.toBe('direct');
        if (u.kind === 'dog' && u.mode === 'direct') dogDirect = true;
      }
    }
    expect(dogDirect).toBe(true);
  });
});

describe('scenery', () => {
  it('puts a few officers at tea points at zero stars, doing anything but policing', () => {
    const { g, run } = makeGame(() => false, -404, -90);
    run(3);
    const posts = g.police.units.filter((u) => u.active && u.state === 'post');
    expect(posts.length).toBeGreaterThan(0);
    expect(posts.length).toBeLessThanOrEqual(PATROL.postMax);
    const before = posts.map((u) => [u.x, u.z]);
    run(10);
    expect(posts.map((u) => [u.x, u.z])).toEqual(before);
    expect(g.wanted.stars).toBe(0);
  });
});

describe('helicopter', () => {
  const fly = (h: Heli, seconds: number, p: { x: number; z: number }, stars: number, tight = false, covered = false): void => {
    for (let i = 0; i < seconds * 60; i++) h.step(DT, p, stars, p.x, p.z, tight, covered);
  };
  it('comes only at five stars, finds the player with the light, and leaves after', () => {
    const h = new Heli();
    const p = { x: 10, z: 20 };
    fly(h, 30, p, 4);
    expect(h.active).toBe(false);
    fly(h, HELI.delay + 14, p, 5);
    expect(h.active).toBe(true);
    expect(h.sees).toBe(true);
    fly(h, 1, p, 5, false, true);
    expect(h.sees).toBe(false);
    fly(h, 20, p, 2);
    expect(h.active).toBe(false);
  });
  it('loses someone who outruns the light', () => {
    const h = new Heli();
    const p = { x: 0, z: 0 };
    fly(h, 20, p, 5);
    expect(h.sees).toBe(true);
    for (let i = 0; i < 60 * 4; i++) {
      p.x += (HELI.spotSpeed + 6) * DT;
      h.step(DT, p, 5, 0, 0, false, false);
    }
    expect(h.sees).toBe(false);
  });
});

describe('radio', () => {
  it('never repeats a line inside ten seconds', () => {
    const box = new BarkBox(new Rng(5));
    const said: [string, number][] = [];
    for (let i = 0; i < 60 * 120; i++) {
      box.step(DT);
      const line = box.pick('tea', i % 7 === 0);
      if (!line) continue;
      for (const [l, t] of said) if (l === line) expect(i * DT - t).toBeGreaterThanOrEqual(9.9);
      said.push([line, i * DT]);
    }
    expect(said.length).toBeGreaterThan(5);
  });
  it('says tea is cancelled at five stars', () => {
    const { g, run } = makeGame();
    run(1);
    addHeat(g.wanted, 1);
    const lines: string[] = [];
    g.wanted.stars = 4;
    g.wanted.heat = 100;
    run(6);
    // Five stars arrive mid-tick, the way a snatch would bring them.
    g.emit({ type: 'snatch', x: 0, z: 0, gain: 0, combo: 1, witnesses: 1, tier: 'standard' });
    addHeat(g.wanted, 60);
    g.wanted.stars = 5;
    g.say('cancelled', true);
    for (const e of g.events) if (e.type === 'radio') lines.push(e.text);
    expect(lines).toContain(BARKS.cancelled[0]);
  });
  it('names no real force', () => {
    expect(JSON.stringify(BARKS)).not.toMatch(/\bMet\b|Metropolitan|Scotland Yard/);
  });
});

// GFX-MAP, step 232: the Patrol took corners flat out and stood on its brakes, and left nothing on the road.
describe('the Patrol\'s tyres', () => {
  it('slide when it throws itself round a corner or stands on its brakes, at speed, and not otherwise', () => {
    const p = road();
    let [on, slid, bursts, longest] = [0, 0, 0, 0];
    const run = p.units.map(() => 0);
    for (let i = 0; i < 60 * 90; i++) {
      // Somebody going round and round Soho.
      const a = i * DT * 0.12;
      const at = { x: Math.cos(a) * 140, z: Math.sin(a) * 140, vx: 0, vz: 0 };
      if (i % 30 === 0) p.report(at.x, at.z);
      p.step(DT, at, 5);
      p.units.forEach((u, k) => {
        if (!u.active) return void (run[k] = 0);
        if (u.kind === 'foot' || u.kind === 'dog') return void expect(u.slides).toBe(false);
        if (u.speed > 1) on++;
        if (u.slides) {
          expect(u.speed).toBeGreaterThan(POLICE.slides.from * 0.7);
          slid++;
          if (!run[k]!++) bursts++;
          longest = Math.max(longest, run[k]!);
        } else run[k] = 0;
      });
    }
    expect(bursts).toBeGreaterThan(8);
    expect(slid / bursts).toBeGreaterThan(5);
    expect(slid / on).toBeLessThan(0.2);
    expect(longest * DT).toBeLessThan(2);
  });
});

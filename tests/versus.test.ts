import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Arena, DT, PEOPLE } from '../scripts/lib/arena';
import { VERSUS } from '../src/config';
import { AREAS } from '../src/map/areas';
import { ReachGrid } from '../src/map/reach';
import { STAGE } from '../src/map/stage';
import type { CollisionData } from '../src/map/types';
import { ITEM_KINDS, type ItemKind } from '../src/sim/items';
import { MATCH_KINDS } from '../src/sim/matchItems';
import { inOrder } from '../src/sim/versus';
import type { Entrant } from '../src/sim/versus';
import { NEUTRAL_INPUT, createMotion, forwardSpeed, stepMotion } from '../src/sim/bikeModel';
import { vehicleTuning } from '../src/sim/shop';
import { NAV } from './harness';

const KEYS = { snatch: false, use: false, vape: false, throw: false };
let arena: Arena;
beforeAll(async () => void (arena = await Arena.open()), 60000);

/** A match in which nobody does anything unless told to. */
function idle(rivals = 1): Entrant[] {
  arena.begin(rivals, PEOPLE.beginner!, 'bicycle', 0);
  const { match, host } = arena;
  for (const e of match.entrants) {
    if (e.brain) e.brain.step = () => undefined;
    e.rules.wanted.golden = false;
  }
  host.traffic.limit = 0;
  return match.entrants;
}
const phone = (value = 100) => ({ tier: 'standard' as const, value });
const fill = (e: Entrant, n: number, value = 100): void => {
  e.rules.score.bag.length = 0;
  for (let i = 0; i < n; i++) e.rules.score.bag.push(phone(value));
  e.rules.score.phonesHeld = n;
};
/** `b` stands on the start, facing `turn` from it; `a` comes at them along the start's own line at `speed`. */
function meet(a: Entrant, b: Entrant, speed: number, turn: number): void {
  const s = arena.start;
  const [fx, fz] = [Math.sin(s.heading), -Math.cos(s.heading)];
  b.bike.placeAt({ ...s, heading: s.heading + turn });
  a.bike.placeAt({ ...s, x: s.x - fx * 1.8, z: s.z - fz * 1.8 });
  a.bike.motion.vx = fx * speed;
  a.bike.motion.vz = fz * speed;
}
const run = (ticks = 20): void => { for (let i = 0; i < ticks; i++) arena.match.step(DT, KEYS); };
const off = (e: Entrant): boolean => e.bike.motion.stun > 0;
const wheelUp = (e: Entrant): void => void Object.assign(e.bike.motion.stunt, { mode: 'wheelie', pitch: 0.6, rate: 0 });
const turning = (e: Entrant): void => void Object.assign(e.bike.motion.stunt, { mode: 'air', air: 0.8, vy: 2, axis: 'spin', turning: true, turned: 2 });

describe('VERSUS (D-041)', () => {
  it('puts a wedged rider back on the road, clear of the others, with the boost they had (Leo, 30 December: no key for it)', () => {
    const [you, rival] = idle() as [Entrant, Entrant];
    const { roads } = you.rules;
    const s = arena.start;
    you.bike.placeAt({ ...s, x: s.x + 6, z: s.z + 6 });
    rival.bike.placeAt(s);
    you.bike.motion.charge = 0.37;
    expect(arena.match.rescue(you)).toBe(true);
    const { x, z } = you.bike.curr;
    const near = roads.nearestSample(x, z)!;
    expect(Math.hypot(near.x - x, near.z - z)).toBeLessThan(0.1);
    expect(Math.hypot(rival.bike.curr.x - x, rival.bike.curr.z - z)).toBeGreaterThanOrEqual(3);
    expect(you.bike.motion.charge).toBeCloseTo(0.37);
  });

  it('the ride lent for it holds the road on full lock, boosting or not, and only in a match (Leo, 26 December)', () => {
    const [you] = idle() as [Entrant];
    const t = you.bike.tuning;
    for (const boost of [false, true]) {
      const m = createMotion(0, 99);
      m.vz = -(boost ? t.boostMaxSpeed : t.maxSpeed);
      for (let i = 0; i < 90; i++) {
        stepMotion(m, { ...NEUTRAL_INPUT, throttle: 1, steer: 1, boost }, DT, true, t);
        expect(m.sliding).toBe(false);
      }
      expect(forwardSpeed(m)).toBeGreaterThan(t.maxSpeed * 0.95);
    }
    arena.match.end();
    expect(arena.bike.tuning).toEqual(vehicleTuning(arena.host.profile));
  });

  it('goes by phones, then by who is still riding, then by what they are worth', () => {
    const p = (name: string, phones: number, out: string | null, worth: number) => ({ name, phones, out, worth });
    expect(inOrder([p('a', 3, null, 1), p('b', 5, 'patrol', 1), p('c', 3, null, 9), p('d', 3, 'patrol', 99)]).map((q) => q.name)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('puts everybody in the same streets, each from a corner of their own, another one next time (D-047)', () => {
    const list = idle(3);
    expect(list).toHaveLength(4);
    for (const a of list) {
      expect(a.rules.peds).toBe(arena.host.peds);
      expect(a.rules.traffic).toBe(arena.host.traffic);
      expect(a.rules.score).not.toBe(list.find((b) => b !== a)!.rules.score);
      for (const b of list) if (a !== b) expect(Math.hypot(a.bike.curr.x - b.bike.curr.x, a.bike.curr.z - b.bike.curr.z)).toBeGreaterThan(70);
    }
    const first = { ...arena.bike.curr };
    idle(1);
    const [you, them] = arena.match.entrants as [Entrant, Entrant];
    expect(Math.hypot(you.bike.curr.x - first.x, you.bike.curr.z - first.z)).toBeGreaterThan(70);
    // Two of them start across from each other.
    expect(Math.hypot(you.bike.curr.x - them.bike.curr.x, you.bike.curr.z - them.bike.curr.z)).toBeGreaterThan(115);
  });

  it('has as many phones out in one street as in the next, and goes on having them (D-047)', () => {
    for (const area of AREAS) {
      arena.begin(1, PEOPLE.beginner!, 'bicycle', 0, area);
      for (const e of arena.match.entrants) e.brain!.step = () => undefined;
      const { peds, roads } = arena.host;
      const out = (): { x: number; z: number }[] => peds.peds.filter((p) => p.active && p.hasPhone && arena.match.streets!.depth(p.x, p.z) > 0);
      run(2);
      expect(out().length, area.name).toBe(VERSUS.area.phones);
      const at = roads.samples().filter((s) => arena.match.streets!.depth(s.x, s.z) > 3);
      const bare = at.filter((s) => !out().some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 25));
      expect(bare.length / at.length, area.name).toBeLessThan(0.05);
      // Ten of them gone, there are others before long.
      peds.peds.filter((p) => p.active && p.hasPhone && arena.match.streets!.depth(p.x, p.z) > 0).slice(0, 10).forEach((p) => peds.takePhone(peds.peds.indexOf(p), p.x, p.z));
      expect(out().length, area.name).toBe(VERSUS.area.phones - 10);
      run(60 * 7);
      expect(out().length, area.name).toBe(VERSUS.area.phones);
    }
  });

  it('is shut in by barriers that hold at any speed and give a little, whichever way they face (D-048)', () => {
    const grid = new ReachGrid(NAV, JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData, 0.25);
    for (const area of AREAS) {
      arena.begin(1, PEOPLE.beginner!, 'bicycle', 0, area);
      const { bike } = arena.match.entrants[0]!;
      const streets = arena.match.streets!;
      let tried = 0;
      let bumped = 0;
      for (const p of area.panels) {
        const [nx, nz] = [Math.sin(p.h), -Math.cos(p.h)];
        const [x, z] = [p.x + nx * 7, p.z + nz * 7];
        // (Not from inside a house.)
        if (streets.depth(x, z) < 4 || !grid.has(x, z)) continue;
        bike.placeAt({ x, z, heading: p.h + Math.PI });
        bike.motion.vx = -nx * 14;
        bike.motion.vz = -nz * 14;
        tried++;
        let hit = 0;
        for (let i = 0; i < 60; i++) {
          bike.step({ ...NEUTRAL_INPUT, throttle: 1, boost: true }, DT);
          arena.physics.step();
          hit = Math.max(hit, bike.edgeHit);
          expect(streets.depth(bike.curr.x, bike.curr.z), `${area.name}: ${p.x}, ${p.z}`).toBeGreaterThan(0);
        }
        if (hit > 0) bumped++;
      }
      expect(tried, area.name).toBeGreaterThan(30);
      expect(bumped / tried, area.name).toBeGreaterThan(0.6);
    }
  });

  describe('riders meeting (D-043)', () => {
    it.each([['the side', Math.PI / 2], ['the other side', -Math.PI / 2], ['behind', 0]])('from %s: whoever is ridden into is off, and nobody takes anything', (_, turn) => {
      const [you, them] = idle() as [Entrant, Entrant];
      fill(you, 4);
      fill(them, 9);
      meet(you, them, 9, turn);
      run();
      expect([off(you), off(them)]).toEqual([false, true]);
      expect(you.rules.score.phonesHeld).toBeGreaterThanOrEqual(4);
      expect(you.rules.score.phonesHeld + them.rules.score.phonesHeld + arena.host.loose.length).toBe(13);
      expect(them.rules.score.phonesHeld).toBe(9 - VERSUS.ram.drops.least);
    });

    it('head-on: both are off', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      fill(you, 4);
      fill(them, 4);
      meet(you, them, 9, Math.PI);
      run();
      expect([off(you), off(them)]).toEqual([true, true]);
      expect([you.rules.score.phonesHeld, them.rules.score.phonesHeld]).toEqual([3, 3]);
    });

    it.each([['on one wheel', wheelUp, 1], ['turning over', turning, 3]] as const)('%s, even head-on: they are off, and it takes some', (_, stunt, takes) => {
      expect(VERSUS.ram.takes[takes === 1 ? 'wheelie' : 'turn']).toBe(takes);
      const [you, them] = idle() as [Entrant, Entrant];
      fill(you, 4);
      fill(them, 9);
      meet(you, them, 9, Math.PI);
      stunt(you);
      const said: string[] = [];
      const say = you.rules.emit.bind(you.rules);
      you.rules.emit = (e) => { if (e.type === 'ram_landed') said.push(`${e.how} ${e.taken}`); say(e); };
      run(8);
      delete (you.rules as { emit?: unknown }).emit;
      expect(off(them)).toBe(true);
      expect(said).toEqual([`${takes === 1 ? 'wheelie' : 'turn'} ${takes}`]);
      expect(you.rules.score.phonesHeld).toBeGreaterThanOrEqual(4 + takes);
      expect(them.rules.score.phonesHeld).toBe(9 - takes - 1);
    });

    it('takes no more than there is', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      fill(you, 0);
      fill(them, 2);
      meet(you, them, 9, 0);
      turning(you);
      run(8);
      expect([you.rules.score.phonesHeld, them.rules.score.phonesHeld, arena.host.loose.length]).toEqual([2, 0, 0]);
    });

    it('a nudge does nothing, and a hop goes over the top', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      meet(you, them, 2.5, 0);
      run();
      expect([off(you), off(them)]).toEqual([false, false]);
      meet(you, them, 9, Math.PI / 2);
      Object.assign(them.bike.motion.stunt, { mode: 'air', air: 0.9, vy: 3 });
      run(12);
      expect([off(you), off(them)]).toEqual([false, false]);
    });
  });

  describe('stunt hits that can be told (D-045)', () => {
    const heard = (e: Entrant): string[] => {
      const out: string[] = [];
      e.rules.emit = (ev) => {
        if (ev.type === 'ram_missed') out.push(`${ev.why} ${ev.who}`);
        if (ev.type === 'ram_landed') out.push(`${ev.how} ${ev.taken}${ev.what ? ` ${ev.what}` : ''}`);
        if (ev.type === 'bird_home') out.push(`home ${ev.phones}`);
      };
      return out;
    };
    const deaf = (...list: Entrant[]): void => list.forEach((e) => delete (e.rules as { emit?: unknown }).emit);
    /** `b` so far ahead of `a` and so far to its right, both facing the way of the start, `a` at `speed`. */
    const place = (a: Entrant, b: Entrant, ahead: number, right: number, speed: number): void => {
      const s = arena.start;
      const [fx, fz] = [Math.sin(s.heading), -Math.cos(s.heading)];
      a.bike.placeAt({ ...s });
      b.bike.placeAt({ ...s, x: s.x + fx * ahead - fz * right, z: s.z + fz * ahead + fx * right });
      a.bike.motion.vx = fx * speed;
      a.bike.motion.vz = fz * speed;
    };

    it('a turn only just begun, and going by at two metres, counts', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      fill(them, 9);
      place(you, them, 3, 1.9, 7);
      Object.assign(you.bike.motion.stunt, { mode: 'air', air: 0.3, vy: 5, axis: 'spin', turning: true, turned: 0.05 });
      const said = heard(you);
      run(40);
      deaf(you);
      expect(off(them)).toBe(true);
      expect(said[0]).toBe('turn 3');
    });

    it('a wheel up into the back of somebody riding away counts', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      fill(them, 9);
      meet(you, them, 7, 0);
      them.bike.motion.vx = you.bike.motion.vx * 0.7;
      them.bike.motion.vz = you.bike.motion.vz * 0.7;
      wheelUp(you);
      const said = heard(you);
      run(6);
      deaf(you);
      expect(said).toEqual(['wheelie 1']);
    });

    it('says so when it goes wide, and when they had only just got up', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      place(you, them, 4, 4, 6);
      Object.assign(you.bike.motion.stunt, { mode: 'air', air: 0.3, vy: 3, axis: 'spin', turning: true, turned: 0.05 });
      let said = heard(you);
      run(110);
      deaf(you);
      expect(said).toEqual([`wide ${them.name}`]);

      idle();
      them.rules.rammed('X');
      them.bike.motion.stun = 0;
      place(you, them, 2, 0, 7);
      turning(you);
      said = heard(you);
      run(6);
      deaf(you);
      expect(said).toEqual([`up ${them.name}`]);
      expect(off(them)).toBe(false);
    });

    const use = (e: Entrant, kind: ItemKind): void => {
      e.rules.items.held.splice(0, 2, kind);
      // (In the arena somebody stands in for the player.)
      e.brain!.use = true;
      arena.match.step(DT, KEYS);
      e.brain!.use = false;
    };

    it('a ball has whoever is ahead off, unless they hop; and is kept when nobody is', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      place(you, them, 14, 1, 0);
      const said = heard(you);
      use(you, 'ball');
      run(60);
      expect(said).toEqual(['side 0 ball']);
      expect(off(them)).toBe(true);

      idle();
      place(you, them, 14, 0, 0);
      use(you, 'ball');
      Object.assign(them.bike.motion.stunt, { mode: 'air', air: 1, vy: 7 });
      run(45);
      expect(off(them)).toBe(false);
      place(you, them, -8, 0, 0);
      use(you, 'ball');
      expect(you.rules.items.held).toEqual(['ball']);
      deaf(you);
    });

    it('a horn has everybody near off, and nobody further away', () => {
      const [you, near, far] = idle(2) as [Entrant, Entrant, Entrant];
      place(you, near, -6, 0, 0);
      place(you, far, 20, 0, 0);
      use(you, 'horn');
      expect([off(you), off(near), off(far)]).toEqual([false, true, false]);
    });

    it('in the vest nobody can have you off, and whoever tries is', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      meet(them, you, 9, Math.PI / 2);
      use(you, 'vest');
      run();
      expect([off(you), off(them)]).toEqual([false, true]);
      for (let i = 0; i < VERSUS.items.vest.lasts * 60; i++) arena.match.step(DT, KEYS);
      expect(you.rules.items.vest).toBe(0);
    });

    it('a pigeon goes to the fullest bag and comes back with some of it; one still out at the end counts', () => {
      const [you, some, most] = idle(2) as [Entrant, Entrant, Entrant];
      fill(you, 1);
      fill(some, 3);
      fill(most, 8);
      place(you, most, 18, 0, 0);
      const said = heard(you);
      use(you, 'bird');
      run(150);
      deaf(you);
      expect(said).toEqual(['home 2']);
      expect([you, some, most].map((e) => e.rules.score.phonesHeld)).toEqual([3, 3, 6]);
      place(you, most, 18, 0, 0);
      use(you, 'bird');
      while (!you.rules.items.bird!.back) run(1);
      arena.match.stop();
      // (The player's is cashed by then: the order has the count.)
      expect(arena.match.result!.order.map((p) => p.phones)).toEqual([5, 4, 3]);
    });

    it('the arms reach into bags', () => {
      const [you, them] = idle() as [Entrant, Entrant];
      for (const p of arena.host.peds.peds) p.active = false;
      fill(them, 4);
      place(you, them, 5, 0, 0);
      use(you, 'hands');
      expect([you, them].map((e) => e.rules.score.phonesHeld)).toEqual([1, 3]);
    });

    it('only things for the other riders lie about, and the street has its own back afterwards', () => {
      const list = idle(3);
      const { spots } = arena.host.items;
      expect(spots.length).toBeGreaterThan(8);
      for (const s of spots) expect(MATCH_KINDS).toContain(s.kind);
      for (const e of list) expect(e.rules.items.spots).toBe(spots);
      arena.match.end();
      expect(arena.host.items.spots.length).toBeGreaterThan(spots.length);
      for (const s of arena.host.items.spots) expect(ITEM_KINDS).toContain(s.kind);
    });
  });

  it('everybody is as wanted as everybody else, by the clock and not by what they take (D-043)', () => {
    const list = idle(3);
    const { mission } = arena.host;
    fill(list[1]!, 60);
    for (const [k, at] of VERSUS.wanted.entries()) {
      mission.timeLeft = VERSUS.time - at + 0.5;
      arena.match.step(DT, KEYS);
      expect(list.map((e) => e.rules.wanted.stars)).toEqual([k, k, k, k]);
      for (let i = 0; i < 5; i++) list[2]!.rules.emit({ type: 'snatch', x: 0, z: 0, tier: 'standard' } as never);
      mission.timeLeft = VERSUS.time - at - 0.1;
      arena.match.step(DT, KEYS);
      expect(list.map((e) => e.rules.wanted.stars)).toEqual([k + 1, k + 1, k + 1, k + 1]);
    }
    // Nobody is bothered by the Patrol for the first part of it.
    expect(VERSUS.wanted[0]).toBeGreaterThan(VERSUS.time / 3);
  });

  it('pays what is in the bag, and more for winning; nothing to whoever was caught, though it counts', () => {
    const [you, them] = idle() as [Entrant, Entrant];
    const { host, match } = arena;
    host.profile.cash = 0;
    fill(you, 3);
    fill(them, 2);
    match.stop();
    expect(match.result).toMatchObject({ won: true, cash: 300, bonus: VERSUS.pay.win });
    expect(host.profile.cash).toBe(300 + VERSUS.pay.win);

    const [again, other] = idle() as [Entrant, Entrant];
    host.profile.cash = 50;
    fill(again, 5);
    fill(other, 2);
    again.rules.out = 'patrol';
    match.stop();
    expect(match.result!.order.map((p) => p.phones)).toEqual([5, 2]);
    expect(match.result).toMatchObject({ won: true, cash: 0, bonus: 0 });
    expect(host.profile.cash).toBe(50);
  });

  it('is over when nobody is left, and when the time is up', () => {
    const list = idle(2);
    for (const e of list) e.rules.out = 'patrol';
    arena.match.step(DT, KEYS);
    expect(arena.match.result).not.toBeNull();
    idle(1);
    arena.host.mission.timeLeft = DT / 2;
    arena.match.step(DT, KEYS);
    expect(arena.match.result).not.toBeNull();
  });

  it('goes on without the player, on the same clock', () => {
    const [you] = idle(1) as [Entrant];
    you.rules.out = 'patrol';
    const before = arena.host.mission.timeLeft;
    for (let i = 0; i < 60; i++) arena.match.step(DT, KEYS);
    expect(arena.match.result).toBeNull();
    expect(before - arena.host.mission.timeLeft).toBeCloseTo(1, 1);
  });

  it('rivals take phones, ride into each other, stay in and do not stand still', () => {
    arena.begin(3, PEOPLE.experienced!, 'bicycle', 5);
    const { entrants } = arena.match;
    // (Awake again: `idle` puts them to sleep.)
    for (const e of entrants) delete (e.brain as { step?: unknown }).step;
    const gone = entrants.map(() => 0);
    const taken = entrants.map(() => 0);
    let rams = 0;
    entrants.forEach((e, i) => {
      const say = e.rules.emit.bind(e.rules);
      e.rules.emit = (ev) => { if (ev.type === 'snatch') taken[i]!++; if (ev.type === 'rammed') rams++; say(ev); };
    });
    // (In 45 s there were none to five, by the luck of who starts where: 36 whole matches had 23 each.)
    for (let t = 0; t < 90; t += DT) {
      arena.tick();
      arena.host.drainEvents([]);
      entrants.forEach((e, i) => {
        gone[i]! += Math.abs(e.bike.speed) * DT;
        const { x, z } = e.bike.curr;
        if (arena.match.streets!.depth(x, z) < 0) throw new Error(`${e.name} is out of it: ${x}, ${z}`);
      });
    }
    entrants.forEach((e) => delete (e.rules as { emit?: unknown }).emit);
    for (const n of taken) expect(n).toBeGreaterThan(1);
    expect(taken.reduce((a, b) => a + b, 0)).toBeGreaterThan(14);
    expect(rams).toBeGreaterThan(2);
    for (const d of gone) expect(d).toBeGreaterThan(60);
  }, 60000);

  it('against somebody as quick as Leo, rivals keep up (D-042)', () => {
    arena.begin(3, PEOPLE.leo!, 'motorbike', 1);
    const [you, ...rivals] = arena.match.entrants as [Entrant, ...Entrant[]];
    for (const e of arena.match.entrants) delete (e.brain as { step?: unknown }).step;
    // Everybody on the same ride, whatever the player has at home (D-045).
    expect(you.rules.profile.vehicle).toBe('motorbike');
    for (const e of arena.match.entrants) {
      expect(e.rules.vehicleId).toBe(VERSUS.ride);
      expect(e.bike.tuning).toEqual(you.bike.tuning);
    }
    const taken = rivals.map(() => 0);
    rivals.forEach((e, i) => {
      const say = e.rules.emit.bind(e.rules);
      e.rules.emit = (ev) => { if (ev.type === 'snatch') taken[i]!++; say(ev); };
    });
    for (let t = 0; t < 60; t += DT) {
      arena.tick();
      arena.host.drainEvents([]);
    }
    rivals.forEach((e) => delete (e.rules as { emit?: unknown }).emit);
    // (One to three each in the first minute, before.)
    expect(taken.reduce((a, b) => a + b, 0)).toBeGreaterThan(15);
    for (const n of taken) expect(n).toBeGreaterThan(3);
  }, 60000);

  it('goes on when somebody a rival was after is out', () => {
    const list = idle(2);
    for (const e of list) delete (e.brain as { step?: unknown }).step;
    const [, a, b] = list as [Entrant, Entrant, Entrant];
    Object.assign(a.brain!, { goal: { what: 'ram', rider: 1, age: 0 } });
    b.rules.out = 'patrol';
    expect(() => run(60)).not.toThrow();
  });

  it('leaves nothing behind for Free Roam', () => {
    const { host } = arena;
    arena.match.end();
    const roads = [host.roads, host.police.roads];
    const colliders = arena.physics.world.colliders.len();
    idle(3);
    expect(arena.physics.world.colliders.len()).toBe(colliders + arena.match.area!.panels.length);
    arena.match.end();
    expect(arena.physics.world.colliders.len()).toBe(colliders);
    expect([host.roads, host.police.roads]).toEqual(roads);
    expect([host.area, host.peds.area, host.traffic.area, host.police.area, arena.bike.fence, host.shared]).toEqual([null, null, null, null, null, 0]);
    arena.host.beginMission('free');
    expect(arena.host.riders).toEqual([arena.host]);
    expect(arena.host.match).toBe(false);
    expect(arena.host.keeps).toBe(true);
    expect(arena.host.police.share.of).toBe(1);
    expect(arena.host.vehicleId).toBe(arena.host.profile.vehicle);
  });
});

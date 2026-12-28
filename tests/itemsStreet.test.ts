import { describe, expect, it } from 'vitest';
import { CARRY, ITEMS, PEDS } from '../src/config';
import type { GameEvent } from '../src/sim/events';
import type { ItemKind } from '../src/sim/items';
import type { PoliceUnit, UnitKind } from '../src/sim/Police';
import { DT, makeGame } from './harness';

type Rig = ReturnType<typeof makeGame>;
/** A ride with people about, holding `kinds`. */
function rig(...kinds: ItemKind[]): Rig {
  const r = makeGame(() => true);
  r.run(0.5);
  r.g.items.held.push(...kinds);
  return r;
}
function press({ g }: Rig): GameEvent[] {
  g.step(DT, false, false, false, true);
  return [...g.events];
}
/** `n` people with phones out, `d` m away, all round. */
function crowd({ g, bike }: Rig, n: number, d: number, from = 0): void {
  for (let i = 0; i < n; i++) {
    const p = g.peds.peds[from + i]!;
    const a = (i / n) * Math.PI * 2;
    Object.assign(p, { active: true, hasPhone: true, state: 'using_phone', tier: 'standard', robbed: -1, watch: -1, baseSpeed: 0, speed: 0, x: bike.curr.x + Math.sin(a) * d, z: bike.curr.z - Math.cos(a) * d });
  }
}
/** Nobody but the first `n`. */
function only({ g }: Rig, n: number): void {
  g.peds.peds.forEach((p, i) => { if (i >= n) p.active = false; });
}
function officer({ g, bike }: Rig, kind: UnitKind, dx: number, dz: number): PoliceUnit {
  g.wanted.heat = 40;
  g.wanted.stars = 1;
  g.wanted.golden = false;
  const u = g.police.units.find((q) => !q.active)!;
  Object.assign(u, { active: true, kind, state: 'chase', mode: 'direct', sees: true, stun: 0, slot: 0, timer: 0, x: bike.curr.x + dx, z: bike.curr.z + dz, heading: 0, speed: 0 });
  g.police.track(bike.curr.x, bike.curr.z);
  return u;
}

describe('X', () => {
  it('uses the older thing, and leaves the Anadroid in the bag', () => {
    const r = rig('banana', 'feed');
    r.g.score.bag.push({ tier: 'battered', value: 5 });
    r.g.score.phonesHeld = 1;
    expect(press(r).find((e) => e.type === 'item_used')).toMatchObject({ kind: 'banana' });
    expect(r.g.items.held).toEqual(['feed']);
    expect(r.g.score.phonesHeld).toBe(1);
    press(r);
    expect(r.g.items.held).toEqual([]);
    press(r);
    expect(r.g.score.phonesHeld).toBe(0);
  });
  it('does nothing while the rider is on the floor', () => {
    const r = rig('banana');
    r.bike.motion.stun = 1;
    press(r);
    expect(r.g.items.held).toEqual(['banana']);
  });
  it('is not wasted on nobody: the other thing goes, or nothing does', () => {
    const r = rig('hands', 'banana');
    only(r, 0);
    expect(press(r).find((e) => e.type === 'item_used')).toMatchObject({ kind: 'banana' });
    only(r, 0);
    expect(press(r).some((e) => e.type === 'item_idle')).toBe(true);
    expect(r.g.items.held).toEqual(['hands']);
  });
});

describe('a banana skin', () => {
  it.each(['foot', 'moped', 'car', 'dog'] as const)('%s: whoever is behind goes over it, once', (kind) => {
    const r = rig('banana');
    press(r);
    const u = officer(r, kind, 0, 9);
    let slips = 0;
    // The rider goes on ahead (north), no faster than makes it a chase.
    for (let i = 0; i < 8 / DT; i++) {
      r.bike.motion.vz = -4;
      r.bike.curr.z -= 4 * DT;
      r.g.wanted.stars = 1;
      r.g.step(DT, false);
      for (const e of r.g.events) if (e.type === 'slipped') {
        slips++;
        expect(u.stun).toBeGreaterThan(2);
      }
    }
    expect(slips).toBe(1);
  });
  it('does not lie there for ever', () => {
    const r = rig('banana');
    press(r);
    r.run(ITEMS.banana.lies + 0.1);
    expect(r.g.items.skins).toHaveLength(0);
  });
});

describe('Many Hands', () => {
  it('takes every phone in reach and no other, as one crime and one link of the combo', () => {
    const r = rig('hands');
    crowd(r, 6, 5);
    crowd(r, 3, 11, 6);
    only(r, 9);
    r.g.wanted.golden = false;
    const events = press(r);
    const took = events.filter((e) => e.type === 'snatch');
    expect(took).toHaveLength(6);
    expect(took.filter((e) => e.type === 'snatch' && !e.also)).toHaveLength(1);
    expect(r.g.score.phonesHeld).toBe(6);
    expect(r.g.score.phonesSnatched).toBe(6);
    expect(r.g.score.combo).toBe(1);
    expect(r.g.score.bag.every((p) => p.value === CARRY.tiers.standard.value)).toBe(true);
    expect(r.g.peds.peds.slice(0, 6).every((p) => !p.hasPhone)).toBe(true);
    expect(r.g.peds.peds.slice(6, 9).every((p) => p.hasPhone)).toBe(true);
    expect(events.find((e) => e.type === 'item_used')).toMatchObject({ at: expect.any(Array) });
    // Nowhere near what six in a row cost.
    expect(r.g.wanted.heat).toBeLessThan(20);
    expect(r.g.wanted.heat).toBeGreaterThan(6);
  });
  it('counts once in the golden hour', () => {
    const r = rig('hands');
    crowd(r, 5, 5);
    only(r, 5);
    r.g.wanted.golden = true;
    press(r);
    expect(r.g.goldenSnatches).toBe(1);
  });
});

describe('Queue Here', () => {
  it('people come and stand in it, phones out, and go home after', () => {
    const r = rig('queue');
    crowd(r, 14, 10);
    only(r, 14);
    press(r);
    const queueing = (): typeof r.g.peds.peds => r.g.peds.peds.filter((p) => p.active && p.queue && p.watch >= 0);
    expect(queueing()).toHaveLength(ITEMS.queue.most);
    r.bike.to(r.bike.curr.x, r.bike.curr.z - 30);
    r.run(9);
    const places = r.g.items.line!.places;
    for (const p of queueing()) expect(Math.min(...places.map((q) => Math.hypot(q.x - p.x, q.z - p.z)))).toBeLessThan(0.4);
    expect(queueing().filter((p) => p.state === 'using_phone').length).toBeGreaterThan(5);
    const them = queueing();
    r.run(ITEMS.queue.lasts);
    expect(r.g.items.line).toBeNull();
    for (const p of them) if (p.active) expect(p.watch).toBe(-1);
    r.run(15);
    for (const p of them) if (p.active) expect([p.offPath, p.queue]).toEqual([false, false]);
  });
  it('an officer joins it, and catches nobody meanwhile', () => {
    const r = rig('queue');
    crowd(r, 14, 10);
    only(r, 14);
    const u = officer(r, 'foot', 0, 8);
    press(r);
    // The rider sits there.
    for (let t = 0; t < 8; t += DT) {
      r.g.wanted.stars = 1;
      r.g.step(DT, false);
      expect(r.g.events.some((e) => e.type === 'busted')).toBe(false);
    }
    expect(u.state).toBe('queue');
    expect(u.sees).toBe(false);
    const q = r.g.items.line!.places[u.place]!;
    expect(Math.hypot(q.x - u.x, q.z - u.z)).toBeLessThan(0.3);
    // Nobody shares a place.
    for (const p of r.g.items.line!.places) expect(p.ped >= 0 && p.unit >= 0).toBe(false);
    for (let t = 0; t < 8; t += DT) {
      r.g.wanted.stars = 1;
      r.g.step(DT, false);
    }
    expect(u.state).not.toBe('queue');
  });
  it('a car does not', () => {
    const r = rig('queue');
    const u = officer(r, 'car', 0, 15);
    press(r);
    r.run(1);
    expect(u.state).not.toBe('queue');
  });
  it('a second sign takes over from the first, officers and all', () => {
    const r = rig('queue', 'queue');
    crowd(r, 14, 6);
    const u = officer(r, 'foot', 0, 8);
    press(r);
    r.run(0.3);
    expect(u.state).toBe('queue');
    press(r);
    r.g.wanted.stars = 1;
    r.run(0.5);
    for (const [i, p] of r.g.items.line!.places.entries()) {
      if (p.ped >= 0) expect(r.g.peds.peds[p.ped]!.queue).toBe(true);
      if (p.unit >= 0) expect(r.g.police.units[p.unit]!.place).toBe(i);
    }
  });
});

describe('Please Stand', () => {
  it('nobody moves, on foot or on wheels, for five seconds; then they do', () => {
    const r = rig('stand');
    r.run(3);
    const u = officer(r, 'foot', 0, 12);
    press(r);
    const at = (): number[][] => [
      ...r.g.peds.peds.filter((p) => p.active && p.state !== 'knocked').map((p) => [p.x, p.z]),
      [u.x, u.z],
    ];
    const people = r.g.peds.peds.filter((p) => p.active);
    const was = people.map((p) => [p.x, p.z]);
    const cars = r.g.traffic.cars.filter((c) => c.active);
    r.run(2);
    const parked = cars.map((c) => [c.x, c.z]);
    r.run(2);
    people.forEach((p, i) => expect(Math.hypot(p.x - was[i]![0]!, p.z - was[i]![1]!)).toBeLessThan(0.01));
    cars.forEach((c, i) => expect(Math.hypot(c.x - parked[i]![0]!, c.z - parked[i]![1]!)).toBeLessThan(0.6));
    expect(at().at(-1)).toEqual([r.bike.curr.x, r.bike.curr.z + 12]);
    expect(u.sees).toBe(false);
    r.run(3);
    expect(people.filter((p, i) => Math.hypot(p.x - was[i]![0]!, p.z - was[i]![1]!) > 0.3).length).toBeGreaterThan(people.length / 4);
  });
  it('those who are ridden into still go down', () => {
    const r = rig('stand');
    only(r, 1);
    crowd(r, 1, 0.3);
    press(r);
    r.bike.motion.vz = -(PEDS.knockMinSpeed + 4);
    r.g.step(DT, false);
    expect(r.g.peds.peds[0]!.state).toBe('knocked');
  });
  it('nobody sees a phone go', () => {
    const r = rig('stand');
    crowd(r, 6, 1);
    press(r);
    r.g.step(DT, true);
    expect(r.g.events.find((e) => e.type === 'snatch')).toMatchObject({ witnesses: 0 });
  });
});

describe('pigeon feed', () => {
  it('an officer behind the birds sees nothing, and one beside them does', () => {
    const r = rig('feed');
    press(r);
    // In among them, the rider is out of sight from anywhere; so ride on a little.
    r.bike.to(r.bike.curr.x, r.bike.curr.z - 8);
    const behind = officer(r, 'foot', 0, 20);
    const beside = officer(r, 'foot', 12, 0);
    r.run(0.3);
    expect(behind.sees).toBe(false);
    expect(beside.sees).toBe(true);
    r.run(ITEMS.feed.lasts);
    expect(r.g.items.flock).toBeNull();
  });
  it('it is slow going through them', () => {
    const far = (kind: ItemKind | null): number => {
      const r = kind ? rig(kind) : rig();
      if (kind) press(r);
      const u = officer(r, 'moped', 0, 6);
      r.bike.to(r.bike.curr.x, r.bike.curr.z - 60);
      const z = u.z;
      for (let t = 0; t < 1.5; t += DT) {
        r.g.police.track(r.bike.curr.x, r.bike.curr.z);
        r.g.step(DT, false);
      }
      return Math.abs(u.z - z);
    };
    expect(far('feed')).toBeLessThan(far(null) * 0.75);
  });
});

describe('when it all stops', () => {
  it.each(['bust', 'programme'] as const)('%s: everybody is let go at once', (how) => {
    const r = rig('stand', 'queue', 'feed', 'banana');
    r.g.items.held.push('hands');
    crowd(r, 14, 6);
    for (let i = 0; i < 4; i++) press(r);
    expect([r.g.items.still > 0, !!r.g.items.line, !!r.g.items.flock, r.g.items.skins.length]).toEqual([true, true, true, 1]);
    if (how === 'bust') (r.g as unknown as { bust(how: string): void }).bust('patrol');
    else r.g.beginMission('free');
    expect([r.g.items.still, r.g.items.line, r.g.items.flock, r.g.items.skins.length]).toEqual([0, null, null, 0]);
    expect([r.g.peds.still, r.g.police.still, r.g.traffic.still, r.g.creators.still, r.g.police.line, r.g.police.flock]).toEqual([false, false, false, false, null, null]);
    expect(r.g.peds.peds.some((p) => p.active && p.watch >= 0 && p.queue)).toBe(false);
    // What is in hand survives a bust and not a new programme.
    expect(r.g.items.held).toEqual(how === 'bust' ? ['hands'] : []);
  });
});

describe('left alone', () => {
  it('things in the road change nothing about a ride but what is held', () => {
    const go = (bare: boolean): unknown => {
      const r = makeGame(() => true);
      if (bare) (r.g.items.spots as unknown[]).length = 0;
      else r.g.items.spots.slice(0, 2).forEach((s) => Object.assign(s, { x: r.bike.curr.x, z: r.bike.curr.z }));
      r.run(20);
      if (!bare) expect(r.g.items.held).toHaveLength(2);
      return r.g.peds.peds.map((p) => [p.x, p.z, p.state]);
    };
    expect(go(false)).toEqual(go(true));
  });
});

describe('what the first review found', () => {
  const settle = (r: Rig, seconds: number): void => { r.run(seconds); };
  it('a filmer ridden into during the anthem gets home', () => {
    const r = rig('stand');
    only(r, 1);
    crowd(r, 1, 0.3);
    Object.assign(r.g.peds.peds[0]!, { state: 'return', offPath: true, timer: 12 });
    press(r);
    r.bike.motion.vz = -(PEDS.knockMinSpeed + 4);
    r.g.step(DT, false);
    r.bike.motion.vz = 0;
    const p = r.g.peds.peds[0]!;
    expect(p.state).toBe('knocked');
    r.bike.to(r.bike.curr.x, r.bike.curr.z - 25);
    settle(r, 30);
    if (p.active) expect([p.offPath, p.watch]).toEqual([false, -1]);
  });
  it('nobody films with a phone that has just gone', () => {
    const r = rig('hands');
    crowd(r, 6, 5);
    only(r, 6);
    r.g.peds.peds.slice(0, 6).forEach((p, i) => { p.react = i % 2 ? 'filmer' : 'hero'; });
    press(r);
    for (const p of r.g.peds.peds.slice(0, 6)) expect(p.state).toBe('idle');
  });
  it('those robbed in a queue say so, and go', () => {
    const r = rig('queue', 'hands');
    crowd(r, 8, 5);
    only(r, 8);
    press(r);
    r.g.peds.peds.slice(0, 8).forEach((p) => { p.react = 'oblivious'; });
    settle(r, 1);
    r.g.peds.peds.slice(0, 8).forEach((p, i) => { p.x = r.bike.curr.x + 1 + i * 0.5; p.z = r.bike.curr.z; });
    press(r);
    const robbed = r.g.peds.peds.slice(0, 8).filter((p) => p.robbed >= 0);
    expect(robbed.length).toBeGreaterThan(5);
    settle(r, 0.5);
    for (const p of robbed) expect([p.robbed >= 0, p.watch]).toEqual([true, -1]);
    settle(r, 25);
    for (const p of robbed) if (p.active) expect([p.offPath, p.queue]).toEqual([false, false]);
  });
  it('each phone after the first costs less the higher the stars', () => {
    const extra = (stars: number): number => {
      const cost = (n: number): number => {
        const r = rig('hands');
        crowd(r, n, 5);
        only(r, n);
        r.g.wanted.golden = false;
        r.g.wanted.stars = stars;
        r.g.wanted.heat = [0, 40, 90, 140][stars]!;
        const was = r.g.wanted.heat;
        press(r);
        return r.g.wanted.heat - was;
      };
      return cost(8) - cost(1);
    };
    expect(extra(3)).toBeLessThan(extra(0) * 0.6);
  });
  it('the courier stands as well', () => {
    const r = rig('stand');
    press(r);
    const c = r.g.courier;
    const was = [c.x, c.z];
    r.run(3);
    expect([c.x, c.z]).toEqual(was);
  });
  it('with nobody in reach of the hands, X throws the Anadroid', () => {
    const r = rig('hands');
    only(r, 0);
    r.g.score.bag.push({ tier: 'battered', value: 5 });
    r.g.score.phonesHeld = 1;
    expect(press(r).some((e) => e.type === 'thrown')).toBe(true);
    expect(r.g.items.held).toEqual(['hands']);
  });
  it('whoever has the same place in the pool next goes over the skin too', () => {
    const r = rig('banana');
    press(r);
    const u = officer(r, 'foot', 0, 1.3);
    r.bike.to(r.bike.curr.x, r.bike.curr.z - 15);
    const slipped = (): boolean => { r.g.wanted.stars = 1; r.g.step(DT, false); return r.g.events.some((e) => e.type === 'slipped'); };
    expect(slipped()).toBe(true);
    const s = r.g.items.skins[0]!;
    Object.assign(u, { who: u.who + 1, state: 'chase', stun: 0, x: s.x, z: s.z });
    expect(slipped()).toBe(true);
  });
  it('a car waits for a queue, officers and all, for as long as it stands', () => {
    let met = 0;
    let tried = 0;
    for (let k = 0; k < 4; k++) {
      const r = makeGame(() => true);
      only(r, 0);
      r.run(2 + k);
      const c = r.g.traffic.cars.filter((q) => q.active && q.speed > 4)[k % 4];
      if (!c) continue;
      tried++;
      const [fx, fz] = [Math.sin(c.heading), -Math.cos(c.heading)];
      r.bike.to(c.x + fx * 30 + fz * 5, c.z + fz * 30 - fx * 5);
      const at = { x: c.x + fx * 26, z: c.z + fz * 26 };
      const line = { ...at, heading: c.heading + Math.PI / 2, left: 13, places: Array.from({ length: 6 }, (_, i) => ({ x: at.x - fz * (i - 3) * 0.8, z: at.z + fx * (i - 3) * 0.8, ped: -1, unit: 0 })) };
      r.g.items.line = line;
      for (let t = 0; t < 12; t += DT) {
        for (const q of line.places) q.unit = 0;
        r.g.step(DT, false);
        r.g.traffic.line = line;
        const [gx, gz] = [Math.sin(c.heading), -Math.cos(c.heading)];
        for (const q of line.places) {
          const [dx, dz] = [q.x - c.x, q.z - c.z];
          if (c.active && c.speed > 0.5 && Math.abs(dx * gx + dz * gz) < 2 && Math.abs(dz * gx - dx * gz) < 0.8) met++;
        }
      }
    }
    expect(tried).toBeGreaterThan(2);
    expect(met).toBe(0);
  });
});

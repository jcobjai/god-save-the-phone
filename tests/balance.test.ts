import { describe, expect, it } from 'vitest';
import { BLEND, DISGUISE, EVADE, SCORE, SHOUT, TUBE, WANTED } from '../src/config';
import { BARKS, SPEAKER } from '../src/sim/barks';
import { frenzy } from '../src/sim/score';
import { tubeDoors } from '../src/sim/tube';
import { addHeat, createWanted, rulesForStars, tickWanted } from '../src/sim/wanted';
import type { GameEvent } from '../src/sim/events';
import { DT, NAV, makeGame } from './harness';

/** Grab phones until n have gone. */
function snatchMany(m: ReturnType<typeof makeGame>, n: number): GameEvent[] {
  const { g, bike } = m;
  const out: GameEvent[] = [];
  let got = 0;
  for (let i = 0; i < 20000 && got < n; i++) {
    for (const q of g.peds.peds) q.react = 'oblivious';
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone');
    if (!p) g.peds.refill();
    else bike.to(p.x + 0.5, p.z);
    g.step(DT, g.canSnatchNow);
    out.push(...g.events);
    got += g.events.filter((e) => e.type === 'snatch').length;
  }
  return out;
}

describe('the golden hour in play', () => {
  it('eight phones, no stars, and forms instead of officers', () => {
    const m = makeGame(() => false, -100, -172);
    m.g.beginMission('free');
    const ev = snatchMany(m, WANTED.goldenSnatches);
    expect(ev.filter((e) => e.type === 'snatch')).toHaveLength(WANTED.goldenSnatches);
    expect(m.g.wanted.stars).toBe(0);
    expect(ev.filter((e) => e.type === 'wanted_changed')).toHaveLength(0);
    const refs = ev.filter((e) => e.type === 'reference').map((e) => (e as { number: string }).number);
    expect(refs.length).toBeGreaterThanOrEqual(3);
    // Every reference is longer than the last.
    for (let i = 1; i < refs.length; i++) expect(refs[i]!.length).toBeGreaterThan(refs[i - 1]!.length);
    expect(ev.some((e) => e.type === 'radio' && (e.pool === 'online' || e.pool === 'officer'))).toBe(true);
  });
  it('lasts until both the phones and the time are up, then starts counting from nothing (D-023)', () => {
    const m = makeGame(() => false, -100, -172);
    m.g.beginMission('free');
    snatchMany(m, WANTED.goldenSnatches);
    expect(m.g.wanted.golden).toBe(true);
    const ev = m.run(WANTED.goldenSeconds + 1);
    expect(ev.some((e) => e.type === 'golden_over')).toBe(true);
    expect(ev.some((e) => e.type === 'wanted_changed')).toBe(false);
    expect(m.g.wanted.golden).toBe(false);
    expect(m.g.wanted.stars).toBe(0);
    expect(m.g.wanted.heat).toBe(0);
    expect(ev.some((e) => e.type === 'escalated')).toBe(false);
    // The first star after it is announced as the escalation, once.
    const after = snatchMany(m, 30);
    expect(m.g.wanted.stars).toBeGreaterThanOrEqual(1);
    expect(after.filter((e) => e.type === 'escalated')).toHaveLength(1);
    // The other way round: time alone is not enough.
    const n = makeGame(() => false, -100, -172);
    n.g.beginMission('free');
    snatchMany(n, 2);
    n.run(WANTED.goldenSeconds + 5);
    expect(n.g.wanted.golden).toBe(true);
  });
  it('is not for the modes about being chased', () => {
    const { g } = makeGame();
    g.beginMission('versus');
    expect(g.wanted.golden).toBe(false);
    g.beginMission('free');
    expect(g.wanted.golden).toBe(true);
  });
});

describe('frenzy', () => {
  it('pays two, three and four times at three, five and eight phones, and tapers', () => {
    expect([1, 3, 5, 8, 50].map((n) => frenzy(n, 0))).toEqual([1, 2, 3, 4, 4]);
    expect(frenzy(50, 3)).toBe(2);
    expect(frenzy(50, 5)).toBe(1.5);
    for (let s = 0; s < 5; s++) {
      expect(frenzy(8, s + 1)).toBeLessThanOrEqual(frenzy(8, s));
      expect(SCORE.comboWindow[s + 1]!).toBeLessThanOrEqual(SCORE.comboWindow[s]!);
    }
  });
});

describe('legible evade', () => {
  it('searches round the last sighting in a widening ring, and not while they can see you', () => {
    const { g } = makeGame();
    addHeat(g.wanted, 100);
    expect(g.police.searchRadius(0)).toBe(0);
    g.police.report(40, 50);
    expect(g.police.searchRadius(2)).toBe(0);
    for (let i = 0; i < 60; i++) g.police.step(DT, { x: 0, z: 0, vx: 0, vz: 0 }, 2);
    const a = g.police.searchRadius(2);
    for (let i = 0; i < 60 * 5; i++) g.police.step(DT, { x: 0, z: 0, vx: 0, vz: 0 }, 2);
    expect(g.police.searchRadius(2)).toBeGreaterThan(a);
    expect(g.police.searchRadius(2)).toBeLessThanOrEqual(EVADE.searchMax);
    expect([g.police.lastKnownX, g.police.lastKnownZ]).toEqual([40, 50]);
  });
  it('a car stops at the mouth of an alley, says so once, and does not go in', () => {
    const yard = NAV.roads.edges.find((e) => e.alley && Math.abs(e.points[0]![0]) < 400 && e.points.length > 1)!;
    const end = yard.points[1]!;
    const { g } = makeGame(() => true);
    g.police.report(end[0], end[1]);
    const road = NAV.roads.edges.findIndex((e) => !e.alley && e.points.some((p) => Math.hypot(p[0] - end[0], p[1] - end[1]) < 22));
    expect(road).toBeGreaterThanOrEqual(0);
    const u = g.police.units[0]!;
    Object.assign(u, { active: true, kind: 'car', state: 'chase', mode: 'graph', edge: road, dist: 1, slot: 0 });
    let mouth = 0;
    for (let i = 0; i < 60 * 4; i++) {
      const t = g.police.step(DT, { x: end[0], z: end[1], vx: 5, vz: 0, offRoad: true }, 3);
      if (Math.hypot(u.x - end[0], u.z - end[1]) < EVADE.mouthRange) mouth += t.notes.filter((n) => n === 'mouth').length;
      expect(u.mode).not.toBe('direct');
    }
    expect(mouth).toBeLessThanOrEqual(2);
    expect(BARKS.mouth.length).toBeGreaterThan(1);
  });
  it('packing up is announced, where it happens', () => {
    const { g } = makeGame();
    g.police.report(0, 0);
    let where = 0;
    let packed = 0;
    for (let i = 0; i < 60 * 120; i++) {
      const t = g.police.step(DT, { x: 0, z: 0, vx: 0, vz: 0 }, 2);
      where += t.gaveUp.length;
      packed += t.notes.filter((n) => n === 'packed').length;
    }
    expect(where).toBeGreaterThan(0);
    expect(packed).toBeGreaterThan(0);
  });
});

describe('escape tools', () => {
  it('has six to ten pass-throughs', () => {
    const pairs = NAV.venues.filter((v) => v.kind === 'arcade').length / 2;
    expect(pairs).toBeGreaterThanOrEqual(6);
    expect(pairs).toBeLessThanOrEqual(10);
  });
  it('the Deep Line runs from stop to stop, drops the chase, and leaves the last sighting on the stairs', () => {
    const doors = tubeDoors(NAV);
    expect(doors).toHaveLength(3);
    expect(Math.hypot(doors[0]!.x - doors[1]!.x, doors[0]!.z - doors[1]!.z)).toBeGreaterThan(500);
    expect(TUBE.ends.map((e) => e[0]).join()).not.toMatch(/underground|tube|TfL|bakerloo|central line|victoria/i);
    for (const from of [0, 1, 2]) {
      const { g, bike, run } = makeGame(() => false);
      addHeat(g.wanted, 170);
      g.police.report(0, 0);
      bike.to(doors[from]!.x, doors[from]!.z);
      const ev = run(TUBE.hold + 0.2, true);
      expect(ev.some((e) => e.type === 'passage')).toBe(true);
      expect([g.police.lastKnownX, g.police.lastKnownZ]).toEqual([doors[from]!.x, doors[from]!.z]);
      run(TUBE.ride + 0.3);
      expect(Math.hypot(bike.curr.x - doors[doors[from]!.other]!.x, bike.curr.z - doors[doors[from]!.other]!.z)).toBeLessThan(4);
      expect(g.wanted.seen).toBe(false);
      expect(g.wanted.hidden).toBe(true);
      expect(g.police.searchRadius(g.wanted.stars)).toBeGreaterThan(0);
    }
  });
  it('a slow rider in a crowd is hard to pick out; a fast one, or one with an officer beside them, is not', () => {
    const { g, bike } = makeGame(() => false, -440, -135);
    for (let i = 0; i < 60; i++) g.step(DT, false);
    /** Stand in the thickest bit of the pavement. */
    const gather = (): void => {
      const here = g.peds.peds.filter((p) => p.active);
      const near = (p: { x: number; z: number }): number => here.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < BLEND.radius - 1).length;
      const best = here.reduce((a, p) => (near(p) > near(a) ? p : a));
      bike.to(best.x, best.z);
    };
    addHeat(g.wanted, 100);
    gather();
    bike.motion.vx = bike.motion.vz = 0;
    g.step(DT, false);
    expect(g.blending).toBe(false); // it takes a moment to become part of the crowd
    for (let i = 0; i < BLEND.seconds * 60 + 5; i++) g.step(DT, false);
    expect(g.blending).toBe(true);
    expect(g.police.sightScale).toBeLessThan(0.5);
    // Past the same crowd at speed, touching nobody (that would slow it).
    const about = g.peds.peds.filter((p) => p.active && Math.hypot(p.x - bike.curr.x, p.z - bike.curr.z) < 12);
    const within = (x: number, z: number, r: number): number => about.filter((p) => Math.hypot(p.x - x, p.z - z) < r).length;
    let [bx, bz, most] = [0, 0, -1];
    for (const p of about)
      for (let a = 0; a < 6.28; a += 0.4) {
        const [x, z] = [p.x + 2 * Math.cos(a), p.z + 2 * Math.sin(a)];
        if (within(x, z, 1.9) === 0 && within(x, z, BLEND.radius) > most) [bx, bz, most] = [x, z, within(x, z, BLEND.radius)];
      }
    expect(most).toBeGreaterThanOrEqual(BLEND.people);
    bike.to(bx, bz);
    bike.motion.vz = -14;
    g.step(DT, false);
    expect(g.blending).toBe(false);
    gather();
    bike.motion.vx = bike.motion.vz = 0;
    Object.assign(g.police.units[0]!, { active: true, kind: 'foot', state: 'chase', sees: true, x: bike.curr.x + 3, z: bike.curr.z });
    g.step(DT, false);
    expect(g.blending).toBe(false);
  });
  it('a change of hood, bike or jacket cools the description, and lasts', () => {
    const { g, run } = makeGame();
    addHeat(g.wanted, 100);
    for (const [how, secs] of [['hood', DISGUISE.stash], ['bike', DISGUISE.swap], ['jacket', DISGUISE.jacket]] as const) {
      const heat = g.wanted.heat;
      g.newDescription(how);
      expect(g.wanted.heat).toBeCloseTo(heat * DISGUISE.heatKeep);
      expect(g.disguise).toBe(secs);
    }
    run(0.1);
    expect(g.police.sightScale).toBeLessThan(0.6);
    expect(g.pips().join()).toMatch(/NEW LOOK/);
    g.wanted.stars = 5;
    g.wanted.heat = 400;
    run(0.1);
    expect(g.police.sightScale).toBeGreaterThan(0.9); // nobody is fooled now
  });
  it('cover makes the waiting go faster', () => {
    const wait = (cover: boolean): number => {
      const w = createWanted();
      addHeat(w, 40);
      let t = 0;
      while (!w.hidden && t < 60) {
        tickWanted(w, DT, false, rulesForStars(1), 1, cover);
        t += DT;
      }
      return t;
    };
    expect(wait(true)).toBeCloseTo(wait(false) / WANTED.coverSpeed, 1);
  });
  it('up to three stars a car gives up at its second corner', () => {
    const { g } = makeGame(() => true);
    const u = g.police.units[0]!;
    g.police.report(0, 0);
    Object.assign(u, { active: true, kind: 'car', state: 'chase', mode: 'direct', sees: true, x: 30, z: 0, heading: 0, turnFrom: 2, turns: 1 });
    g.police.step(DT, { x: 0, z: 0, vx: 0, vz: 0 }, 3);
    expect(u.state).toBe('tea');
  });
});

describe('street shouts', () => {
  it('has the requested lines word for word', () => {
    for (const line of ['Phone snatcher! Phone snatcher!', 'Thief! Thief! Thief!', 'He nicked it!', 'Someone stop him!', "Oi! That's a phone!", 'Call the Patrol!', "I'm filming this!"]) expect(BARKS.shout).toContain(line);
    for (const line of ["That's my phone!", "I've already filled in the form!", 'Not another one.']) expect(BARKS.victim).toContain(line);
    expect(SPEAKER.shout).toBe('STREET');
  });
  it('the victim cries out where it happened, and a bystander close by may take it up', () => {
    const m = makeGame(() => false, -440, -135);
    // GFX-LIFE: a line is said at its moment by somebody in shot, so the rider waits to hear it before moving on.
    const ev: GameEvent[] = [];
    for (let i = 0, got = 0, stay = 0; i < 20000 && got < 14; i++) {
      for (const q of m.g.peds.peds) q.react = 'oblivious';
      const waiting = stay-- > 0;
      const p = m.g.peds.peds.find((q) => q.active && q.state === 'using_phone');
      if (!waiting && !p) m.g.peds.refill();
      else if (!waiting && p) m.bike.to(p.x + 0.5, p.z + 1);
      m.g.step(DT, !waiting && m.g.canSnatchNow);
      ev.push(...m.g.events);
      const taken = m.g.events.filter((e) => e.type === 'snatch').length;
      got += taken;
      if (taken > 0) stay = Math.round(1.8 / DT);
    }
    const shouts = ev.filter((e) => e.type === 'shout') as Extract<GameEvent, { type: 'shout' }>[];
    const snatches = ev.filter((e) => e.type === 'snatch') as Extract<GameEvent, { type: 'snatch' }>[];
    expect(shouts.filter((s) => s.pool === 'victim').length).toBeGreaterThan(1);
    expect(shouts.some((s) => s.pool === 'shout')).toBe(true);
    for (const s of shouts) {
      expect(snatches.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < (s.pool === 'victim' || s.pool === 'brik' ? 1 : SHOUT.bystanderRange))).toBe(true);
      expect(BARKS[s.pool][s.line]).toBe(s.text);
    }
  });
});

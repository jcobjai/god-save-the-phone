import { describe, expect, it } from 'vitest';
import { CITY_DETAIL, PEDS, POLICE, THROW, VEHICLES } from '../src/config';
import { busyPavements } from '../src/sim/Pedestrians';
import { registerSnatch } from '../src/sim/score';
import { addHeat } from '../src/sim/wanted';
import { DT, NAV, makeGame } from './harness';

describe('enough to snatch', () => {
  it('Oxford Street, the Circus, Soho Square and Wardour Street all have phones within 30 m', () => {
    for (const [x, z] of [[-100, -175], [-440, -135], [246, -158], [100, 60]] as const) {
      const { g, bike } = makeGame(() => false, x, z);
      let phones = 0;
      for (let i = 0; i < 60 * 40; i++) {
        bike.to(x + Math.sin(i / 600) * 30, z);
        g.step(DT, false);
        if (i > 600 && i % 60 === 0) phones += g.peds.peds.filter((p) => p.active && p.state === 'using_phone' && Math.hypot(p.x - bike.curr.x, p.z - z) < 30).length;
      }
      expect(phones / 30, `${x}, ${z}`).toBeGreaterThan(4);
    }
  });
  it('a snatch does not frighten every phone user on the street', () => {
    const { g } = makeGame(() => false, -440, -135);
    for (let i = 0; i < 120; i++) g.step(DT, false);
    const users = g.peds.peds.filter((p) => p.active && p.state === 'using_phone' && Math.hypot(p.x + 440, p.z + 135) < 40).length;
    g.peds.alarm(-440, -135, 40);
    const left = g.peds.peds.filter((p) => p.active && p.state === 'using_phone' && Math.hypot(p.x + 440, p.z + 135) < 40).length;
    expect(users).toBeGreaterThan(3);
    expect(left).toBeGreaterThan(users * 0.3);
  });
  it('the crowd belongs on the busy streets', () => {
    const busy = busyPavements(NAV, CITY_DETAIL.shoppingStreets);
    const share = busy.reduce((n, b) => n + (b > 0 ? 1 : 0), 0) / busy.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.7);
    // FB-1211-16: Regent Street's own pavements are marked for its bigger crowd, and nothing else is.
    const grand = NAV.pavements.edges.filter((_, i) => busy[i] === 2);
    expect(grand.length).toBeGreaterThan(20);
    for (const e of grand) {
      const m = e.points[Math.floor(e.points.length / 2)]!;
      const d = Math.min(...NAV.roads.edges.filter((r) => r.name === 'Regent Street').flatMap((r) => r.points.map((q) => Math.hypot(q[0] - m[0], q[1] - m[1]))));
      expect(d).toBeLessThan(60);
    }
  });
  it('people take a fright in more than one way, and jump clear of a close pass', () => {
    const { g } = makeGame(() => false, -440, -135);
    for (let i = 0; i < 60; i++) g.step(DT, false);
    for (const p of g.peds.peds) p.state = 'walk';
    g.peds.alarm(-440, -135, 150);
    // The fright spreads (FB-1211-8): give it time to reach everyone near.
    for (let k = 0; k < 240; k++) g.peds.step(DT, { x: -440, z: -135, vx: 0, vz: 0 });
    const seen = new Set(g.peds.peds.filter((p) => p.active && p.state === 'alarmed').map((p) => p.flinch));
    expect(seen.size).toBe(4);
    const p = g.peds.peds.find((q) => q.active)!;
    p.state = 'walk';
    g.peds.step(DT, { x: p.x + 1.5, z: p.z, vx: 0, vz: -PEDS.dodgeSpeed - 2 });
    expect(p.state).toBe('alarmed');
    expect(p.timer).toBeLessThanOrEqual(PEDS.dodgeTime);
  });
});

describe('the Anadroid', () => {
  it('throwing one costs the phone and sends a Patrol that has lost you to look', () => {
    const { g, bike } = makeGame();
    expect(g.throwJunk()).toBe(false);
    registerSnatch(g.score, 0, 0, 'flagship');
    expect(g.throwJunk()).toBe(false);
    registerSnatch(g.score, 0, 0, 'battered');
    addHeat(g.wanted, 40);
    g.police.report(0, 0);
    expect(g.throwJunk()).toBe(true);
    expect(g.score.bag.map((p) => p.tier)).toEqual(['flagship']);
    expect(Math.hypot(g.police.lastKnownX - bike.curr.x, g.police.lastKnownZ - bike.curr.z)).toBeCloseTo(THROW.distance, 3);
  });
  it('fools nobody who is watching', () => {
    const { g } = makeGame();
    registerSnatch(g.score, 0, 0, 'battered');
    addHeat(g.wanted, 40);
    g.police.report(7, 9);
    g.wanted.seen = true;
    expect(g.throwJunk()).toBe(true);
    expect([g.police.lastKnownX, g.police.lastKnownZ]).toEqual([7, 9]);
  });
});

describe('guidance and pressure', () => {
  it('points at the bike shop once the next ride is affordable', () => {
    const { g } = makeGame();
    expect(g.nextPurchase()).toBeNull();
    g.profile.cash = VEHICLES.scooter.price;
    expect(g.nextPurchase()).toMatchObject({ name: VEHICLES.scooter.name, shop: { kind: 'bikes' } });
  });
  it('hitting a patrol car hard at four stars puts you on the floor', () => {
    const { g, bike } = makeGame();
    addHeat(g.wanted, 270);
    registerSnatch(g.score, 0, 0);
    bike.motion.vx = POLICE.ramKnockSpeed + 2;
    g.police.report(bike.curr.x, bike.curr.z);
    Object.assign(g.police.units[0]!, { active: true, kind: 'car', state: 'chase', mode: 'direct', stun: 0, x: bike.curr.x + 0.8, z: bike.curr.z, px: bike.curr.x, pz: bike.curr.z });
    g.step(DT, false);
    expect(g.events.some((e) => e.type === 'knocked_off')).toBe(true);
    expect(g.score.phonesHeld).toBe(0);
  });
});

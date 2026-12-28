import { describe, expect, it } from 'vitest';
import { CARRY, STASH } from '../src/config';
import { Rng } from '../src/core/rng';
import { bagSpeed, bagValue, haulBonus, profileScale, rollTier } from '../src/sim/carry';
import { newProfile, repairProfile } from '../src/sim/profile';
import { bankBag, createScore, frenzy, loseBag, losePhone, registerSnatch } from '../src/sim/score';
import { DT, NAV, makeGame } from './harness';

/** Stand next to somebody on their phone and grab it. */
function snatch(m: ReturnType<typeof makeGame>): string {
  const { g, bike } = m;
  for (let i = 0; i < 2000; i++) {
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone');
    if (p) {
      for (const q of g.peds.peds) q.react = 'oblivious'; // the reactions have tests of their own
      bike.to(p.x + 0.5, p.z);
      g.step(DT, false);
      if (g.canSnatchNow) {
        g.step(DT, true);
        const e = g.events.find((q) => q.type === 'snatch');
        if (e) return e.type;
      }
    } else g.peds.refill();
    g.step(DT, false);
  }
  return 'none';
}

describe('the bag', () => {
  it('a snatch adds a phone worth its tier times the combo, and no cash', () => {
    const s = createScore();
    registerSnatch(s, 0, 0, 'battered');
    registerSnatch(s, 0, 0, 'flagship');
    expect(s.phonesHeld).toBe(2);
    expect(bagValue(s.bag)).toBe(Math.round(CARRY.tiers.battered.value * frenzy(1, 0)) + Math.round(CARRY.tiers.flagship.value * frenzy(2, 0)));
    expect(s.score).toBe(0);
  });
  it('banking pays and empties it; losing it pays nothing', () => {
    const s = createScore();
    registerSnatch(s, 0, 0);
    registerSnatch(s, 0, 0);
    const worth = bagValue(s.bag);
    expect(bankBag(s)).toEqual({ phones: 2, cash: worth, bonus: 0 });
    expect(s).toMatchObject({ score: worth, phonesHeld: 0, bag: [] });
    registerSnatch(s, 0, 0);
    expect(loseBag(s).phones).toBe(1);
    expect(s).toMatchObject({ score: worth, phonesHeld: 0 });
    expect(losePhone(s)).toBeNull();
  });
  it('has no limit, but a big one is noticed, slows you, and pays extra when cashed at once', () => {
    const s = createScore();
    for (let i = 0; i < 40; i++) registerSnatch(s, 0, 0);
    expect(s.phonesHeld).toBe(40);
    for (const n of [0, 1, 4]) expect([profileScale(n), bagSpeed(n)]).toEqual([1, 1]);
    expect(haulBonus(3)).toBe(0);
    for (let n = 1; n < 60; n++) {
      expect(profileScale(n + 1)).toBeGreaterThanOrEqual(profileScale(n));
      expect(bagSpeed(n + 1)).toBeLessThanOrEqual(bagSpeed(n));
      expect(haulBonus(n + 1)).toBeGreaterThanOrEqual(haulBonus(n));
    }
    expect(profileScale(CARRY.noticed)).toBeGreaterThan(1);
    expect(bagSpeed(CARRY.heavy)).toBeLessThan(1);
    expect(bagSpeed(500)).toBe(CARRY.heavyMin);
    expect(haulBonus(500)).toBe(CARRY.bonusMax);
    // Two trips of five pay less than one of ten.
    const pay = (n: number): number => {
      const q = createScore();
      for (let i = 0; i < n; i++) q.bag.push({ tier: 'standard', value: 100 });
      return bankBag(q).cash;
    };
    expect(pay(10)).toBeGreaterThan(pay(5) * 2);
  });
  it('rolls every tier at about its weight', () => {
    const rng = new Rng(2);
    const n = { battered: 0, standard: 0, flagship: 0 };
    for (let i = 0; i < 4000; i++) n[rollTier(rng)]++;
    for (const t of ['battered', 'standard', 'flagship'] as const) expect(n[t] / 4000).toBeCloseTo(CARRY.tiers[t].weight, 1);
  });
});

describe('stashing in play', () => {
  it('puts stashes of every kind on the map, well spread', () => {
    const { g } = makeGame();
    for (const kind of ['bin', 'kebab', 'bush', 'repair', 'phonebox', 'locker', 'cafe']) expect(g.stashes.some((s) => s.kind === kind), kind).toBe(true);
    expect(g.stashes.length).toBeLessThan(60);
  });

  it('snatch two, stash at the kebab shop, snatch again, get busted: the stashed cash stays', () => {
    const m = makeGame();
    const { g, bike, run } = m;
    expect(snatch(m)).toBe('snatch');
    run(1);
    expect(snatch(m)).toBe('snatch');
    expect(g.score.phonesHeld).toBe(2);
    expect(g.profile.cash).toBe(0);
    const worth = bagValue(g.score.bag);

    const kebab = g.stashes.find((s) => s.kind === 'kebab')!;
    bike.to(kebab.x, kebab.z);
    g.wanted.seen = false;
    expect(run(STASH.hold.kebab * 0.5, true).some((e) => e.type === 'banked')).toBe(false);
    const done = run(STASH.hold.kebab, true);
    expect(done.find((e) => e.type === 'banked')).toMatchObject({ phones: 2, cash: worth });
    expect(g.profile.cash).toBe(worth);
    expect(g.score.phonesHeld).toBe(0);
    expect(g.interaction.offer).toBeNull();

    expect(snatch(m)).toBe('snatch');
    g.wanted.stars = 2;
    g.wanted.heat = 95;
    g.police.report(bike.curr.x, bike.curr.z);
    g.police.bustMeter = 1;
    const u = g.police.units[0]!;
    Object.assign(u, { active: true, kind: 'foot', state: 'chase', mode: 'direct', stun: 0, x: bike.curr.x + 0.4, z: bike.curr.z });
    bike.motion.vx = bike.motion.vz = 0;
    g.step(DT, false);
    expect(g.events.find((e) => e.type === 'busted')).toMatchObject({ lostPhones: 1 });
    expect(g.profile.cash).toBe(worth);
    expect(g.score.phonesHeld).toBe(0);
  });

  it('will not stash while the Patrol is watching, or with an empty bag', () => {
    const m = makeGame();
    const { g, bike, run } = m;
    const bin = g.stashes.find((s) => s.kind === 'bin')!;
    bike.to(bin.x, bin.z);
    run(0.1, false);
    expect(g.interaction.offer).toBeNull();
    registerSnatch(g.score, 0, 0);
    g.heli.sees = true;
    g.heli.active = true;
    g.heli.x = g.heli.spotX = bin.x;
    g.heli.z = g.heli.spotZ = bin.z;
    g.wanted.stars = 5;
    g.wanted.heat = 190;
    g.step(DT, false, true);
    expect(g.interaction.offer?.blocked).toBeTruthy();
  });

  it('keeps taking phones however full the bag is, and says when it gets heavy', () => {
    const m = makeGame();
    for (let i = 0; i < CARRY.heavy + 3; i++) registerSnatch(m.g.score, 0, 0);
    expect(snatch(m)).toBe('snatch');
    expect(m.g.score.phonesHeld).toBe(CARRY.heavy + 4);
    m.g.step(DT, false);
    expect(m.bike.motion.speedScale).toBeLessThan(1);
    expect(m.g.pips().join()).toMatch(/HEAVY/);
  });

  it('a hard smash throws the rider off and spills the bag, once', () => {
    const { g, bike, run } = makeGame();
    registerSnatch(g.score, 0, 0);
    g.knockOff('TRAFFIC');
    g.knockOff('TRAFFIC');
    expect(g.score.phonesHeld).toBe(0);
    expect(bike.motion.stun).toBeGreaterThan(0);
    void run;
    void NAV;
  });
});

describe('profile', () => {
  it('starts on a bicycle with nothing, and repairs nonsense', () => {
    expect(newProfile()).toMatchObject({ cash: 0, vehicle: 'bicycle', owned: ['bicycle'] });
    expect(repairProfile({ cash: -4, vehicle: 'motorbike', owned: ['tank'] as never })).toEqual(newProfile());
    expect(repairProfile({ cash: 12.7, vehicle: 'ebike', owned: ['ebike'] })).toMatchObject({ cash: 12, vehicle: 'ebike', owned: ['bicycle', 'ebike'] });
  });
});

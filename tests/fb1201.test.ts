import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fadeTowards } from '../src/audio/AudioSystem';
import { SNATCH, VEHICLES } from '../src/config';
import { addHeat } from '../src/sim/wanted';
import { registerSnatch } from '../src/sim/score';
import { DT, NAV, makeGame } from './harness';

/** Two people on their phones within arm's reach, and nobody else. */
function pair(): ReturnType<typeof makeGame> {
  const m = makeGame(() => false, -100, -175);
  for (let i = 0; i < 30; i++) m.g.step(DT, false);
  const first = m.g.peds.peds.findIndex((p) => p.active && p.state === 'using_phone');
  const a = m.g.peds.peds[first]!;
  Object.assign(a, { react: 'oblivious', timer: 99, speed: 0, baseSpeed: 0 });
  m.g.peds.peds.forEach((p, i) => {
    if (i === first) return;
    p.active = false;
    if (i === (first === 0 ? 1 : 0)) Object.assign(p, { ...a, lane: a.lane + 1, x: a.x + 0.7, z: a.z + 0.7 });
  });
  m.bike.to(a.x + 0.4, a.z);
  return m;
}
const events = (m: ReturnType<typeof makeGame>, press: boolean): string[] => {
  m.g.step(DT, press);
  return m.g.events.map((e) => e.type);
};

describe('two taps, two phones', () => {
  it('a quick second tap takes the next phone along', () => {
    const m = pair();
    expect(events(m, true)).toContain('snatch');
    expect(m.g.canSnatchAgain).toBe(true);
    let at = -1;
    for (let i = 0; i < 12 && at < 0; i++) if (events(m, true).includes('snatch')) at = i;
    expect(at).toBeGreaterThanOrEqual(0);
    expect(at * DT).toBeLessThan(0.15);
    expect(m.g.events.find((e) => e.type === 'snatch')).toMatchObject({ double: true });
    expect(m.g.score.phonesHeld).toBe(2);
    // Two hands: no third.
    expect(m.g.canSnatchAgain).toBe(false);
  });
  it('leave it and they look up', () => {
    const m = pair();
    events(m, true);
    for (let i = 0; i < SNATCH.second.window / DT + 3; i++) events(m, false);
    expect(m.g.canSnatchAgain).toBe(false);
    expect(m.g.score.phonesHeld).toBe(1);
    expect(m.g.peds.peds.some((p) => p.active && Math.hypot(p.x - m.bike.curr.x, p.z - m.bike.curr.z) < 4 && p.state === 'using_phone')).toBe(false);
  });
  it('a miss does not lock the hands up', () => {
    expect(SNATCH.missCooldown).toBeLessThan(0.2);
    expect(SNATCH.cooldown).toBeLessThan(0.5);
  });
});

describe('the way to a new ride', () => {
  it('is pointed out even with phones in the bag, and is never far', () => {
    const { g } = makeGame();
    expect(g.nextRide()).toMatchObject({ id: 'scooter', afford: false });
    g.profile.cash = VEHICLES.scooter.price;
    registerSnatch(g.score, 0, 0);
    expect(g.nextRide()).toMatchObject({ id: 'scooter', afford: true });
    const shops = NAV.venues.filter((v) => v.kind === 'bikes');
    expect(shops.length).toBeGreaterThanOrEqual(4);
    for (const s of NAV.spawns) expect(Math.min(...shops.map((v) => Math.hypot(v.x - s.x, v.z - s.z))), s.name).toBeLessThan(280);
    for (const street of ['Oxford Street', 'Soho Street']) expect(shops.some((v) => v.street === street), street).toBe(true);
  });
  it('calls out to a passing rider with the money, but not to one with the Patrol behind', () => {
    const s = NAV.venues.find((v) => v.kind === 'bikes')!;
    const { g, bike } = makeGame(() => false, s.x + 6, s.z);
    bike.motion.vz = -9;
    g.profile.cash = VEHICLES.scooter.price;
    for (const p of g.peds.peds) p.active = false;
    g.step(DT, false);
    expect(g.interaction.offer?.blocked).toContain('E-SCOOTER');
    addHeat(g.wanted, 100);
    for (const p of g.peds.peds) p.active = false;
    g.step(DT, false);
    expect(g.interaction.offer).toBeNull();
  });
});

describe('the old tune', () => {
  it('a track that is not wanted never gets louder, even if the clock goes backwards', () => {
    for (const dt of [-0.5, -0.01, 0, 0.016, 2]) expect(fadeTowards(0, 0, dt)).toBe(0);
    expect(fadeTowards(0.5, 0, 0.016)).toBeLessThan(0.5);
    expect(fadeTowards(0.5, 1, 0.016)).toBeGreaterThan(0.5);
  });
  it('is gone: there is no stand-in music to hear before the recordings load', () => {
    for (const f of ['src/audio/AudioSystem.ts', 'src/audio/synth.ts']) {
      const s = readFileSync(f, 'utf8');
      expect(s).not.toMatch(/case 'music'|'siren', 'music'|synth\.get\('music'\)/);
      expect(s).not.toContain('synth:music');
    }
  });
});

import { describe, expect, it } from 'vitest';
import { CARRY, HEALTH } from '../src/config';
import { fineFor } from '../src/sim/condition';
import { DT, makeGame } from './harness';

describe('condition in play', () => {
  it('a traffic knock-off hurts, once, and the grace stops a second', () => {
    const { g } = makeGame();
    g.knockOff('TRAFFIC', 'traffic', CARRY.knockSpeed);
    expect(g.condition.value).toBe(80);
    expect(g.events.some((e) => e.type === 'hurt')).toBe(true);
    for (let i = 0; i < 60; i++) g.step(DT, false);
    g.knockOff('TRAFFIC', 'traffic', CARRY.knockSpeed);
    expect(g.condition.value).toBe(80);
  });

  it('a heavy wall hit hurts without a knock-off', () => {
    const { g } = makeGame();
    g.emit({ type: 'impact', surface: 'wall', intensity: 'heavy', speed: 9, x: 0, z: 0 });
    expect(g.condition.value).toBe(100 - 8);
    expect(g.events.some((e) => e.type === 'knocked_off')).toBe(false);
    g.emit({ type: 'impact', surface: 'wall', intensity: 'light', speed: 2, x: 0, z: 0 });
    expect(g.condition.value).toBe(92);
  });

  it('reaching 0 goes to hospital: fine, bag lost, condition restored, one bust', () => {
    const { g } = makeGame();
    g.profile.cash = 1000;
    g.condition.value = 10;
    const cash = g.profile.cash;
    g.knockOff('A HAVE-A-GO HERO', 'hero');
    g.step(DT, false);
    const b = g.events.find((e) => e.type === 'busted');
    expect(b).toMatchObject({ how: 'hospital', fine: fineFor(cash) });
    expect(g.profile.cash).toBe(cash - fineFor(cash));
    expect(g.condition.value).toBe(HEALTH.respawn);
    expect(g.busts).toBe(1);
    g.step(DT, false);
    expect(g.busts).toBe(1);
  });

  it('hospital clears wanted during the golden hour like a Patrol bust', () => {
    const { g } = makeGame();
    g.wanted.golden = true;
    g.wanted.stars = 2;
    g.condition.value = 10;
    g.knockOff('A HAVE-A-GO HERO', 'hero');
    g.step(DT, false);
    expect(g.wanted.golden).toBe(true); // clearWanted leaves the golden hour running, for either kind of bust
    expect(g.wanted.stars).toBe(0);
    expect(g.wanted.heat).toBe(0);
  });

  it('a Patrol bust is how patrol with no fine and leaves condition alone', () => {
    const { g, bike } = makeGame();
    g.profile.cash = 500;
    g.wanted.stars = 2;
    g.wanted.heat = 95;
    g.police.report(bike.curr.x, bike.curr.z);
    g.police.bustMeter = 1;
    Object.assign(g.police.units[0]!, { active: true, kind: 'foot', state: 'chase', mode: 'direct', stun: 0, x: bike.curr.x + 0.4, z: bike.curr.z });
    bike.motion.vx = bike.motion.vz = 0;
    g.step(DT, false);
    expect(g.events.find((e) => e.type === 'busted')).toMatchObject({ how: 'patrol', fine: 0 });
    expect(g.profile.cash).toBe(500);
    expect(g.condition.value).toBe(HEALTH.max);
  });

  it('low condition slows the bike', () => {
    const { g, bike } = makeGame();
    g.condition.value = 20;
    g.step(DT, false);
    expect(bike.motion.speedScale).toBeCloseTo(0.85, 5);
  });
});

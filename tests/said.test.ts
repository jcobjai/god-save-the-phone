import { describe, expect, it } from 'vitest';
import { PEDS, SAID } from '../src/config';
import { onScreen } from '../src/sim/said';
import type { GameEvent } from '../src/sim/events';
import { makeGame } from './harness';

/** Park just behind someone on a phone, facing north (they are in shot), and take it. Returns the victim's index. */
function rob(g: ReturnType<typeof makeGame>['g'], bike: ReturnType<typeof makeGame>['bike']): number {
  for (let n = 0; n < 60; n++) {
    for (let i = 0; i < 30; i++) g.step(1 / 60, false);
    const i = g.peds.peds.findIndex((q) => q.active && q.state === 'using_phone');
    if (i < 0) continue;
    const p = g.peds.peds[i]!;
    // Heading 0 is north (-Z): the victim is in front of the bike, or behind the camera.
    bike.to(p.x + 1.2, p.z + 1.2);
    bike.motion.stun = 0;
    g.step(1 / 60, true);
    // Whoever the hand actually reached, which in a crowd may be the next one along.
    if (g.events.some((e) => e.type === 'snatch')) return g.peds.peds.findIndex((q) => q.active && q.robbed >= 0);
  }
  throw new Error('nobody to rob');
}

describe('what counts as on screen', () => {
  it('is in front of the camera, within earshot', () => {
    expect(onScreen(0, 0, 0, 0, -10)).toBe(true);
    expect(onScreen(0, 0, 0, 3, -6)).toBe(true);
  });
  it('is not behind the camera, far off to the side, or too far to make out', () => {
    expect(onScreen(0, 0, 0, 0, SAID.view.back + 3)).toBe(false);
    expect(onScreen(0, 0, 0, 30, -2)).toBe(false);
    expect(onScreen(0, 0, 0, 0, -(SAID.view.range + 5))).toBe(false);
  });
  it('turns with the bike', () => {
    expect(onScreen(0, 0, Math.PI / 2, 10, 0)).toBe(true);
    expect(onScreen(0, 0, Math.PI / 2, -15, 0)).toBe(false);
  });
});

describe('after a snatch', () => {
  it('the victim stands, looks and points before the line: it lands on the point, from where they stand', () => {
    const { g, bike } = makeGame(() => true);
    const i = rob(g, bike);
    const p = g.peds.peds[i]!;
    const at = { x: p.x, z: p.z };
    expect(g.events.some((e) => e.type === 'shout')).toBe(false);
    let said: Extract<GameEvent, { type: 'shout' }> | undefined;
    let when = 0;
    for (let t = 1; t <= 120 && !said; t++) {
      g.step(1 / 60, false);
      said = g.events.find((e): e is Extract<GameEvent, { type: 'shout' }> => e.type === 'shout' && (e.pool === 'victim' || e.pool === 'brik'));
      when = t / 60;
    }
    expect(said).toBeDefined();
    expect(when).toBeGreaterThanOrEqual(SAID.robbed.point - 0.02);
    expect(when).toBeLessThan(SAID.robbed.point + 0.1);
    expect(Math.hypot(said!.x - at.x, said!.z - at.z)).toBeLessThan(0.3);
    // Still on the spot at the point: nobody runs off mid-sentence.
    expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThan(0.3);
  });

  it('then they go, as before', () => {
    const { g, bike, run } = makeGame(() => true);
    const p = g.peds.peds[rob(g, bike)]!;
    run(SAID.robbed.total + 0.2);
    // Off in a fright, or after the rider (who, parked this close, is caught at once: then a breather and home).
    expect(p.state === 'alarmed' || p.state === 'chase' || p.offPath).toBe(true);
    expect(p.robbed).toBeLessThan(0);
  });

  it('nothing is said by anyone the camera cannot see', () => {
    const { g, bike } = makeGame(() => true);
    const i = rob(g, bike);
    const p = g.peds.peds[i]!;
    // Gone, with the camera turned away.
    bike.to(p.x, p.z - 60);
    for (let t = 0; t < 240; t++) {
      g.step(1 / 60, false);
      for (const e of g.events) {
        if (e.type !== 'shout') continue;
        expect(onScreen(bike.curr.x, bike.curr.z, bike.motion.heading, e.x, e.z), `${e.pool} at ${t}`).toBe(true);
      }
    }
  });

  it('a victim who had to wait for quiet does not say it on the run', () => {
    const { g, bike } = makeGame(() => true);
    const said: number[] = [];
    for (let n = 0; n < 10; n++) {
      const i = rob(g, bike);
      const at = { x: g.peds.peds[i]!.x, z: g.peds.peds[i]!.z };
      for (let t = 0; t < 150; t++) {
        g.step(1 / 60, false);
        for (const e of g.events) if (e.type === 'shout' && (e.pool === 'victim' || e.pool === 'brik')) said.push(Math.hypot(e.x - at.x, e.z - at.z));
      }
    }
    expect(said.length).toBeGreaterThan(3);
    // Within the step it takes to come to a stand, not metres down the road.
    for (const d of said) expect(d).toBeLessThan(1);
  });

  it('a victim who gives chase and catches the rider during the stand still goes home afterwards', () => {
    const { g, bike, run } = makeGame(() => true);
    for (const q of g.peds.peds) q.react = 'chaser';
    const p = g.peds.peds[rob(g, bike)]!;
    bike.to(p.x + 0.9, p.z);
    run(20);
    expect(p.active && p.offPath && p.state !== 'return' && p.state !== 'chase').toBe(false);
  });

  it('a line is not said by somebody who has stopped doing what it goes with', () => {
    const heard = (quit: boolean): number => {
      let spoke = 0;
      // One snatch after another: whether a hero is close enough at any one of them is chance.
      const { g, bike } = makeGame(() => true);
      for (let n = 0; n < 8; n++) {
        for (const q of g.peds.peds) q.react = 'hero';
        rob(g, bike);
        for (let t = 0; t < 200; t++) {
          g.step(1 / 60, false);
          // Everyone having a go thinks better of it the moment they would set off, while the victim is still speaking.
          if (quit && g.peds.beats.some((b) => b.pool === 'hero')) for (const q of g.peds.peds) if (q.state === 'chase') q.state = 'return';
          spoke += g.events.filter((e) => e.type === 'shout' && e.pool === 'hero').length;
        }
      }
      return spoke;
    };
    expect(heard(false)).toBeGreaterThan(0);
    expect(heard(true)).toBe(0);
  });

  it('chasers, heroes and filmers speak from where they are, not over the radio', () => {
    for (let seed = 0; seed < 6; seed++) {
      const { g, bike } = makeGame(() => true);
      for (let n = 0; n <= seed; n++) rob(g, bike);
      for (let t = 0; t < 180; t++) {
        g.step(1 / 60, false);
        for (const e of g.events) if (e.type === 'radio') expect(['chaser', 'hero', 'filmer']).not.toContain(e.pool);
      }
    }
  });

  it('people near who do not run still do something small, without a word', () => {
    let seen = 0;
    const { g, bike } = makeGame(() => true);
    for (let n = 0; n < 8; n++) {
      // Not what somebody was still doing about the last one.
      for (const q of g.peds.peds) q.act = 0;
      rob(g, bike);
      const v = g.events.find((e): e is Extract<GameEvent, { type: 'snatch' }> => e.type === 'snatch')!;
      const acting = g.peds.peds.filter((q) => q.active && q.act > 0);
      seen += acting.length;
      for (const q of acting) {
        expect(q.actT).toBeGreaterThan(0);
        expect(Math.hypot(q.x - v.x, q.z - v.z)).toBeLessThan(PEDS.gawk.radius + 0.5);
        expect(['walk', 'idle', 'using_phone']).toContain(q.state);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

import { describe, expect, it } from 'vitest';
import { BIKE, CARRY, PEDS, SCORE, SNATCH, SAID } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavGraph, PavementEdge } from '../src/map/types';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians } from '../src/sim/Pedestrians';
import { bagValue } from '../src/sim/carry';
import { breakCombo, createScore, frenzy, registerSnatch, tickScore } from '../src/sim/score';
import { canSnatch, findSnatchTarget, isFlying, reachAt } from '../src/sim/snatch';
import { makeGame } from './harness';

const VALUE = CARRY.tiers.standard.value;

describe('score and combo', () => {
  it('pays the base value for a first snatch and records where it happened', () => {
    const s = createScore();
    expect(registerSnatch(s, 3, 4)).toBe(VALUE * SCORE.frenzy[0]!);
    expect(s).toMatchObject({ score: 0, combo: 1, phonesHeld: 1, phonesSnatched: 1, lastSnatch: { x: 3, z: 4 } });
  });
  it('multiplies consecutive snatches inside the combo window, capped at comboMax', () => {
    const s = createScore();
    registerSnatch(s, 0, 0);
    tickScore(s, SCORE.comboWindow[0]! - 0.1);
    expect(registerSnatch(s, 0, 0)).toBe(Math.round(VALUE * frenzy(2, 0)));
    for (let i = 0; i < 20; i++) registerSnatch(s, 0, 0);
    expect(s.combo).toBe(SCORE.comboMax);
    expect(s.bestCombo).toBe(SCORE.comboMax);
  });
  it('drops the combo when the window runs out', () => {
    const s = createScore();
    registerSnatch(s, 0, 0);
    registerSnatch(s, 0, 0);
    tickScore(s, SCORE.comboWindow[0]! + 0.01);
    expect(s.combo).toBe(0);
    expect(registerSnatch(s, 0, 0)).toBe(Math.round(VALUE * frenzy(1, 0)));
    expect(s.bag).toHaveLength(3);
  });
  it('breakCombo resets the multiplier but keeps the bag', () => {
    const s = createScore();
    registerSnatch(s, 0, 0);
    registerSnatch(s, 0, 0);
    breakCombo(s);
    expect(s).toMatchObject({ combo: 0, comboTimer: 0, score: 0, phonesHeld: 2 });
    expect(bagValue(s.bag)).toBe(Math.round(VALUE * frenzy(1, 0)) + Math.round(VALUE * frenzy(2, 0)));
  });
});

describe('snatch rules', () => {
  const ped = (state: string, x: number, active = true) => ({ active, state, x, z: 0 });
  it('only allows someone using a phone, within range', () => {
    expect(canSnatch(ped('using_phone', SNATCH.range - 0.1), 0, 0)).toBe(true);
    expect(canSnatch(ped('using_phone', SNATCH.range + 0.1), 0, 0)).toBe(false);
    for (const state of ['walk', 'idle', 'alarmed', 'knocked']) expect(canSnatch(ped(state, 0.5), 0, 0)).toBe(false);
    expect(canSnatch(ped('using_phone', 0.5, false), 0, 0)).toBe(false);
  });
  it('picks the nearest valid target', () => {
    const peds = [ped('walk', 0.2), ped('using_phone', 2), ped('using_phone', 1), ped('using_phone', 9)];
    expect(findSnatchTarget(peds, 0, 0)).toBe(2);
    expect(findSnatchTarget([ped('walk', 0.2)], 0, 0)).toBe(-1);
  });
  it('never drops one, however fast: speed only reaches further and pays more', () => {
    for (const v of [0, 5, SNATCH.flying.from, BIKE.boostMaxSpeed, 28]) {
      const { g, bike } = makeGame();
      for (let i = 0; i < 30; i++) g.step(1 / 60, false);
      let tried = 0;
      for (let n = 0; n < 40 && tried < 12; n++) {
        const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone');
        if (!p) break;
        bike.to(p.x + 1.7, p.z); // past them, not over them
        bike.motion.vz = -v;
        const held = g.score.phonesHeld;
        bike.motion.stun = 0;
        g.step(1 / 60, true);
        if (bike.motion.stun > 0) continue; // hit something, which is another matter
        tried++;
        expect(g.score.phonesHeld, `${v} m/s`).toBeGreaterThanOrEqual(held);
        expect(g.events.some((e) => e.type === 'snatch'), `${v} m/s`).toBe(true);
        for (let i = 0; i < 60; i++) g.step(1 / 60, false);
      }
      expect(tried).toBeGreaterThan(3);
    }
    expect(reachAt(0)).toBe(SNATCH.range);
    expect(reachAt(28)).toBe(SNATCH.range + SNATCH.reachMax);
    expect(isFlying(SNATCH.flying.from - 1)).toBe(false);
  });
  it('a press a moment early still counts', () => {
    const { g, bike } = makeGame();
    for (let i = 0; i < 30; i++) g.step(1 / 60, false);
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone')!;
    for (const q of g.peds.peds) if (q !== p) q.active = false;
    bike.to(p.x + 12, p.z);
    g.step(1 / 60, true);
    bike.to(p.x, p.z);
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      g.step(1 / 60, false);
      seen.push(...g.events.map((e) => e.type));
    }
    expect(seen).toContain('snatch');
    expect(seen).not.toContain('snatch_miss');
  });
  it('is the phone its screen said it was', () => {
    const { g, bike } = makeGame();
    for (let i = 0; i < 30; i++) g.step(1 / 60, false);
    const tiers = new Set<string>();
    for (const p of g.peds.peds) if (p.active && p.hasPhone) tiers.add(p.tier);
    expect([...tiers].sort()).toEqual(['battered', 'flagship', 'standard']);
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone' && q.tier === 'battered')!;
    for (const q of g.peds.peds) if (q !== p) q.active = false;
    bike.to(p.x, p.z);
    g.step(1 / 60, false);
    expect(g.targetTier).toBe('battered');
    g.step(1 / 60, true);
    expect(g.score.bag.at(-1)?.tier).toBe('battered');
  });
});

describe('pedestrians', () => {
  // A 200 m square block of pavement with a crossing spur.
  const nodes: [number, number][] = [[-100, -100], [100, -100], [100, 100], [-100, 100], [140, -100]];
  const edge = (a: number, b: number, kind: PavementEdge['kind'] = 'footway'): PavementEdge => ({ a, b, kind, points: [nodes[a]!, nodes[b]!] });
  const graph: NavGraph<PavementEdge> = { nodes, edges: [edge(0, 1), edge(1, 2), edge(2, 3), edge(3, 0), edge(1, 4, 'crossing')] };
  const make = (seed = 7) => new Pedestrians(new PavementPaths(graph, PEDS.sampleSpacing, PEDS.cellSize), new Rng(seed), 0.14, 40);
  const still = { x: 70, z: -70, vx: 0, vz: 0 };
  const onPavement = (x: number, z: number): boolean => {
    const m = PEDS.laneOffset + PEDS.laneJitter + 1.5;
    const nearEdge = Math.abs(Math.abs(x) - 100) < m || Math.abs(Math.abs(z) - 100) < m;
    const spur = x > 99 && x < 141 && Math.abs(z + 100) < m;
    return (nearEdge && Math.abs(x) < 100 + m && Math.abs(z) < 100 + m) || spur;
  };

  it('fills the pool on the pavement and keeps everyone on it', () => {
    const peds = make();
    for (let i = 0; i < 600; i++) peds.step(1 / 60, still);
    expect(peds.activeCount).toBeGreaterThan(20);
    for (const p of peds.peds) if (p.active) expect(onPavement(p.x, p.z), `ped at ${p.x},${p.z}`).toBe(true);
    const counts = peds.countByState([]);
    expect(counts[2]).toBeGreaterThan(0); // some are on their phones
  });

  it('is deterministic for a seed', () => {
    const a = make(3);
    const b = make(3);
    for (let i = 0; i < 300; i++) {
      a.step(1 / 60, still);
      b.step(1 / 60, still);
    }
    expect(a.peds).toEqual(b.peds);
  });

  it('recycles walkers the player has left behind', () => {
    const peds = make();
    peds.step(1 / 60, still);
    peds.step(1 / 60, { x: 5000, z: 5000, vx: 0, vz: 0 });
    expect(peds.activeCount).toBe(0);
  });

  it('knocks over someone the bike rides into, without launching them', () => {
    const peds = make();
    peds.step(1 / 60, still);
    const i = peds.peds.findIndex((p) => p.active);
    const victim = peds.peds[i]!;
    const start = { x: victim.x, z: victim.z };
    peds.step(1 / 60, { x: victim.x + 0.2, z: victim.z, vx: 10, vz: 0 });
    expect(peds.hits.map((h) => h.index)).toEqual([i]);
    expect(victim.state).toBe('knocked');
    for (let k = 0; k < 240; k++) peds.step(1 / 60, still);
    expect(victim.state).not.toBe('knocked');
    expect(Math.hypot(victim.x - start.x, victim.z - start.z)).toBeLessThan(25);
    expect(victim.y).toBeLessThan(0.2);
  });

  it('lies flat, kneels, then gets up and is counted as risen (FB-1211-19)', () => {
    const peds = make();
    peds.step(1 / 60, still);
    const i = peds.peds.findIndex((p) => p.active);
    const victim = peds.peds[i]!;
    peds.step(1 / 60, { x: victim.x + 0.2, z: victim.z, vx: 10, vz: 0 });
    expect(victim.state).toBe('knocked');
    let lay = 0;
    let knelt = 0;
    let rose = -1;
    for (let k = 0; k < 300 && rose < 0; k++) {
      peds.step(1 / 60, still);
      if (victim.down > 0.9) lay++;
      if (victim.kneel > 0.9) knelt++;
      if (peds.risen.some((r) => r.index === i)) rose = k;
    }
    expect(lay / 60).toBeGreaterThan(0.8);
    expect(knelt / 60).toBeGreaterThan(0.4);
    expect(rose / 60).toBeCloseTo(PEDS.knockedTime, 0);
    expect(victim.state).toBe('alarmed');
    for (let k = 0; k < 60; k++) peds.step(1 / 60, still);
    expect(victim.kneel).toBeLessThan(0.1);
    expect(victim.down).toBeLessThan(0.1);
  });

  it('taking a phone leaves the walker alarmed and no longer a target', () => {
    const peds = make();
    peds.step(1 / 60, still);
    const i = peds.peds.findIndex((p) => p.active && p.state === 'using_phone');
    expect(i).toBeGreaterThanOrEqual(0);
    const p = peds.peds[i]!;
    peds.takePhone(i, p.x + 1, p.z);
    // GFX-LIFE: a moment on the spot first (the empty hand, the look, the point), then off.
    expect(p.state).toBe('idle');
    expect(p.hasPhone).toBe(false);
    expect(canSnatch(p, p.x, p.z)).toBe(false);
    for (let k = 0; k < 60 * SAID.robbed.total + 2; k++) peds.step(1 / 60, { x: p.x + 1, z: p.z, vx: 0, vz: 0 });
    expect(p.state).toBe('alarmed');
    for (let k = 0; k < 60 * (PEDS.alarmedTime + 1); k++) peds.step(1 / 60, { x: p.x, z: p.z, vx: 0, vz: 0 });
    expect(p.active ? p.state : 'walk').not.toBe('using_phone');
  });
});

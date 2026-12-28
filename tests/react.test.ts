import { describe, expect, it } from 'vitest';
import { REACT, WANTED } from '../src/config';
import { Rng } from '../src/core/rng';
import { type Reaction, rollReaction } from '../src/sim/Pedestrians';
import { pedOutfit } from '../src/render/wardrobe';
import { createScore, registerSnatch } from '../src/sim/score';
import { addHeat, createWanted, rulesForStars, tickWanted } from '../src/sim/wanted';
import { DT, NAV, makeGame } from './harness';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians } from '../src/sim/Pedestrians';
import { PEDS } from '../src/config';

const people = (): Pedestrians => new Pedestrians(new PavementPaths(NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize), new Rng(7), NAV.kerbHeight, 60, () => true, new Rng(8));

describe('reactions', () => {
  it('most people are oblivious, and the rest are at about their weights', () => {
    const rng = new Rng(4);
    const n: Record<Reaction, number> = { oblivious: 0, chaser: 0, hero: 0, filmer: 0 };
    for (let i = 0; i < 20000; i++) n[rollReaction(rng)]++;
    expect(n.oblivious / 20000).toBeGreaterThan(0.6);
    for (const r of ['chaser', 'hero', 'filmer'] as const) expect(n[r] / 20000).toBeCloseTo(REACT.weights[r], 1.7);
  });

  it('are independent of clothing, skin, hair and build', () => {
    // Everyone the street produces over many refills: no look may lean towards any reaction.
    const rows: { react: Reaction; look: number }[] = [];
    for (let k = 0; k < 60; k++) {
      const peds = new Pedestrians(new PavementPaths(NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize), new Rng(100 + k), NAV.kerbHeight, 120, () => true, new Rng(9000 + k));
      for (let j = 0; j < 4; j++) {
        peds.refill();
        peds.step(DT, { x: (j - 2) * 120, z: -60, vx: 0, vz: 0 });
        for (const p of peds.peds) if (p.active) rows.push({ react: p.react, look: p.look });
      }
    }
    expect(rows.length).toBeGreaterThan(8000);
    const share = (list: typeof rows, r: Reaction): number => list.filter((q) => q.react === r).length / list.length;
    const groups = new Map<string, typeof rows>();
    for (const row of rows) {
      const o = pedOutfit(row.look);
      for (const key of [`torso ${o.torsoTile}`, `skin ${o.skin}`, `hair ${o.hair}`, `face ${o.faceTile}`, `legs ${o.legTile}`, `wardrobe ${o.recipe}`, `carries ${o.extra}`]) (groups.get(key) ?? groups.set(key, []).get(key)!).push(row);
    }
    let checked = 0;
    for (const [key, list] of groups) {
      if (list.length < 250) continue;
      for (const r of ['chaser', 'hero', 'filmer', 'oblivious'] as const) {
        const p = share(rows, r);
        // Four standard errors: a real association would be far outside, noise is not.
        expect(Math.abs(share(list, r) - p), `${key} / ${r}`).toBeLessThan(4 * Math.sqrt((p * (1 - p)) / list.length) + 0.001);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(60);
  });

  it('a victim chaser runs after the rider, and gets one phone back on a tag', () => {
    const peds = people();
    const at = { x: 214, z: -143, vx: 0, vz: 0 };
    peds.step(DT, at);
    const i = peds.peds.findIndex((p) => p.active && Math.hypot(p.x - at.x, p.z - at.z) < 40);
    const p = peds.peds[i]!;
    p.react = 'chaser';
    expect(peds.stir(p.x, p.z, 0.1, i)).toContain('chaser');
    const rider = { x: p.x + 8, z: p.z, vx: 0, vz: 0 };
    let landed = false;
    for (let k = 0; k < 60 * 6 && !landed; k++) {
      peds.step(DT, rider);
      landed = peds.grabs.some((q) => q.index === i && q.landed);
    }
    expect(landed).toBe(true);
    // Then they go back to the pavement and carry on.
    for (let k = 0; k < 60 * 20; k++) peds.step(DT, { x: p.x + 30, z: p.z, vx: 0, vz: 0 });
    expect(['walk', 'using_phone', 'idle']).toContain(p.state);
    expect(p.offPath).toBe(false);
  });

  it('gives up when out of breath, and never catches a boosting rider', () => {
    const peds = people();
    peds.step(DT, { x: 214, z: -143, vx: 0, vz: 0 });
    const i = peds.peds.findIndex((p) => p.active);
    const p = peds.peds[i]!;
    p.react = 'hero';
    p.state = 'chase';
    p.timer = REACT.heroTime;
    for (let k = 0; k < 60; k++) {
      peds.step(DT, { x: p.x + 0.9, z: p.z, vx: 12, vz: 0, boosting: true });
      for (const q of peds.grabs) expect(q.landed).toBe(false);
    }
    p.state = 'chase';
    p.timer = REACT.chaseTime;
    for (let k = 0; k < 60 * 9; k++) peds.step(DT, { x: p.x + 20, z: p.z, vx: 0, vz: 0 });
    expect(p.state).not.toBe('chase');
  });

  it('in play: a tag takes a phone, a hero knocks the rider off and the bag spills', () => {
    const { g, bike } = makeGame(() => true);
    registerSnatch(g.score, 0, 0);
    registerSnatch(g.score, 0, 0);
    g.step(DT, false);
    const p = g.peds.peds.find((q) => q.active)!;
    Object.assign(p, { react: 'chaser', state: 'chase', timer: 5, x: bike.curr.x + 0.6, z: bike.curr.z });
    g.step(DT, false);
    expect(g.events.some((e) => e.type === 'reclaimed')).toBe(true);
    expect(g.score.phonesHeld).toBe(1);
    let off = false;
    for (let k = 0; k < 30 && !off; k++) {
      Object.assign(p, { react: 'hero', state: 'chase', timer: 5, x: bike.curr.x + 0.6, z: bike.curr.z });
      g.step(DT, false);
      off = g.events.some((e) => e.type === 'knocked_off');
    }
    expect(off).toBe(true);
    expect(g.score.phonesHeld).toBe(0);
  });

  it('being filmed slows the heat and puts a flag on the HUD', () => {
    const { g, bike } = makeGame(() => true);
    g.step(DT, false);
    const p = g.peds.peds.find((q) => q.active)!;
    Object.assign(p, { react: 'filmer', state: 'film', timer: 5, x: bike.curr.x + 8, z: bike.curr.z });
    addHeat(g.wanted, 40);
    for (let k = 0; k < 20; k++) g.step(DT, false);
    expect(g.decayScale).toBe(REACT.filmDecay);
    expect(g.pips().join()).toMatch(/STORIES/);
    const drain = (scale: number): number => {
      const w = createWanted();
      addHeat(w, 60);
      for (let k = 0; k < 60 * 20 && !w.hidden; k++) tickWanted(w, DT, false, rulesForStars(1), scale);
      const h = w.heat;
      tickWanted(w, 0.5, false, rulesForStars(1), scale);
      return h - w.heat;
    };
    expect(drain(REACT.filmDecay)).toBeCloseTo(drain(1) * REACT.filmDecay, 3);
    expect(createScore().phonesHeld).toBe(0);
    expect(WANTED.decayRate).toBeGreaterThan(0);
  });
});

describe('a crowd does not move in step (FB-1211-8)', () => {
  it('the fright reaches people one at a time, spreading out from the snatch, and each runs at a pace of their own', () => {
    const peds = new Pedestrians(new PavementPaths(NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize), new Rng(7), NAV.kerbHeight, 360, () => true, new Rng(8));
    const still = { x: -440, z: -135, vx: 0, vz: 0 };
    for (let k = 0; k < 30; k++) peds.step(DT, still);
    for (const p of peds.peds) if (p.active && p.state !== 'knocked') p.state = 'walk';
    const near = peds.peds.filter((p) => p.active && Math.hypot(p.x - still.x, p.z - still.z) < 25);
    expect(near.length).toBeGreaterThan(15);
    peds.alarm(still.x, still.z, 25);
    const at = new Map<(typeof near)[number], number>();
    for (let k = 0; k < 6 * 60; k++) {
      peds.step(DT, still);
      for (const p of near) if (!at.has(p) && p.state === 'alarmed') at.set(p, k * DT);
    }
    const times = [...at.values()];
    expect(at.size).toBeGreaterThan(near.length * 0.8);
    // Not all at once: spread over well over half a second.
    expect(Math.max(...times) - Math.min(...times)).toBeGreaterThan(1);
    expect(new Set(times.map((t) => t.toFixed(2))).size).toBeGreaterThan(at.size * 0.5);
    // Nearer first, on average.
    const byDist = [...at.entries()].map(([p, t]) => ({ d: Math.hypot(p.x - still.x, p.z - still.z), t }));
    const close = byDist.filter((r) => r.d < 10);
    const far = byDist.filter((r) => r.d >= 15);
    if (close.length > 2 && far.length > 2) expect(far.reduce((a, r) => a + r.t, 0) / far.length).toBeGreaterThan(close.reduce((a, r) => a + r.t, 0) / close.length);
    // Paces differ.
    expect(new Set([...at.keys()].map((p) => p.pace.toFixed(2))).size).toBeGreaterThan(at.size * 0.5);
  });
});

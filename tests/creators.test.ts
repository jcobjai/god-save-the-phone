import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CREATORS, POLICE } from '../src/config';
import { Rng } from '../src/core/rng';
import { Creators } from '../src/sim/Creators';
import { GraphPaths } from '../src/sim/PavementPaths';
import { newProfile, repairProfile } from '../src/sim/profile';
import { addHeat } from '../src/sim/wanted';
import { DT, NAV, makeGame } from './harness';

const still = { x: 60, z: -190, vx: 0, vz: 0, boosting: false, covered: false };
const near = (ax: number, az: number, bx: number, bz: number): boolean => Math.hypot(ax - bx, az - bz) < 45;
const make = (seed = 6): Creators => new Creators(new GraphPaths(NAV.roads, POLICE.roadSampleSpacing, POLICE.roadCellSize), new Rng(seed), near);

describe('Ned Weller', () => {
  it('needs three stars, closes in, and sprays', () => {
    const c = make();
    for (let i = 0; i < 60 * 40; i++) {
      c.step(DT, still, 2);
      expect(c.ned.active).toBe(false);
    }
    let shots = 0;
    for (let i = 0; i < 60 * 120; i++) if (c.step(DT, still, 3).sprayed) shots++;
    expect(shots).toBeGreaterThan(0);
  });
  it('comes a star sooner for a heavy bag', () => {
    const c = make();
    let came = false;
    for (let i = 0; i < 60 * 40 && !came; i++) came = c.step(DT, still, 2, true).arrived;
    expect(came).toBe(true);
  });
  it('never hits a boosting rider', () => {
    const c = make();
    for (let i = 0; i < 60 * 120; i++) expect(c.step(DT, { ...still, boosting: true }, 3).sprayed).not.toBe('hit');
  });
});

describe('the red mark', () => {
  it('lasts its time, widens police sight, shows on the HUD, and wears off', () => {
    const { g, run } = makeGame();
    g.mark = CREATORS.mark.time;
    run(0.1);
    expect(g.pips().join()).toMatch(/MARKED/);
    const marked = g.police.sightScale;
    run(CREATORS.mark.time);
    expect(g.mark).toBe(0);
    run(0.1);
    expect(marked).toBeCloseTo(g.police.sightScale * CREATORS.mark.sight, 5);
    expect(g.pips()).toEqual([]);
  });
  it('a car wash takes it off; a fountain does too, slowly', () => {
    const { g, bike, run } = makeGame();
    const wash = NAV.venues.find((v) => v.kind === 'wash')!;
    g.mark = 60;
    bike.to(wash.x, wash.z);
    expect(run(CREATORS.mark.washHold + 0.2, true).some((e) => e.type === 'washed')).toBe(true);
    expect(g.mark).toBe(0);
    const sq = NAV.places.find((p) => p.name === CREATORS.mark.fountain)!;
    g.mark = 60;
    bike.to(sq.x, sq.z);
    run(0.1, false);
    expect(run(CREATORS.mark.washHold + 0.2, true).some((e) => e.type === 'washed')).toBe(false);
    expect(run(CREATORS.mark.fountainHold, true).some((e) => e.type === 'washed')).toBe(true);
  });
  it('running Ned over adds heat', () => {
    const { g, bike } = makeGame();
    addHeat(g.wanted, 95);
    Object.assign(g.creators.ned, { active: true, x: bike.curr.x + 0.4, z: bike.curr.z, state: 'follow' });
    bike.motion.vx = 8;
    const heat = g.wanted.heat;
    g.step(DT, false);
    expect(g.events.some((e) => e.type === 'creator_down')).toBe(true);
    expect(g.wanted.heat).toBeGreaterThanOrEqual(heat + CREATORS.hitHeat - 0.5);
  });
});

describe('likeness rule', () => {
  it('is written down, and the locked names are the only ones used', () => {
    expect(readFileSync('CLAUDE.md', 'utf8')).toMatch(/Parody characters, not likenesses/);
    const all = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
    expect(all).toMatch(/Ned Weller/);
  });
});

describe('Pavement Watch is gone (FB-1226-4)', () => {
  it('from the game, the page and the voices', () => {
    const src = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
    expect(src + readFileSync('index.html', 'utf8')).not.toMatch(/riley|pavement watch/i);
    expect(readdirSync('public/assets/audio').filter((f) => f.includes('riley'))).toEqual([]);
  });
  it('and a save that had met Riley still loads', () => {
    const old = { ...newProfile(), cash: 320, metRiley: true };
    expect(repairProfile(old)).toEqual({ ...newProfile(), cash: 320 });
  });
});

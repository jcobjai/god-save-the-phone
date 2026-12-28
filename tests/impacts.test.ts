import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANSWER, CHEAP, MOTIF, TAG } from '../scripts/audio/motif';
import { CUES, midi } from '../scripts/audio/compose';
import { CRASH, Takes, crashTakes } from '../src/audio/crash';
import { AUDIO_FILES } from '../src/audio/files';
import { priorityOf, steal } from '../src/audio/mixer';
import { BAR, layerFade, layersFor, nextBar } from '../src/audio/wantedLayers';
import { IMPACT } from '../src/config';
import { type ImpactProbe, Impacts, intensityOf, solidSurface, vehicleSurface } from '../src/sim/impacts';
import { streetSolids } from '../src/sim/streetSolids';
import { NAV } from './harness';

const probe = (o: Partial<ImpactProbe> = {}): ImpactProbe => ({ x: 0, y: 0, z: 0, speed: 8, lost: 0, edge: 0, shops: false, ...o });
const DT = 1 / 60;

describe('what was hit', () => {
  it('a bump, a light knock and a crash', () => {
    expect([1.9, 2, 6, 6.1].map(intensityOf)).toEqual([null, 'light', 'light', 'heavy']);
    expect(vehicleSurface('bus')).toBe('bus');
    expect(vehicleSurface('cab')).toBe('car');
    for (const s of streetSolids(NAV)) expect(solidSurface(s.kind), s.kind).not.toBe('default');
  });
  it('tells a post from a wall from a window, and the closures from all of them', () => {
    const solids = [{ x: 10, z: 0, radius: 0.2, kind: 'lamp' }];
    const one = (p: ImpactProbe): string[] => {
      const i = new Impacts({ props: [] }, solids);
      const heard: typeof i.out = [];
      for (let k = 0; k <= IMPACT.gather; k++) {
        i.step(DT, k === 0 ? p : { ...p, lost: 0, edge: 0 });
        heard.push(...i.out);
      }
      return heard.map((q) => `${q.surface} ${q.intensity}`);
    };
    expect(one(probe({ x: 9.4, lost: 7 }))).toEqual(['lamp heavy']);
    expect(one(probe({ x: 0, lost: 3 }))).toEqual(['wall light']);
    expect(one(probe({ x: 0, lost: 9, shops: true }))).toEqual(['glass heavy']);
    expect(one(probe({ x: 0, lost: 9, edge: 9 }))).toEqual(['barrier heavy']);
    expect(one(probe({ lost: 1 }))).toEqual([]);
  });
  it('bins, bollards and boards are heard, once, and cost a little speed', () => {
    const i = new Impacts({ props: [{ type: 'bin', x: 1, z: 0 }, { type: 'bollard', x: 30, z: 0 }, { type: 'tree', x: 0, z: 0 }] }, []);
    i.step(DT, probe({ x: 0.8, speed: 8 }));
    expect(i.out).toEqual([{ surface: 'bin', intensity: 'heavy', speed: 8 }]);
    expect(i.keep).toBeLessThan(1);
    i.step(DT, probe({ x: 0.9, speed: 8 }));
    expect(i.out).toEqual([]);
    expect(i.keep).toBe(1);
    i.step(DT, probe({ x: 30, speed: 4 }));
    expect(i.out[0]).toMatchObject({ surface: 'bollard', intensity: 'light' });
    i.step(DT, probe({ x: 30, speed: 1 }));
    expect(i.out).toEqual([]);
  });
  it('adds up a blow that the physics spreads over a few ticks', () => {
    const i = new Impacts({ props: [] }, []);
    const heard: string[] = [];
    for (const lost of [3, 2.5, 2, 0, 0, 0]) {
      i.step(DT, probe({ lost }));
      heard.push(...i.out.map((q) => `${q.surface} ${q.intensity}`));
    }
    expect(heard).toEqual(['wall heavy']);
  });
  it('waits 150 ms before the same kind again, but not for another', () => {
    const i = new Impacts({ props: [] }, []);
    i.hit('wall', 7);
    i.hit('wall', 7);
    expect(i.out.length).toBe(1);
    i.hit('car', 7);
    expect(i.out.length).toBe(2);
    for (let t = 0; t <= IMPACT.cooldown; t += DT) i.step(DT, probe());
    i.hit('wall', 7);
    expect(i.out.length).toBe(1);
  });
  it('kerbs, and runs of three and five', () => {
    const i = new Impacts({ props: [] }, []);
    i.step(DT, probe({ y: 0.14 }));
    expect(i.out[0]?.surface).toBe('kerb');
    let got: (number | null)[] = [];
    for (const s of ['car', 'wall', 'bin', 'lamp', 'ped'] as const) {
      i.hit(s, 8);
      got.push(i.flourish);
      i.flourish = null;
    }
    expect(got).toEqual([null, null, 3, null, 5]);
    got = [];
    const slow = new Impacts({ props: [] }, []);
    for (const s of ['car', 'wall', 'bin'] as const) {
      slow.hit(s, 8);
      got.push(slow.flourish);
      for (let t = 0; t < 3; t += DT) slow.step(DT, probe());
    }
    expect(got).toEqual([null, null, null]);
  });
});

describe('which recording', () => {
  it('car, person, lamp post, wall, bin and bollard share nothing', () => {
    const sets = (['car', 'ped', 'lamp', 'wall', 'bin', 'bollard', 'glass', 'phonebox', 'tree', 'barrier'] as const).map((s) => new Set([...crashTakes(s, 'light'), ...crashTakes(s, 'heavy')]));
    for (let a = 0; a < sets.length; a++) for (let b = a + 1; b < sets.length; b++) for (const n of sets[a]!) expect(sets[b]!.has(n), n).toBe(false);
  });
  it('every take exists, untagged things fall back to the old hit, and nothing plays twice running', () => {
    for (const kinds of Object.values(CRASH)) for (const list of Object.values(kinds)) for (const n of list) expect(AUDIO_FILES[n], n).toBeDefined();
    expect(crashTakes('default', 'light')).toEqual(['hit']);
    expect(crashTakes('kerb', 'heavy')).toEqual(CRASH.kerb.light);
    const t = new Takes();
    for (const list of [['a', 'b'], ['a', 'b', 'c']]) {
      let was = '';
      for (let i = 0; i < 60; i++) {
        const n = t.next(list.join(), list);
        expect(n.name).not.toBe(was);
        expect(Math.abs(n.rate - 1)).toBeLessThanOrEqual(0.04);
        expect(Math.abs(20 * Math.log10(n.volume))).toBeLessThanOrEqual(1.5001);
        was = n.name;
      }
    }
  });
  it('when there is too much going on, light knocks give way first', () => {
    expect(priorityOf('x_bin_heavy_a')).toBeGreaterThan(priorityOf('click'));
    expect(priorityOf('x_bin_light_a')).toBeLessThan(priorityOf('click'));
    expect(steal([3, 1, 2, 1], 3)).toBe(1);
    expect(steal([3, 3], 1)).toBe(-1);
  });
});

describe('Long Live the Phone', () => {
  it('is the tune that was written', () => {
    expect(MOTIF.map((n) => n.pitch)).toEqual([57, 62, 64, 66, 72, 71, 69]);
    expect(MOTIF.map((n) => n.len)).toEqual([0.5, 1, 0.5, 0.5, 1.5, 0.5, 2]);
    // The slip of the hand: a tritone up to PHONE.
    expect(MOTIF[4]!.pitch - MOTIF[3]!.pitch).toBe(6);
    expect(ANSWER.map((n) => n.pitch)).toEqual([69, 67, 66, 64, 62]);
    expect(TAG.map((n) => n.pitch)).toEqual([66, 72, 71, 69]);
    expect(CHEAP.filter((n, i) => n.pitch !== MOTIF[i]!.pitch).map((n) => n.pitch)).toEqual([73]);
  });
  it('is in every sting that is meant to quote it, and they are all in the game', () => {
    const steps = (p: readonly number[]): string => p.slice(1).map((v, i) => v - p[i]!).join();
    const tag = steps(TAG.map((n) => n.pitch));
    for (const [name, cue] of Object.entries(CUES)) {
      if (!name.startsWith('stg_') || ['stg_poor', 'stg_combo3', 'stg_combo5', 'stg_bong', 'stg_stash', 'stg_nicked', 'stg_ring_cheap'].includes(name)) continue;
      expect(cue.parts.some((p) => steps(p.notes.map((n) => n.pitch)).includes(tag)), name).toBe(true);
    }
    for (const n of Object.keys(AUDIO_FILES)) if (n.startsWith('stg_')) expect(CUES[n], n).toBeDefined();
  });
  it('writes MIDI a player would accept', () => {
    for (const [name, cue] of Object.entries(CUES)) {
      const m = midi(cue);
      expect(String.fromCharCode(...m.slice(0, 4)), name).toBe('MThd');
      for (const p of cue.parts) for (const n of p.notes) expect(n.pitch >= 0 && n.pitch < 128 && n.len > 0 && n.at >= 0, name).toBe(true);
      expect(cue.parts.filter((p) => p.program !== 'kit').length, name).toBeLessThan(16);
    }
  });
});

describe('wanted layers (draft)', () => {
  it('go tea room, kettle off, state occasion', () => {
    expect([0, 1, 3, 4, 5].map((s) => layersFor(s).map(Number).join(''))).toEqual(['0000', '1000', '1000', '1110', '1111']);
  });
  it('change on the bar', () => {
    expect(BAR).toBeCloseTo(1.875, 9);
    expect(BAR * 16).toBe(30);
    expect(nextBar(10, 10)).toBe(10);
    expect(nextBar(10.01, 10)).toBeCloseTo(11.875, 9);
    expect(nextBar(10 + BAR * 160, 10)).toBeCloseTo(10 + BAR * 160, 6);
    expect(layerFade(10.5, 10, true)).toEqual({ at: 10 + BAR, seconds: BAR });
    expect(layerFade(10.5, 10, false).seconds).toBe(BAR * 2);
    for (const s of ['L1', 'L2', 'L3', 'L4']) expect(CUES[`mus_wanted_${s}`]!.exact).toBe(30);
  });
});

describe('the manifest', () => {
  it('has every sound, and says where it came from', () => {
    const m = JSON.parse(readFileSync('public/assets/audio/audio-manifest.json', 'utf8')) as { entries: { id: string; source: string; licenceNote: string }[] };
    expect(m.entries.map((e) => e.id).sort()).toEqual(Object.keys(AUDIO_FILES).sort());
    for (const e of m.entries) expect(e.source && e.licenceNote, e.id).toBeTruthy();
  });
});

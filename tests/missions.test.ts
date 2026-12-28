import { describe, expect, it } from 'vitest';
import { AUDIO, VERSUS } from '../src/config';
import { encodeWav, synthesize } from '../src/audio/synth';
import { MISSIONS, PROGRAMMES, type MissionContext, startMission, tickMission } from '../src/sim/missions';

const DT = 1 / 60;
const ctx = (over: Partial<MissionContext> = {}): MissionContext => ({ phonesSnatched: 0, phonesHeld: 0, stars: 0, busts: 0, ...over });
const run = (r: ReturnType<typeof startMission>, seconds: number, c: MissionContext): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) tickMission(r, DT, c);
};

describe('missions', () => {
  it('gives every programme its own name', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
  });

  it('free roam never ends, even after a bust', () => {
    const r = startMission('free');
    run(r, 600, ctx({ busts: 3, phonesSnatched: 50 }));
    expect(r.status).toBe('active');
  });

  it('is three modes: the tutorial, Free Roam and Versus (D-041)', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(['tutorial', 'free', 'versus']);
    // And so what comes next after each.
    expect(PROGRAMMES.map((m) => m.id)).toEqual(['free', 'versus']);
  });

  it('versus: the clock runs, and the match alone decides', () => {
    const r = startMission('versus');
    expect(r.timeLeft).toBe(VERSUS.time);
    run(r, VERSUS.time + 1, ctx({ busts: 1 }));
    expect(r.status).toBe('active');
    expect(r.timeLeft).toBeLessThan(0);
    r.status = 'won';
    const { time } = r;
    run(r, 5, ctx());
    expect(r.time).toBe(time);
  });
});

describe('synth', () => {
  it('writes a valid mono 16-bit WAV', () => {
    const pcm = synthesize('snatch');
    const wav = encodeWav(pcm);
    const view = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(AUDIO.sampleRate);
    expect(view.getUint32(40, true)).toBe(pcm.length * 2);
    expect(wav.length).toBe(44 + pcm.length * 2);
  });

  it('every sound is audible, bounded and deterministic', () => {
    for (const name of ['engine', 'siren', 'snatch', 'combo', 'shout', 'fumble', 'hit', 'wanted', 'busted', 'escaped', 'bank', 'win', 'click'] as const) {
      const a = synthesize(name);
      let peak = 0;
      for (const v of a) peak = Math.max(peak, Math.abs(v));
      expect(peak, name).toBeGreaterThan(0.05);
      expect(peak, name).toBeLessThanOrEqual(1);
      expect(Array.from(synthesize(name).slice(0, 200)), name).toEqual(Array.from(a.slice(0, 200)));
    }
  });
});

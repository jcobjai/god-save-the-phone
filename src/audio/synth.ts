import { AUDIO } from '../config';
import { Rng } from '../core/rng';

/**
 * Tiny offline synth: every sound in the game is generated here at start-up as mono PCM
 * and wrapped in a WAV container. No sound files, so nothing to license.
 */
const SR = AUDIO.sampleRate;
const TAU = Math.PI * 2;

type Wave = 'sine' | 'square' | 'saw' | 'tri' | 'noise';

function osc(wave: Wave, phase: number, rng: Rng): number {
  const p = phase - Math.floor(phase);
  switch (wave) {
    case 'sine':
      return Math.sin(p * TAU);
    case 'square':
      return p < 0.5 ? 1 : -1;
    case 'saw':
      return p * 2 - 1;
    case 'tri':
      return 1 - 4 * Math.abs(p - 0.5);
    case 'noise':
      return rng.next() * 2 - 1;
  }
}

interface Note {
  /** Start time and length (s). */
  at: number;
  len: number;
  /** Frequency at the start and end of the note (Hz). */
  f0: number;
  f1?: number;
  wave: Wave;
  gain: number;
  /** Attack time (s); the rest of the note decays exponentially at `decay` per second. */
  attack?: number;
  decay?: number;
}

/** Mix a list of notes into a buffer of `seconds`. */
function render(seconds: number, notes: Note[], seed: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR));
  const rng = new Rng(seed);
  for (const n of notes) {
    const start = Math.round(n.at * SR);
    const count = Math.round(n.len * SR);
    const attack = n.attack ?? 0.004;
    const decay = n.decay ?? 3 / n.len;
    let phase = 0;
    for (let i = 0; i < count && start + i < out.length; i++) {
      const t = i / SR;
      const k = i / count;
      const f = n.f0 + ((n.f1 ?? n.f0) - n.f0) * k;
      phase += f / SR;
      const env = Math.min(1, t / attack) * Math.exp(-decay * t) * Math.min(1, (count - i) / (0.004 * SR));
      out[start + i]! += osc(n.wave, phase, rng) * env * n.gain;
    }
  }
  return out;
}

/** Soft clip and lo-fi quantise. */
function finish(buf: Float32Array, bits = 16): Float32Array {
  const levels = 2 ** (bits - 1);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.tanh(buf[i]! * 1.2);
    buf[i] = Math.round(v * levels) / levels;
  }
  return buf;
}

/** 16-bit mono WAV file bytes. */
export function encodeWav(samples: Float32Array, sampleRate: number = SR): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, s: string): void => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  return bytes;
}

const NOTE = (semitonesFromA4: number): number => 440 * 2 ** (semitonesFromA4 / 12);

export type SoundName =
  | 'engine'
  | 'siren'
  | 'snatch'
  | 'combo'
  | 'shout'
  | 'fumble'
  | 'hit'
  | 'wanted'
  | 'busted'
  | 'escaped'
  | 'bank'
  | 'win'
  | 'click'
  | 'radio'
  | 'heli'
  | 'puff'
  | 'cough'
  | 'smash'
  | 'kettle'
  | 'air_horn';

export const LOOPS: readonly SoundName[] = ['engine', 'siren', 'heli'];

/** A small two-stroke: saw + sub square with a rasp, cut to a whole number of cycles so it loops cleanly. */
function engine(): Float32Array {
  const seconds = 0.4;
  const out = new Float32Array(Math.round(seconds * SR));
  const rng = new Rng(21);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const pulse = 0.55 + 0.45 * Math.sin(t * TAU * 27.5); // firing pulse
    out[i] = (osc('saw', t * 55, rng) * 0.5 + osc('square', t * 27.5, rng) * 0.35 + (rng.next() * 2 - 1) * 0.12) * pulse * 0.7;
  }
  return finish(out, 10);
}

/** Two-tone wail, one second, loops. */
function siren(): Float32Array {
  const out = new Float32Array(SR);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const f = t < 0.5 ? 680 : 910;
    phase += f / SR;
    const edge = Math.min(1, (t % 0.5) / 0.01, (0.5 - (t % 0.5)) / 0.01);
    out[i] = (Math.sin(phase * TAU) * 0.6 + osc('square', phase, new Rng(1)) * 0.15) * edge * 0.6;
  }
  return finish(out, 10);
}

/** Render one named sound to mono PCM. */
export function synthesize(name: SoundName): Float32Array {
  switch (name) {
    case 'engine':
      return engine();
    case 'siren':
      return siren();
    case 'snatch':
      return finish(render(0.16, [{ at: 0, len: 0.15, f0: 520, f1: 1500, wave: 'square', gain: 0.45, decay: 12 }], 1));
    case 'combo':
      return finish(render(0.36, [0, 4, 7].map((semi, i) => ({ at: i * 0.07, len: 0.2, f0: NOTE(semi + 12), wave: 'square' as Wave, gain: 0.3, decay: 12 })), 2));
    case 'shout':
      // "OI!": a nasal saw that drops, with a breathy onset. Stylised, not a voice sample.
      return finish(
        render(0.34, [
          { at: 0, len: 0.07, f0: 1, wave: 'noise', gain: 0.25, decay: 30 },
          { at: 0.02, len: 0.14, f0: 330, f1: 420, wave: 'saw', gain: 0.4, decay: 6 },
          { at: 0.15, len: 0.18, f0: 430, f1: 250, wave: 'saw', gain: 0.4, decay: 9 },
          { at: 0.02, len: 0.3, f0: 880, f1: 700, wave: 'tri', gain: 0.12, decay: 8 },
        ], 3),
        10,
      );
    case 'fumble':
      return finish(render(0.26, [{ at: 0, len: 0.25, f0: 170, f1: 80, wave: 'square', gain: 0.4, decay: 8 }], 4));
    case 'hit':
      return finish(render(0.2, [{ at: 0, len: 0.18, f0: 1, wave: 'noise', gain: 0.6, decay: 22 }, { at: 0, len: 0.16, f0: 120, f1: 50, wave: 'sine', gain: 0.7, decay: 16 }], 5));
    case 'wanted':
      return finish(render(0.5, [0, 1, 2, 3].map((i) => ({ at: i * 0.12, len: 0.11, f0: i % 2 ? 880 : 660, wave: 'square' as Wave, gain: 0.32, decay: 4 })), 6));
    case 'busted':
      return finish(render(1.0, [0, -3, -7, -12].map((semi, i) => ({ at: i * 0.2, len: i === 3 ? 0.4 : 0.19, f0: NOTE(semi), wave: 'saw' as Wave, gain: 0.34, decay: 4 })), 7));
    case 'escaped':
      return finish(render(0.5, [0, 5, 12].map((semi, i) => ({ at: i * 0.1, len: 0.25, f0: NOTE(semi), wave: 'tri' as Wave, gain: 0.4, decay: 8 })), 8));
    case 'bank':
      return finish(render(0.4, [{ at: 0, len: 0.1, f0: NOTE(14), wave: 'square', gain: 0.3, decay: 14 }, { at: 0.08, len: 0.3, f0: NOTE(19), wave: 'square', gain: 0.3, decay: 9 }], 9));
    case 'win':
      return finish(render(1.1, [0, 4, 7, 12, 16].map((semi, i) => ({ at: i * 0.13, len: i === 4 ? 0.5 : 0.2, f0: NOTE(semi), wave: 'square' as Wave, gain: 0.28, decay: 5 })), 10));
    case 'radio':
      // Squelch, a garble, squelch.
      return finish(render(0.3, [{ at: 0, len: 0.05, f0: 1, wave: 'noise', gain: 0.3, decay: 30 }, { at: 0.05, len: 0.07, f0: 300, f1: 420, wave: 'saw', gain: 0.18, decay: 10 }, { at: 0.13, len: 0.07, f0: 380, f1: 260, wave: 'saw', gain: 0.18, decay: 10 }, { at: 0.23, len: 0.06, f0: 1, wave: 'noise', gain: 0.3, decay: 40 }], 12), 8);
    case 'puff':
      return finish(render(0.6, [{ at: 0, len: 0.25, f0: 1, wave: 'noise', gain: 0.12, decay: 3 }, { at: 0.3, len: 0.3, f0: 1, wave: 'noise', gain: 0.2, decay: 8 }], 13));
    case 'smash':
      return finish(render(0.3, [{ at: 0, len: 0.2, f0: 1, wave: 'noise', gain: 0.5, decay: 20 }, { at: 0, len: 0.18, f0: 2400, f1: 900, wave: 'tri', gain: 0.25, decay: 18 }, { at: 0.06, len: 0.2, f0: 3100, f1: 1500, wave: 'tri', gain: 0.16, decay: 22 }], 15));
    case 'kettle': {
      // A short whistle that gives up.
      const out = new Float32Array(Math.round(0.9 * SR));
      let phase = 0;
      const rng = new Rng(44);
      for (let i = 0; i < out.length; i++) {
        const t = i / SR;
        phase += (1500 + 900 * Math.min(1, t * 2.4) - Math.max(0, t - 0.62) * 2600) / SR;
        const k = Math.min(1, t * 6) * Math.min(1, (0.9 - t) * 6);
        out[i] = (Math.sin(phase * TAU) * 0.34 + (rng.next() * 2 - 1) * 0.07) * k;
      }
      return finish(out, 12);
    }
    case 'air_horn':
      // Two reeds a fourth apart, all at once and no manners.
      return finish(render(0.7, [311, 415].flatMap((f0) => [{ at: 0, len: 0.68, f0, wave: 'saw' as Wave, gain: 0.3, decay: 1.2 }, { at: 0, len: 0.68, f0: f0 * 2.01, wave: 'square' as Wave, gain: 0.1, decay: 1.6 }]), 16), 10);
    case 'cough':
      return finish(render(0.4, [{ at: 0, len: 0.1, f0: 1, wave: 'noise', gain: 0.4, decay: 26 }, { at: 0.01, len: 0.1, f0: 190, f1: 120, wave: 'saw', gain: 0.3, decay: 18 }, { at: 0.17, len: 0.12, f0: 1, wave: 'noise', gain: 0.32, decay: 24 }, { at: 0.18, len: 0.12, f0: 170, f1: 100, wave: 'saw', gain: 0.26, decay: 16 }], 14), 10);
    case 'heli': {
      // Blade slap: four thumps a loop.
      const out = new Float32Array(Math.round(0.4 * SR));
      const rng = new Rng(31);
      for (let i = 0; i < out.length; i++) {
        const t = (i / SR) % 0.1;
        out[i] = (Math.sin(t * TAU * 62) * 0.8 + (rng.next() * 2 - 1) * 0.5) * Math.exp(-t * 26) * 0.9;
      }
      return finish(out, 10);
    }
    case 'click':
      return finish(render(0.05, [{ at: 0, len: 0.04, f0: 900, wave: 'square', gain: 0.25, decay: 60 }], 11));
  }
}

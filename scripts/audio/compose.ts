/**
 * Writes every note-based cue as a MIDI file in audio-src/midi (npm run audio:compose). No audio is made here: render.sh does that.
 * The wanted layers and the Elgar cue are drafts for listening (playtest/music), not played by the game: Leo kept the choir.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { SONGS, SONG_CUES, stretched } from './songs';
import { ANSWER, BELL, CHEAP, MOTIF, type Note, TAG, line, minor, shift } from './motif';

export interface Part {
  /** General MIDI program, or 'kit'. */
  program: number | 'kit';
  notes: readonly Note[];
  /** 0..127 each. */
  volume?: number;
  pan?: number;
  reverb?: number;
  /** Cents, for a cheap bell. */
  detune?: number;
}
export interface Cue {
  bpm: number;
  parts: Part[];
  /** Exact length of the finished file in seconds (looping stems). */
  exact?: number;
}

const GM = { harpsichord: 6, celesta: 8, glock: 9, musicBox: 10, vibes: 11, marimba: 12, bells: 14, pizz: 45, timpani: 47, strings: 48, choir: 52, violin: 40, viola: 41, cello: 42, trumpet: 56, trombone: 57, tuba: 58, horn: 60, brass: 61, bassoon: 70, piccolo: 72, square: 80, synthBass: 38, tinkle: 112, snare: 0 } as const;
const K = { snare: 38, bass: 36, crash: 49, triangle: 81, closed: 42, side: 37, rim: 37, clap: 39 } as const;

/** Finished level (dB rms), and how loud the band is against the choir. */
const LEVEL: Record<string, number> = { m_title: -19, m_cruise: -20, m_chase: -19, m_frantic: -18.5, busted: -18, win: -17, escaped: -19 };
const BAND: Record<string, number> = { m_title: 0.75, m_cruise: 0.95, m_chase: 0.9, m_frantic: 0.9, busted: 0.6, win: 0.8, escaped: 0.6 };

const PPQ = 480;
const vlq = (n: number): number[] => {
  const out = [n & 0x7f];
  for (let v = n >> 7; v > 0; v >>= 7) out.unshift((v & 0x7f) | 0x80);
  return out;
};
function track(events: readonly { t: number; b: number[] }[]): number[] {
  const body: number[] = [];
  let last = 0;
  // At the same tick, offs come before ons, or a repeated note cuts itself off.
  const order = [...events].sort((a, c) => a.t - c.t || (a.b[0]! & 0xf0) - (c.b[0]! & 0xf0));
  for (const e of order) {
    body.push(...vlq(e.t - last), ...e.b);
    last = e.t;
  }
  body.push(0, 0xff, 0x2f, 0);
  const n = body.length;
  return [0x4d, 0x54, 0x72, 0x6b, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255, ...body];
}
export function midi(cue: Cue): Uint8Array {
  const us = Math.round(60e6 / cue.bpm);
  const tracks = [track([{ t: 0, b: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] }])];
  let channel = 0;
  for (const p of cue.parts) {
    const ch = p.program === 'kit' ? 9 : channel === 9 ? ++channel : channel;
    if (p.program !== 'kit') channel++;
    const ev: { t: number; b: number[] }[] = [];
    if (p.program !== 'kit') ev.push({ t: 0, b: [0xc0 | ch, p.program] });
    ev.push({ t: 0, b: [0xb0 | ch, 7, p.volume ?? 100] }, { t: 0, b: [0xb0 | ch, 10, p.pan ?? 64] }, { t: 0, b: [0xb0 | ch, 91, p.reverb ?? 50] });
    if (p.detune) {
      const v = 8192 + Math.round((p.detune / 200) * 8192);
      ev.push({ t: 0, b: [0xe0 | ch, v & 127, v >> 7] });
    }
    for (const n of p.notes) {
      const on = Math.round(n.at * PPQ);
      ev.push({ t: on, b: [0x90 | ch, n.pitch, n.vel ?? 96] }, { t: Math.max(on + 1, Math.round((n.at + n.len) * PPQ) - 4), b: [0x80 | ch, n.pitch, 0] });
    }
    tracks.push(track(ev));
  }
  return Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks.length, PPQ >> 8, PPQ & 255, ...tracks.flat()]);
}

const at = (pitch: number, when: number, len: number, vel = 90): Note => ({ at: when, len, pitch, vel });
const chord = (pitches: readonly number[], when: number, len: number, vel = 80): Note[] => pitches.map((p) => at(p, when, len, vel));
const D = [50, 57, 62, 66], C = [48, 55, 60, 64], G = [43, 55, 59, 62], A7 = [45, 55, 61, 64], Bm = [47, 54, 59, 62];
const roll = (pitch: number, from: number, to: number, v0: number, v1: number, step = 0.125): Note[] => {
  const out: Note[] = [];
  for (let t = from; t < to; t += step) out.push(at(pitch, t, step, Math.round(v0 + ((v1 - v0) * (t - from)) / (to - from))));
  return out;
};
const full = [...MOTIF, ...shift(ANSWER, 8.5)];
/** A third below, in the key (the C stays over a C chord). */
const THIRD: Record<number, number> = { 57: 54, 62: 57, 64: 61, 66: 62, 72: 67, 71: 67, 69: 66, 67: 64 };
const thirds = (n: readonly Note[]): Note[] => n.map((q) => ({ ...q, pitch: THIRD[q.pitch] ?? q.pitch - 4, vel: Math.round((q.vel ?? 96) * 0.8) }));
const harmony: Note[] = [...chord(D, 0.5, 2, 70), ...chord(C, 2.5, 2, 76), ...chord(D, 4.5, 2, 70)];

export const CUES: Record<string, Cue> = {
  // --- the motif, five ways (drafts to hum along to)
  mot_trumpet: { bpm: 112, parts: [{ program: GM.trumpet, notes: full, reverb: 70 }] },
  mot_quartet: { bpm: 112, parts: [{ program: GM.violin, notes: shift(full, 0, 12), pan: 44 }, { program: GM.violin, notes: shift(thirds(full), 0, 12), pan: 56, volume: 84 }, { program: GM.viola, notes: harmony.filter((n) => n.pitch >= 55), pan: 76, volume: 80 }, { program: GM.cello, notes: harmony.filter((n) => n.pitch < 52), pan: 88 }] },
  mot_bells: { bpm: 96, parts: [{ program: GM.bells, notes: full, reverb: 100 }] },
  mot_musicbox: { bpm: 84, parts: [{ program: GM.musicBox, notes: shift(full, 0, 12) }] },
  mot_marimba: { bpm: 112, parts: [{ program: GM.marimba, notes: shift(MOTIF, 0, 12) }, { program: GM.glock, notes: shift(MOTIF, 0, 12, 0.6) }] },

  // --- stings
  stg_pause: { bpm: 70, parts: [{ program: GM.musicBox, notes: shift(MOTIF, 0, 12, 0.8), reverb: 90 }, { program: GM.glock, notes: [at(98, 5, 0.25, 46), at(93, 5.2, 0.25, 30)], reverb: 60 }] },
  stg_packed: { bpm: 100, parts: [{ program: GM.glock, notes: shift(TAG, 0, 24, 0.75), reverb: 40, volume: 110 }, { program: GM.tinkle, notes: [at(86, 2.6, 0.3, 60)] }] },
  stg_stash: {
    bpm: 132,
    // Change-ringing: rounds, then the motif's own notes in changes.
    parts: [{ program: GM.bells, notes: [...line(0, [[74, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [66, 0.5], [62, 0.5]]), ...line(3, [[72, 0.5], [74, 0.5], [69, 0.5], [71, 0.5], [62, 0.5], [66, 0.5]]), ...chord([62, 74], 6, 2, 100)], reverb: 110 }, { program: 'kit', notes: [at(K.side, 0, 0.1, 110), at(K.rim, 0.12, 0.1, 80)] }],
  },
  stg_clock: { bpm: 66, parts: [{ program: GM.bells, notes: shift(MOTIF, 0, -12, 0.9), reverb: 120 }] },
  stg_bong: { bpm: 40, parts: [{ program: GM.bells, notes: [at(38, 0, 4, 118), at(50, 0, 4, 60)], reverb: 127 }] },
  stg_shop: { bpm: 120, parts: [{ program: GM.vibes, notes: shift(TAG, 0, 12), detune: -38, reverb: 20 }, { program: GM.square, notes: shift(TAG, 0, 12, 0.35), detune: 30, reverb: 10, volume: 60 }] },
  stg_ring: { bpm: 112, parts: [{ program: GM.marimba, notes: [...shift(MOTIF, 0, 12), ...shift(MOTIF, 7, 12)] }, { program: GM.glock, notes: [...shift(MOTIF, 0, 12, 0.7), ...shift(MOTIF, 7, 12, 0.7)], reverb: 20 }] },
  stg_ring_cheap: { bpm: 112, parts: [{ program: GM.square, notes: [...shift(CHEAP, 0, 24), ...shift(CHEAP, 7, 24)], reverb: 0 }] },
  stg_start: { bpm: 112, parts: [{ program: GM.marimba, notes: shift(MOTIF, 0, 12) }, { program: GM.glock, notes: shift(MOTIF, 0, 12, 0.6) }, { program: GM.tinkle, notes: [at(98, 6.6, 0.2, 110), at(98, 6.95, 0.4, 118)], reverb: 60 }] },
  stg_poor: { bpm: 80, parts: [{ program: GM.bassoon, notes: [at(38, 0, 0.5, 100), at(37, 0.55, 1.2, 96)], reverb: 30 }] },
  stg_mission: {
    bpm: 120,
    parts: [{ program: GM.trumpet, notes: full, reverb: 70 }, { program: GM.trumpet, notes: thirds(full), reverb: 70, pan: 80 }, { program: GM.horn, notes: [...harmony, ...chord(G, 8.5, 1, 74), ...chord(A7, 9.5, 1, 78), ...chord(D, 10.5, 2, 90)], pan: 48 }, { program: GM.timpani, notes: [at(38, 0.5, 1, 110), at(45, 4.5, 1, 100), ...roll(45, 8.5, 10.5, 60, 118), at(38, 10.5, 2, 124)] }, { program: 'kit', notes: [at(K.crash, 10.5, 2, 110)] }],
  },
  stg_nicked: { bpm: 70, parts: [{ program: GM.tuba, notes: shift(minor(MOTIF), 0, -24), reverb: 60 }] },
  stg_combo3: { bpm: 120, parts: [{ program: GM.brass, notes: [...chord([62, 66, 69], 0, 0.4, 100), ...chord([62, 67, 71], 0.5, 1.5, 112)], reverb: 70 }, { program: GM.timpani, notes: [at(38, 0.5, 1.4, 118)] }] },
  // London Bridge Is Falling Down (traditional) on a music box.
  stg_combo5: { bpm: 126, parts: [{ program: GM.musicBox, notes: line(0, [[81, 1.5], [83, 0.5], [81, 1], [79, 1], [78, 1], [79, 1], [81, 2], [76, 1], [78, 1], [79, 2], [78, 1], [79, 1], [81, 2]]), reverb: 60 }] },
  ...Object.fromEntries([0, 2, 4, 5, 7].map((up, i) => [`stg_star${i + 1}`, { bpm: 132, parts: [{ program: GM.pizz, notes: [...shift(TAG, 0, up), ...shift(TAG, 0, up - 12, 0.8)], reverb: 60 }, { program: 'kit', notes: [at(K.snare, 0, 0.1, 70), at(K.snare, 1.5, 0.1, 80)], volume: 80 }] } satisfies Cue])),
  ...Object.fromEntries(([['bicycle', 0], ['scooter', 2], ['ebike', 4], ['motorbike', 7]] as const).map(([id, up]) => [
    `stg_ride_${id}`,
    { bpm: 126, parts: [{ program: GM.brass, notes: shift(MOTIF, 0, up), reverb: 60 }, { program: GM.strings, notes: shift(harmony, 0, up), volume: 84 }, { program: 'kit', notes: [at(K.bass, 0.5, 0.2, 100), at(K.snare, 2.5, 0.2, 80), at(K.bass, 4.5, 0.2, 100), at(K.crash, 4.5, 1, 90)] }] } satisfies Cue,
  ])),

  // --- drafts: the wanted layers (128 BPM, 16 bars, exactly 30 s)
  ...wanted(),
  ...SONG_CUES,
  // --- draft: Elgar, Pomp and Circumstance March No. 1 (1901), opening strain of the trio, with bells in front and the phone at the end.
  mus_title_elgar: elgar(),
};

function wanted(): Record<string, Cue> {
  const bars = 16;
  const prog = [D, D, C, D, G, D, A7, D, Bm, G, C, D, G, D, A7, D];
  const q = (b: number): number => b * 4;
  const vl: Note[] = [], v2: Note[] = [], va: Note[] = [], vc: Note[] = [], hp: Note[] = [], cup: Note[] = [];
  const timp: Note[] = [], kit: Note[] = [], sub: Note[] = [], low: Note[] = [], horns: Note[] = [], tpt: Note[] = [], cho: Note[] = [], fife: Note[] = [], cym: Note[] = [];
  for (let b = 0; b < bars; b++) {
    const c = prog[b]!;
    const t = q(b);
    vc.push(at(c[0]!, t, 0.4, 84), at(c[0]! + 12, t + 2, 0.4, 66));
    for (const o of [1, 3]) va.push(at(c[1]!, t + o, 0.3, 62), at(c[2]!, t + o, 0.3, 60));
    for (let e = 0; e < 8; e++) hp.push(at(c[[1, 2, 3, 2][e % 4]!]! + 12, t + e / 2, 0.4, 46));
    if (b % 4 === 0) cup.push(at(98, t, 0.3, 64), at(93, t + 0.06, 0.2, 40));
    timp.push(at(b % 2 ? 45 : 38, t, 0.8, 104), at(38, t + 2.5, 0.4, 78));
    if (b % 4 === 3) timp.push(...roll(45, t + 2, t + 4, 50, 112));
    for (let e = 0; e < 8; e++) kit.push(at(K.snare, t + e / 2, 0.1, e % 2 ? 46 : 70), ...(e % 4 === 3 ? [at(K.snare, t + e / 2 + 0.25, 0.1, 50)] : []));
    kit.push(at(K.bass, t, 0.2, 108), at(K.bass, t + 2, 0.2, 96));
    sub.push(at(c[0]! - 12, t, 1.8, 92), at(c[0]! - 12, t + 2, 1.6, 84));
    // Brass: the motif's first four notes, pumped.
    low.push(...line(t, [[c[0]! + 7 > 57 ? c[0]! - 5 : c[0]! + 7, 0.5, 96], [c[0]!, 1, 104], [c[0]! + 2, 0.5, 92], [c[0]! + (c === C || c === G || c === Bm ? 3 : 4), 1, 100]]));
    for (const e of [0.5, 1.5, 2.5, 3.5]) horns.push(...chord(c.slice(1), t + e, 0.3, 66));
  }
  for (const b of [0, 8]) {
    vl.push(...shift(full, q(b) + 3.5, 12, 0.8).map((n) => ({ ...n, len: n.len * 0.55 })));
    v2.push(...shift(thirds(full), q(b) + 3.5, 12, 0.7).map((n) => ({ ...n, len: n.len * 0.55 })));
    tpt.push(...shift(full, q(b) + 3.5), ...shift(full, q(b) + 3.5, 12, 0.7));
    cym.push(at(K.crash, q(b), 3, 110));
  }
  vl.push(...shift(TAG, q(6), 12, 0.7), ...shift(TAG, q(14), 12, 0.7));
  for (const b of [7, 15]) cho.push(...shift(MOTIF, q(b) - 4.5, 0, 1), ...shift(MOTIF, q(b) - 4.5, -12, 0.9));
  // The British Grenadiers (traditional), in D on a fife, bars 5 to 8 and 11 to 14 (counting from 1).
  const gren = line(0, [[74, 0.5], [78, 0.5], [76, 0.5], [78, 0.5], [79, 0.5], [81, 1], [79, 0.5], [78, 0.5], [76, 0.5], [74, 0.5], [78, 0.5], [76, 0.5], [73, 0.5], [74, 1]]);
  for (const b of [4, 10]) fife.push(...shift(gren, q(b), 0, 0.8), ...shift(gren, q(b) + 8, 0, 0.8));
  // Arne, Rule, Britannia! (1740): the first strain in the horns at bar 13.
  const rule = line(0, [[62, 1.5, 104], [64, 0.5, 100], [66, 0.5, 104], [64, 0.25, 96], [62, 0.25, 96], [69, 1, 110], [66, 1, 104], [67, 0.5, 100], [66, 0.5, 100], [64, 1, 104]]);
  const x = { exact: 30, bpm: 128 };
  return {
    mus_wanted_L1: { ...x, parts: [{ program: GM.violin, notes: vl, pan: 46, volume: 88 }, { program: GM.violin, notes: v2, pan: 58, volume: 78 }, { program: GM.pizz, notes: va, pan: 74, volume: 84 }, { program: GM.cello, notes: vc, pan: 84, volume: 90 }, { program: GM.harpsichord, notes: hp, volume: 64 }, { program: GM.glock, notes: cup, volume: 70 }] },
    mus_wanted_L2: { ...x, parts: [{ program: GM.timpani, notes: timp, volume: 104 }, { program: 'kit', notes: kit, volume: 84 }, { program: GM.synthBass, notes: sub, volume: 92, reverb: 0 }] },
    mus_wanted_L3: { ...x, parts: [{ program: GM.tuba, notes: shift(low, 0, -12), volume: 100 }, { program: GM.trombone, notes: low, volume: 92, pan: 78 }, { program: GM.horn, notes: horns, volume: 84, pan: 48 }] },
    mus_wanted_L4: { ...x, parts: [{ program: GM.trumpet, notes: tpt, volume: 96 }, { program: GM.choir, notes: cho, volume: 104, reverb: 110 }, { program: GM.piccolo, notes: fife, volume: 78, pan: 84 }, { program: GM.horn, notes: shift(rule, q(12)), volume: 100, pan: 44 }, { program: 'kit', notes: cym, volume: 90 }] },
  };
}

function elgar(): Cue {
  // The first strain of the trio as everybody sings it, eight bars, in D; the last two bars are a plain cadence of ours, not Elgar's.
  const strain = line(0, [[74, 2], [73, 0.5], [74, 0.5], [76, 1], [71, 2], [69, 2], [67, 2], [66, 0.5], [67, 0.5], [69, 1], [64, 4], [66, 2], [68, 0.5], [69, 0.5], [71, 1], [74, 2], [73, 2], [71, 2], [69, 1], [64, 1], [69, 4]]);
  const beats = 32;
  const cho = [D, D, G, D, G, D, A7, A7, D, [40, 56, 59, 64], G, A7, G, A7, D, D];
  const bells = 16;
  const tune = (o: number, up = 0, vel = 1): Note[] => shift(strain, bells + o, up, vel);
  const pad: Note[] = [], bass: Note[] = [], timp: Note[] = [];
  for (const rep of [0, beats]) cho.forEach((c, i) => {
    pad.push(...chord(c.slice(1), bells + rep + i * 2, 2, 58 + rep / 2));
    bass.push(at(c[0]!, bells + rep + i * 2, 1.9, 74 + rep / 2));
    if (rep && i % 2 === 0) timp.push(at(i % 4 ? 45 : 38, bells + rep + i * 2, 1, 84));
  });
  return {
    bpm: 84,
    parts: [
      { program: GM.bells, notes: [...shift(MOTIF, 0, 0, 0.9), ...shift(ANSWER, 8.5, 0, 0.8)], reverb: 120 },
      { program: GM.strings, notes: [...tune(0, -12, 0.85), ...tune(beats, 0), ...tune(beats, -12)], volume: 104, reverb: 80 },
      { program: GM.horn, notes: [...tune(0, -12, 0.7), ...tune(beats, -12, 0.9)], volume: 92, pan: 46 },
      { program: GM.trumpet, notes: tune(beats, 0, 0.9), volume: 88, pan: 80 },
      { program: GM.strings, notes: pad, volume: 78 },
      { program: GM.cello, notes: bass, volume: 96 },
      { program: GM.tuba, notes: bass.filter((n) => n.at >= bells + beats), volume: 80 },
      { program: GM.timpani, notes: timp, volume: 92 },
      // Somebody's phone.
      { program: GM.marimba, notes: shift(MOTIF, bells + beats * 2 + 0.5, 12), reverb: 0, volume: 110 },
      { program: GM.tinkle, notes: [{ ...BELL, at: bells + beats * 2 + 7.5, pitch: 98, vel: 112 }, { ...BELL, at: bells + beats * 2 + 7.9, pitch: 98, vel: 118 }], reverb: 60 },
    ],
  };
}

if (process.argv[1]?.endsWith('compose.ts')) {
  mkdirSync('audio-src/midi', { recursive: true });
  for (const [name, cue] of Object.entries(CUES)) writeFileSync(`audio-src/midi/${name}.mid`, midi(cue));
  // What the singers need: their notes in seconds.
  const songs = Object.fromEntries(
    Object.entries(SONGS).map(([name, song]) => {
      const beat = 60 / song.bpm;
      const names = [...new Set(song.order.map(([n]) => n))];
      return [name, { seconds: song.beats * beat, loop: name.startsWith('m_'), rms: LEVEL[name], band: BAND[name], order: song.order.map(([n, b]) => [n, b * beat]), sections: Object.fromEntries(names.map((n) => [n, stretched(song, n).map((q) => [q.at * beat, q.len * beat, q.pitch])])) }];
    }),
  );
  writeFileSync('audio-src/midi/songs.json', JSON.stringify(songs, null, 1));
  writeFileSync('audio-src/midi/exact.txt', Object.entries(CUES).filter(([, c]) => c.exact).map(([n, c]) => `${n} ${c.exact}`).join('\n') + '\n');
  console.log(`compose: ${Object.keys(CUES).length} cues`);
}

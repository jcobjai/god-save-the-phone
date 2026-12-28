/**
 * The royal choir, written as notes: our tunes to our own words (npm run audio:compose). The band is rendered from these; the words
 * are sung to these same notes by scripts/audio/sing.py and laid on top. Nothing here comes from an earlier generated track:
 * the hook is five notes up the scale because the brief said so, and the motif (motif.ts) runs under it.
 */
import type { Cue, Part } from './compose';
import { MOTIF, type Note, TAG, shift } from './motif';

const at = (pitch: number, when: number, len: number, vel = 90): Note => ({ at: when, len, pitch, vel });
const chordAt = (p: readonly number[], when: number, len: number, vel: number): Note[] => p.map((q) => at(q, when, len, vel));
type Row = readonly [pitch: number | null, len: number];
const sing = (rows: readonly Row[], start = 0): Note[] => {
  const out: Note[] = [];
  let t = start;
  for (const [p, l] of rows) {
    if (p !== null) out.push(at(p, t, l * 0.97, 100));
    t += l;
  }
  return out;
};
const D4 = 62, E4 = 64, FS4 = 66, G4 = 67, A4 = 69, B4 = 71, CS5 = 73, D5 = 74, E5 = 76, FS5 = 78, C5 = 72, F4 = 65, BB4 = 70, A3 = 57, CS4 = 61;

/** One sung section: the words, who sings, and the tune. `beats` long. */
export interface Section {
  words: string;
  who: string;
  beats: number;
  notes: Note[];
}
export interface Song {
  bpm: number;
  beats: number;
  /** Section name at a beat. */
  order: readonly (readonly [section: string, beat: number])[];
}

/** "Give it back! Give it back! Give it back to ME!" */
const HOOK: readonly Row[] = [[A4, 0.5], [A4, 0.5], [D5, 2], [null, 1], [B4, 0.5], [B4, 0.5], [E5, 2], [null, 1], [D4, 0.5], [E4, 0.5], [FS4, 1], [A4, 1], [D5, 4], [null, 1]];
const HOOKM: readonly Row[] = [[A4, 0.5], [A4, 0.5], [D5, 2], [null, 1], [BB4, 0.5], [BB4, 0.5], [E5, 2], [null, 1], [D4, 0.5], [E4, 0.5], [F4, 1], [A4, 1], [D5, 4], [null, 1]];

export const SECTIONS: Record<string, Section> = {
  hook: { who: 'full cathedral choir, enormous and triumphant', words: 'Give it back! Give it back! Give it back to me!', beats: 16, notes: sing(HOOK) },
  film: {
    who: 'a single boy treble, tender and pure',
    words: 'My phone, my phone, O where art thou gone? I was watching a film, and I left it on.',
    beats: 16,
    notes: sing([[FS4, 0.5], [A4, 1.5], [FS4, 0.5], [A4, 1.5], [B4, 0.5], [A4, 0.5], [G4, 0.5], [FS4, 0.5], [E4, 1.5], [null, 0.5], [E4, 0.5], [E4, 0.5], [FS4, 0.5], [G4, 0.5], [A4, 0.5], [B4, 1], [A4, 0.5], [G4, 0.5], [FS4, 0.5], [E4, 0.5], [D4, 2.5], [null, 0.5]].map(([p, l]) => [p, l] as Row)),
  },
  pay: {
    who: 'full cathedral choir in unison, proud',
    words: 'Twenty-four months I have left to pay, give it back to me!',
    beats: 16,
    notes: sing([[D5, 0.5], [CS5, 0.5], [B4, 1], [A4, 1], [G4, 0.5], [A4, 0.5], [B4, 1], [A4, 0.5], [A4, 2], [null, 0.5], [D4, 0.5], [E4, 0.5], [FS4, 1], [A4, 1], [D5, 4], [null, 1]]),
  },
  dog: {
    who: 'the men of the choir in unison, low and solemn',
    words: 'My mother’s number, my train fare home, four thousand photographs of my dog alone.',
    beats: 16,
    notes: sing([[A3, 0.5], [D4, 1], [CS4, 0.5], [D4, 0.5], [E4, 0.5], [FS4, 0.5], [E4, 1], [D4, 0.5], [E4, 2], [null, 1], [FS4, 0.5], [FS4, 0.5], [E4, 0.5], [D4, 0.5], [E4, 0.5], [FS4, 0.5], [G4, 0.5], [FS4, 0.5], [E4, 1], [CS4, 0.5], [D4, 2.5]].map(([p, l]) => [p, l] as Row)),
  },
  sweet: { who: 'boy trebles, sweet and polite', words: 'Give it back to me.', beats: 8, notes: sing([[D4, 0.5], [E4, 0.5], [FS4, 1], [A4, 1], [D5, 4], [null, 1]]) },
  sir: { who: 'boy trebles, extremely polite', words: 'Excuse me, sir. Excuse me, sir.', beats: 8, notes: sing([[FS4, 0.5], [A4, 0.5], [G4, 0.5], [FS4, 1.5], [null, 1], [FS4, 0.5], [B4, 0.5], [A4, 0.5], [FS4, 1.5], [null, 1]]) },
  logged: {
    who: 'full choir, urgent staccato chant, every word separate',
    words: 'We have logged it! We have logged it! Here’s your reference number! We have logged it! We have logged it! Has anyone a pen?',
    beats: 32,
    notes: [0, 16].flatMap((o) => sing([[D4, 1], [D4, 1], [F4, 1], [D4, 1], [D4, 1], [D4, 1], [F4, 1], [D4, 1], ...(o === 0 ? ([[A4, 1], [G4, 1], [F4, 0.5], [E4, 0.5], [F4, 1], [D4, 1], [null, 3]] as Row[]) : ([[A4, 1], [G4, 0.5], [F4, 0.5], [E4, 1], [A4, 3], [null, 2]] as Row[]))], o)),
  },
  forty: {
    who: 'full choir, urgent staccato chant, every word separate',
    words: 'Forty to sixty working minutes! Forty to sixty working minutes!',
    beats: 16,
    notes: [0, 8].flatMap((o) => sing([[A4, 0.5], [G4, 0.5], [F4, 1], [G4, 0.5], [F4, 0.5], [E4, 0.5], [F4, 0.5], [D4, 1], [E4, 1], [null, 2]], o)),
  },
  tea: {
    who: 'apocalyptic full choir, staccato chant like the end of the world',
    words: 'Tea! Is! Cancelled! Tea! Is! Cancelled! Put down the biscuit, put down the cup! Tea! Is! Cancelled! The helicopter is up!',
    beats: 32,
    notes: [...[0, 4, 16].flatMap((o) => sing([[D4, 1], [F4, 1], [A4, 1], [D4, 1]], o)), ...sing([[A4, 0.5], [BB4, 0.5], [A4, 0.5], [G4, 0.5], [F4, 1], [A4, 0.5], [BB4, 0.5], [A4, 1], [D5, 2]], 8), ...sing([[A4, 0.5], [D5, 0.5], [C5, 0.5], [BB4, 0.5], [A4, 1], [G4, 1], [A4, 4]], 20)],
  },
  dog2: {
    who: 'apocalyptic full choir, staccato chant like the end of the world',
    words: 'Tea! Is! Cancelled! Tea! Is! Cancelled! Release the dog, and hide the cake! Tea! Is! Cancelled!',
    beats: 24,
    notes: [...[0, 4, 16].flatMap((o) => sing([[D4, 1], [F4, 1], [A4, 1], [D4, 1]], o)), ...sing([[A4, 0.5], [BB4, 0.5], [A4, 1], [D5, 2], [A4, 0.5], [BB4, 0.5], [A4, 1], [D5, 2]], 8)],
  },
  nicked: { who: 'mournful full choir with a slow amen', words: 'You are nicked. Amen.', beats: 8, notes: sing([[F4, 1], [E4, 1], [D4, 2], [G4, 2], [F4, 2]]) },
  mine: { who: 'triumphant full choir', words: 'It is mine! It is mine! Amen!', beats: 8, notes: sing([[A4, 0.5], [A4, 0.5], [D5, 1], [B4, 0.5], [B4, 0.5], [E5, 1], [G4 + 12, 1.5], [FS5, 2.5]]) },
  amen: { who: 'boy trebles, sweet and relieved', words: 'Amen.', beats: 4, notes: sing([[B4, 1.5], [A4, 2.5]]) },
};

export const SONGS: Record<string, Song> = {
  m_title: { bpm: 84, beats: 100, order: [['hook', 0], ['film', 16], ['pay', 32], ['dog', 48], ['hook', 64], ['hook', 80]] },
  m_cruise: { bpm: 130, beats: 128, order: [['sweet', 16], ['sir', 48], ['sweet', 64], ['sir', 96], ['sweet', 112]] },
  m_chase: { bpm: 165, beats: 160, order: [['logged', 0], ['hookm', 32], ['forty', 64], ['hookm', 80], ['logged', 96], ['hookm', 128]] },
  m_frantic: { bpm: 174, beats: 128, order: [['tea', 0], ['hookm', 32], ['dog2', 64], ['hookm', 96]] },
  busted: { bpm: 76, beats: 8, order: [['nicked', 0]] },
  win: { bpm: 112, beats: 8, order: [['mine', 0]] },
  escaped: { bpm: 84, beats: 4, order: [['amen', 0]] },
};
// Lines are written by shape, not by when they come: put them in the order they are sung.
for (const sec of Object.values(SECTIONS)) sec.notes.sort((a, b) => a.at - b.at);
SECTIONS.hookm = { ...SECTIONS.hook!, notes: sing(HOOKM) };
/** Faster songs sing some sections over twice the beats, so the words can be heard. */
export const STRETCH: Record<string, number> = { 'm_cruise:sweet': 2, 'm_cruise:sir': 2, 'm_chase:hookm': 2, 'm_frantic:hookm': 2 };

const GM = { organ: 19, strings: 48, choir: 52, trumpet: 56, horn: 60, timpani: 47, bells: 14, harpsichord: 6, pizz: 45, cello: 42, synthBass: 38, brass: 61 } as const;
const K = { bass: 36, snare: 38, side: 37, closed: 42, open: 46, crash: 49, clap: 39, ride: 51 } as const;
const C: Record<string, readonly number[]> = { D: [38, 57, 62, 66], A: [45, 57, 61, 64], G: [43, 55, 59, 62], Bm: [47, 54, 59, 62], Em: [40, 55, 59, 64], C: [36, 55, 60, 64], Dm: [38, 57, 62, 65], Bb: [46, 53, 58, 62], Gm: [43, 55, 58, 62], F: [41, 53, 57, 60], Am: [45, 57, 60, 64] };
const prog = (names: string, beats: number): { c: readonly number[]; at: number; len: number }[] => names.split(' ').map((n, i) => ({ c: C[n]!, at: i * beats, len: beats }));
const pads = (p: ReturnType<typeof prog>, vel: number): Note[] => p.flatMap((q) => chordAt(q.c.slice(1), q.at, q.len * 0.98, vel));
const roots = (p: ReturnType<typeof prog>, vel: number, up = 0): Note[] => p.map((q) => at(q.c[0]! + up, q.at, q.len * 0.95, vel));
const tune = (song: Song, up = 0, vel = 1): Note[] => song.order.flatMap(([s, b]) => stretched(song, s).map((n) => ({ ...n, at: n.at + b, pitch: n.pitch + up, vel: Math.round((n.vel ?? 96) * vel) })));
const nameOf = (song: Song): string => Object.entries(SONGS).find(([, v]) => v === song)![0];
export function stretched(song: Song, section: string): Note[] {
  const k = STRETCH[`${nameOf(song)}:${section}`] ?? 1;
  return SECTIONS[section]!.notes.map((n) => ({ ...n, at: n.at * k, len: n.len * k }));
}

function title(): Cue {
  const s = SONGS.m_title!;
  const verse = 'D D G D Bm G D A';
  const p = prog(`${verse} D A G D Em A D D D Bm Em A G A D D D A D A Em A D D ${verse} ${verse} D D`, 2);
  const timp = [0, 4, 8, 12].flatMap((b) => [64, 80].map((o) => at(b % 8 ? 45 : 38, o + b, 1.2, 112)));
  const tr = [64, 80].flatMap((o) => [...shift(MOTIF, o + 3.5, 12, 0.7)]);
  return {
    bpm: s.bpm,
    parts: [
      { program: GM.organ, notes: [...pads(p, 62), ...roots(p, 78)], volume: 84, reverb: 90 },
      { program: GM.strings, notes: pads(p, 70), volume: 88, reverb: 70 },
      { program: GM.choir, notes: [...tune(s, 0, 0.7), ...pads(p, 46)], volume: 74, reverb: 110 },
      { program: GM.trumpet, notes: [...tr, ...chordAt([74, 78], 96, 4, 100)], volume: 88, pan: 78 },
      { program: GM.horn, notes: roots(p.filter((q) => q.at >= 64), 84, 12), volume: 80, pan: 46 },
      { program: GM.timpani, notes: [at(38, 0, 1.5, 110), at(45, 12, 1.5, 100), ...timp, at(38, 96, 3, 124)], volume: 100 },
      { program: GM.bells, notes: [...shift(TAG, 60, 0, 0.7), at(62, 96, 4, 80)], volume: 70, reverb: 120 },
      { program: 'kit', notes: [at(K.crash, 64, 3, 88), at(K.crash, 80, 3, 100), at(K.crash, 96, 3, 110)], volume: 80 },
    ],
  };
}

function cruise(): Cue {
  const s = SONGS.m_cruise!;
  const p = prog(Array(4).fill('D Bm G A D Bm Em A').join(' '), 4);
  const kit: Note[] = [], bass: Note[] = [], hp: Note[] = [], pz: Note[] = [];
  for (let b = 0; b < 32; b++) {
    const t = b * 4;
    const c = p[b]!.c;
    // Two-step: the kick skips the third beat, and the hats lean.
    kit.push(at(K.bass, t, 0.2, 112), at(K.bass, t + 2.58, 0.2, 96), at(K.snare, t + 1, 0.2, 96), at(K.snare, t + 3, 0.2, 100), at(K.side, t + 2.25, 0.1, 58), at(K.side, t + 3.58, 0.1, 50));
    for (let e = 0; e < 8; e++) kit.push(at(e % 4 === 3 ? K.open : K.closed, t + e / 2 + (e % 2 ? 0.08 : 0), 0.15, e % 2 ? 72 : 54));
    bass.push(at(c[0]!, t, 0.8, 108), at(c[0]!, t + 1.5, 0.35, 84), at(c[0]! + 12, t + 2.58, 0.5, 96), at(c[0]! + 7, t + 3.58, 0.3, 80));
    for (let e = 0; e < 4; e++) hp.push(at(c[1 + (e % 3)]! + 12, t + e + 0.5, 0.3, 66), at(c[1 + ((e + 1) % 3)]! + 12, t + e + 0.75, 0.2, 54));
    pz.push(at(c[2]! + 12, t + 0.5, 0.3, 80), at(c[3]! + 12, t + 1.5, 0.3, 80), at(c[2]! + 12, t + 2.5, 0.3, 74));
  }
  return {
    bpm: s.bpm,
    parts: [
      { program: GM.choir, notes: [...pads(p, 58), ...[0, 32, 64, 96].flatMap((o) => shift(MOTIF, o + 3.5, 12, 0.6).map((n) => ({ ...n, at: n.at })))], volume: 84, reverb: 100 },
      { program: GM.harpsichord, notes: hp, volume: 70, pan: 84 },
      { program: GM.pizz, notes: pz, volume: 84, pan: 44 },
      { program: GM.synthBass, notes: bass, volume: 100, reverb: 0 },
      { program: GM.choir, notes: tune(s, 12, 0.5), volume: 60, reverb: 90 },
      { program: 'kit', notes: kit, volume: 92, reverb: 10 },
    ],
  };
}

/** A fast break of our own, one bar of sixteenths: it is nobody's record. */
function breakbeat(bars: number, hard: boolean): Note[] {
  const out: Note[] = [];
  const A = [0, 1.5, 2.5], B = [0, 1.25, 2.75, 3.5];
  for (let b = 0; b < bars; b++) {
    const t = b * 4;
    for (const k of b % 2 ? B : A) out.push(at(K.bass, t + k, 0.2, 116));
    for (const k of b % 4 === 3 ? [1, 2.25, 3, 3.25, 3.75] : [1, 3]) out.push(at(K.snare, t + k, 0.2, 112));
    for (const k of [0.75, 1.75, 2.25, 3.75]) out.push(at(K.snare, t + k, 0.1, 44));
    for (let e = 0; e < 8; e++) out.push(at(hard && e % 2 === 0 ? K.ride : K.closed, t + e / 2, 0.1, e % 2 ? 60 : 78));
    if (b % 8 === 0) out.push(at(K.crash, t, 2, 104));
  }
  return out;
}
function fast(name: 'm_chase' | 'm_frantic'): Cue {
  const s = SONGS[name]!;
  const bars = s.beats / 4;
  const four = name === 'm_chase' ? 'Dm Dm Bb C' : 'Dm Bb Gm A';
  const p = prog(Array(Math.ceil(bars / 4)).fill(four).join(' '), 4).slice(0, bars);
  const reese: Note[] = [], tp: Note[] = [], tr: Note[] = [], org: Note[] = [];
  for (let b = 0; b < bars; b++) {
    const c = p[b]!.c;
    reese.push(at(c[0]!, b * 4, 1.4, 112), at(c[0]!, b * 4 + 1.5, 0.9, 96), at(c[0]! + (b % 2 ? 3 : 12), b * 4 + 2.5, 0.4, 92), at(c[0]!, b * 4 + 3, 0.9, 100));
    tp.push(at(b % 2 ? 45 : 38, b * 4, 0.8, 108), at(38, b * 4 + 2.5, 0.4, 88));
    for (const e of name === 'm_chase' ? [0, 1.5, 3] : [0, 0.5, 1.5, 2, 3, 3.5]) org.push(...chordAt(c.slice(1), b * 4 + e, 0.4, 72));
  }
  const hooks = s.order.filter(([x]) => x === 'hookm').map(([, b]) => b);
  for (const h of hooks) tr.push(...stretched(s, 'hookm').map((n) => ({ ...n, at: n.at + h, vel: 92 })));
  const bells = name === 'm_frantic' ? Array.from({ length: bars / 4 }, (_, i) => at(50, i * 16, 6, 104)) : [];
  const parts: Part[] = [
    { program: 'kit', notes: breakbeat(bars, name === 'm_frantic'), volume: 104, reverb: 10 },
    { program: GM.synthBass, notes: reese, volume: 108, reverb: 0 },
    { program: name === 'm_frantic' ? GM.organ : GM.strings, notes: org, volume: 78 },
    { program: GM.choir, notes: [...pads(p, 50), ...tune(s, 0, 0.75), ...tune(s, -12, 0.65)], volume: 92, reverb: 100 },
    { program: GM.trumpet, notes: tr, volume: 88, pan: 80 },
    { program: GM.timpani, notes: tp, volume: 96 },
    { program: GM.brass, notes: hooks.flatMap((h) => roots(p.filter((q) => q.at >= h && q.at < h + 32), 80, 12)), volume: 70, pan: 48 },
  ];
  if (bells.length) parts.push({ program: GM.bells, notes: bells, volume: 80, reverb: 110 });
  return { bpm: s.bpm, parts };
}
function sting(name: 'busted' | 'win' | 'escaped', chords: string, up: number): Cue {
  const s = SONGS[name]!;
  const p = prog(chords, 2);
  return {
    bpm: s.bpm,
    parts: [
      { program: GM.organ, notes: [...pads(p, 72), ...roots(p, 90)], volume: 92, reverb: 90 },
      { program: GM.choir, notes: [...tune(s, 0, 0.8), ...pads(p, 56)], volume: 84, reverb: 110 },
      ...(name === 'win' ? [{ program: GM.trumpet, notes: tune(s, up, 0.8), volume: 88 } as Part, { program: GM.timpani, notes: [at(38, 0, 1, 110), at(45, 2, 1, 110), at(38, 4, 3, 124)], volume: 100 } as Part] : []),
    ],
  };
}

export const SONG_CUES: Record<string, Cue> = {
  m_title: title(),
  m_cruise: { ...cruise() },
  m_chase: fast('m_chase'),
  m_frantic: fast('m_frantic'),
  busted: sting('busted', 'Dm Am Gm Dm', 0),
  win: sting('win', 'D Em A D', 0),
  escaped: sting('escaped', 'G D', 0),
};

/**
 * "Long Live the Phone" (AUDIO_DIRECTION.md section 1.1), written as notes. Times are in quarter notes; pitches are MIDI numbers.
 * Human-written and ours: every cue that quotes it is built from these four lists and nothing else.
 */
export interface Note {
  at: number;
  len: number;
  pitch: number;
  /** 0..127. */
  vel?: number;
}

const line = (start: number, rows: readonly (readonly [pitch: number | null, len: number, vel?: number])[]): Note[] => {
  const out: Note[] = [];
  let t = start;
  for (const [pitch, len, vel] of rows) {
    if (pitch !== null) out.push({ at: t, len, pitch, ...(vel === undefined ? {} : { vel }) });
    t += len;
  }
  return out;
};

const A3 = 57, D4 = 62, E4 = 64, FS4 = 66, G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74;

/** "Oi! give us yer PHONE, ma-ate". Starts on the pickup; bar 1 is half a beat later. */
export const MOTIF: readonly Note[] = line(0, [[A3, 0.5, 92], [D4, 1, 98], [E4, 0.5, 94], [FS4, 0.5, 98], [C5, 1.5, 122], [B4, 0.5, 100], [A4, 2, 98]]);
/** The answer, from its own start; the bell is D5 half a beat in, on the last note. */
export const ANSWER: readonly Note[] = line(0, [[A4, 0.5], [G4, 0.5], [FS4, 0.5], [E4, 0.5], [D4, 2]]);
export const BELL: Note = { at: 2, len: 0.5, pitch: D5 };
/** "...yer PHONE, ma-ate": the one-second version. */
export const TAG: readonly Note[] = line(0, [[FS4, 0.5, 100], [C5, 0.75, 122], [B4, 0.25, 100], [A4, 1, 104]]);
/** The knock-off phone gets one note wrong: C sharp, the sensible one. */
export const CHEAP: readonly Note[] = MOTIF.map((n) => (n.pitch === C5 ? { ...n, pitch: C5 + 1 } : n));

export const PICKUP = 0.5;
/** Pickup, two bars (the rest included), the answer. */
export const MOTIF_LENGTH = 8.5;
export const shift = (notes: readonly Note[], at: number, up = 0, vel = 1): Note[] => notes.map((n) => ({ ...n, at: n.at + at, pitch: n.pitch + up, vel: Math.min(127, Math.round((n.vel ?? 96) * vel)) }));
/** D minor: the third and sixth flattened. */
export const minor = (notes: readonly Note[]): Note[] => notes.map((n) => ({ ...n, pitch: n.pitch - ([6, 11].includes(n.pitch % 12) ? 1 : 0) }));
export { line };

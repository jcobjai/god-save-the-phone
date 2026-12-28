import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SECTIONS, SONGS, stretched } from '../scripts/audio/songs';
import { MOTIF } from '../scripts/audio/motif';

describe('the spare choir', () => {
  it('sings one syllable to a note, inside its bars, and never two notes at once', () => {
    const lines = readFileSync('scripts/audio/sing.py', 'utf8');
    for (const [name, s] of Object.entries(SECTIONS)) {
      const m = new RegExp(`    '${name}': \\('\\w+', '([^']+)'`).exec(lines);
      expect(m, name).not.toBeNull();
      expect(m![1]!.split(' ').length, name).toBe(s.notes.length);
      for (let i = 1; i < s.notes.length; i++) expect(s.notes[i]!.at, name).toBeGreaterThanOrEqual(s.notes[i - 1]!.at + s.notes[i - 1]!.len - 1e-6);
      const last = s.notes[s.notes.length - 1]!;
      expect(last.at + last.len, name).toBeLessThanOrEqual(s.beats + 1e-6);
    }
  });
  it('goes round in whole bars, with nobody singing over the join', () => {
    for (const [name, song] of Object.entries(SONGS)) {
      expect(song.beats % 4, name).toBe(0);
      for (const [sec, at] of song.order) for (const n of stretched(song, sec)) expect(at + n.at + n.len, `${name} ${sec}`).toBeLessThanOrEqual(song.beats + 1e-6);
    }
  });
  it('has its own hook, which is not the motif', () => {
    const climb = SECTIONS.sweet!.notes.map((n) => n.pitch);
    expect(climb).toEqual([62, 64, 66, 69, 74]);
    expect(climb.join()).not.toBe(MOTIF.slice(0, 5).map((n) => n.pitch).join());
  });
  it('is the spare: the one in the game says where it came from', () => {
    const m = JSON.parse(readFileSync('public/assets/audio/audio-manifest.json', 'utf8')) as { entries: { id: string; source: string; licenceNote: string }[] };
    for (const id of Object.keys(SONGS)) {
      const e = m.entries.find((x) => x.id === id)!;
      expect(e.source, id).toBe('higgsfield-elevenlabs-music');
      expect(e.licenceNote, id).toMatch(/CHECK BEFORE THE GAME EARNS MONEY/);
    }
    expect(readFileSync('src/ui/screens.ts', 'utf8')).toMatch(/ElevenLabs/);
  });
});

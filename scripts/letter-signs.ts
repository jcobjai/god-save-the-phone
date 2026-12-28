/**
 * Turns every name on a sign into outlines: `npm run letter-signs -- <folder with the typefaces>` writes `src/map/lettering.json`.
 * Needs a Mac with Xcode's tools (`scripts/lib/letters.swift`). The typefaces are those named in `FACES` (`src/map/signs.ts`), from
 * the `ofl` folder of github.com/google/fonts; they stay out of the repository. Afterwards re-bake both maps for the far boards.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type LetterData, madeFrom } from '../src/map/lettering';
import { FACES, SIGNS, signOf, wording } from '../src/map/signs';
import { GRAND_FASCIAS } from '../src/map/tiles';

const fonts = process.argv[2];
if (!fonts) throw new Error('Which folder has the typefaces? npm run letter-signs -- <folder>');
const missing = [...new Set(Object.values(FACES).map((f) => f.font))].filter((f) => !existsSync(join(fonts, f)));
if (missing.length) throw new Error(`Not in ${fonts}: ${missing.join(', ')}`);

const jobs = [...new Set([...Object.keys(SIGNS), ...GRAND_FASCIAS])].map((name) => {
  const { face } = signOf(name, 0, 0, true);
  const { font, weight, track, heavy, casing } = FACES[face];
  return { name, words: wording(name, casing), face, font, weight, track, heavy };
});
const dir = mkdtempSync(join(tmpdir(), 'letters-'));
try {
  writeFileSync(join(dir, 'in.json'), JSON.stringify(jobs));
  execFileSync('swift', [join(import.meta.dirname, 'lib/letters.swift'), fonts, join(dir, 'in.json'), join(dir, 'out.json')], { stdio: 'inherit' });
  const out = JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8')) as { glyphs: LetterData['glyphs']; names: { name: string; box: number[]; at: { glyph: string; x: number }[] }[] };
  const faceOf = new Map(jobs.map((j) => [j.name, j.face]));
  const sorted = <T>(o: Record<string, T>): [string, T][] => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));
  // A line a name and a line a letter, always in the same order, so that a change shows as what it is.
  const glyphs = sorted(out.glyphs).map(([f, g]) => `${JSON.stringify(f)}: {\n${sorted(g).map(([id, d]) => `${JSON.stringify(id)}: ${JSON.stringify(d)}`).join(',\n')}\n}`);
  const names = out.names.map((n) => {
    const face = faceOf.get(n.name)!;
    return `${JSON.stringify(n.name)}: ${JSON.stringify({ face, from: madeFrom(n.name, face), box: n.box, at: n.at.flatMap((a) => [Number(a.glyph), a.x]) })}`;
  });
  writeFileSync('src/map/lettering.json', `{"glyphs": {\n${glyphs.join(',\n')}\n},\n"names": {\n${names.join(',\n')}\n}}\n`);
  console.log(`${names.length} names, ${Object.values(out.glyphs).reduce((n, g) => n + Object.keys(g).length, 0)} letters`);
} finally {
  rmSync(dir, { recursive: true });
}

/**
 * GFX-MAP, step 266: the outlines of every name on a sign, made by `npm run letter-signs` from open-licence typefaces (ATTRIBUTION.md).
 * No machine needs the typefaces, and the board from far off (`scripts/lib/atlas.ts`) has the very letters of the one near by
 * (`src/slice/signPaint.ts`). In thousandths of an em, y down, the line the letters stand on at 0.
 */
import { GFX } from '../config';
import data from './lettering.json';
import { FACES, type FaceId, type Sign, wording } from './signs';

export type Box = readonly [left: number, top: number, right: number, bottom: number];
export interface Lettering {
  path: string;
  box: Box;
  /** What it was made from (`madeFrom`): it is out of date when that has changed. */
  from: string;
}
/** `glyphs`: by face, then by number; `at`: number and place along the line, by turns. */
export interface LetterData {
  glyphs: Record<string, Record<string, string>>;
  names: Record<string, { face: string; from: string; box: number[]; at: number[] }>;
}
const D = data as LetterData;

export const madeFrom = (name: string, face: FaceId): string => {
  const f = FACES[face];
  return [wording(name, f.casing), f.font, f.weight, f.track, f.heavy].join('|');
};

/** `d` moved `dx` along. */
const moved = (d: string, dx: number): string => d.replace(/(-?\d+) (-?\d+)/g, (_, x: string, y: string) => `${Number(x) + dx} ${y}`);

/** Null for a name that has none. */
export function lettering(name: string): Lettering | null {
  const n = Object.hasOwn(D.names, name) ? D.names[name]! : null;
  if (!n) return null;
  let path = '';
  for (let i = 0; i < n.at.length; i += 2) path += moved(D.glyphs[n.face]![n.at[i]!]!, n.at[i + 1]!);
  return { path, box: n.box as unknown as Box, from: n.from };
}

/** Where letters go: thousandths of an em times `k`, from (`x`, `y`); `long` by `tall` is what they cover, `size` an em. */
export interface Laid {
  k: number;
  x: number;
  y: number;
  long: number;
  tall: number;
  size: number;
}
/** Letters that cover `box`, in the middle of a board w by h: as big as their face is meant to be, or as fits. By what is seen, not by the line: a script hangs low. */
export function fitted(box: Box, sign: Sign, w: number, h: number): Laid {
  const P = GFX.signs;
  const room = sign.finish === 'rule' ? P.rule.room : 1;
  const [x0, y0, x1, y1] = box;
  const k = Math.min((FACES[sign.face].size * h * room) / 128 / 1000, (w * P.most) / (x1 - x0), (h * P.tall * room) / (y1 - y0));
  return { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k, long: (x1 - x0) * k, tall: (y1 - y0) * k, size: k * 1000 };
}
export function laid(name: string, sign: Sign, w: number, h: number): Laid | null {
  const l = lettering(name);
  return l && fitted(l.box, sign, w, h);
}

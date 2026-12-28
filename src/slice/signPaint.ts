import { GFX } from '../config';
import { type Laid, fitted, lettering } from '../map/lettering';
import { FACES, type Sign, wording } from '../map/signs';

const css = (c: number, a = 1): string => `rgba(${c >> 16}, ${(c >> 8) & 255}, ${c & 255}, ${a})`;
const toned = (c: number, k: number): number => [16, 8, 0].reduce((n, b) => n | (Math.min(255, Math.round(((c >> b) & 255) * k)) << b), 0);

/** A name nobody has made outlines of (none in the town: `tests/lettering.test.ts`) is written in whatever the machine has. */
function written(g: CanvasRenderingContext2D, words: string, sign: Sign, w: number, h: number): Laid {
  const f = FACES[sign.face];
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const font = (px: number): void => void (g.font = `${f.weight} ${px}px ${f.feet ? 'serif' : 'sans-serif'}`);
  font(100);
  const m = g.measureText(words);
  const at = fitted([-m.actualBoundingBoxLeft * 10, -m.actualBoundingBoxAscent * 10, m.actualBoundingBoxRight * 10, m.actualBoundingBoxDescent * 10], sign, w, h);
  font(at.size);
  return at;
}

/** Step 247: `name` on its board, w by h pixels, as `sign` says. Returns the share of the width that has letters on it (`signSheet`). */
export function paintSign(g: CanvasRenderingContext2D, w: number, h: number, name: string, sign: Sign): number {
  const P = GFX.signs;
  const f = FACES[sign.face];
  const words = wording(name, f.casing);
  // The same from side to side, so that its end can be drawn out along a wide shop.
  const board = g.createLinearGradient(0, 0, 0, h);
  board.addColorStop(0, css(toned(sign.board, 1.06)));
  board.addColorStop(1, css(toned(sign.board, 0.92)));
  g.fillStyle = board;
  g.fillRect(0, 0, w, h);
  if (sign.finish === 'rule') {
    g.fillStyle = css(sign.ink, 0.85);
    for (const y of [P.rule.in, h - P.rule.in - P.rule.thick]) g.fillRect(0, y, w, P.rule.thick);
  }
  const own = lettering(name);
  const at = own ? fitted(own.box, sign, w, h) : written(g, words, sign, w, h);
  const { size, long } = at;
  const top = (h - at.tall) / 2;
  const deep = Math.max(2, size * P.deep);
  const shape = own && new Path2D();
  if (own) shape!.addPath(new Path2D(own.path), new DOMMatrix([at.k, 0, 0, at.k, at.x, at.y]));
  const put = (dx: number, dy: number): void => {
    g.translate(dx, dy);
    if (shape) g.fill(shape);
    else g.fillText(words, at.x, at.y);
    g.translate(-dx, -dy);
  };
  if (sign.finish === 'shade') {
    g.fillStyle = css(0x000000, 0.45);
    put(deep * 0.7, deep);
  } else if (sign.finish === 'block' || sign.finish === 'gilt') {
    g.fillStyle = css(sign.under ?? toned(sign.board, 0.3));
    for (let i = Math.ceil(deep); i > 0; i--) put(i, i);
  }
  if (sign.finish === 'gilt') {
    const leaf = g.createLinearGradient(0, top, 0, top + at.tall);
    for (const [at, k] of [[0, 1.25], [0.4, 1], [0.58, 0.72], [0.74, 1.05], [1, 0.68]] as const) leaf.addColorStop(at, css(toned(sign.ink, k)));
    g.fillStyle = leaf;
  } else g.fillStyle = css(sign.ink);
  if (sign.finish === 'lit') {
    g.shadowColor = css(sign.ink, 0.9);
    g.shadowBlur = size * P.halo;
    put(0, 0);
    g.shadowBlur = 0;
    g.shadowColor = 'transparent';
    // The tube is paler than what it throws.
    g.fillStyle = css(toned(sign.ink, 1.25));
  }
  put(0, 0);
  return Math.min(1, (long + deep * 2) / w);
}

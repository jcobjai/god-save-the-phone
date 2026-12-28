import { GFX } from '../config';
import { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import type { Opening } from './facade';
import { mul } from './facade';
import { halo } from './flood';
import type { Building } from './front';
import type { Kit } from './kit';
import { windowBox } from './windowBox';

/** GFX-MAP, step 749: what the ground floor of an office has outside: its number on the canopy, a frame round the door, lamps on the piers, frosted dots across the glass, flowers. */
type P = readonly [number, number];
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, n = 7): P[] =>
  Array.from({ length: n + 1 }, (_, i): P => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });
/** The figures, as lines in a box 0.56 wide and 1 high. */
const WIDE = 0.56;
const FIGURES: readonly (readonly (readonly P[])[])[] = [
  [arc(0.28, 0.5, 0.28, 0.5, 0, 360, 14)],
  [[[0.1, 0.8], [0.32, 1], [0.32, 0]]],
  [[...arc(0.28, 0.72, 0.28, 0.28, 165, -35), [0, 0], [0.56, 0]]],
  [[...arc(0.27, 0.75, 0.25, 0.25, 150, -90)], [...arc(0.27, 0.25, 0.29, 0.25, 90, -150)]],
  [[[0.42, 0], [0.42, 1], [0, 0.3], [0.56, 0.3]]],
  [[[0.5, 1], [0.08, 1], [0.04, 0.55], ...arc(0.26, 0.31, 0.3, 0.31, 125, -150)]],
  [[[0.44, 1], [0.05, 0.45]], arc(0.28, 0.3, 0.28, 0.3, 0, 360, 12)],
  [[[0, 1], [0.56, 1], [0.18, 0]]],
  [arc(0.28, 0.76, 0.23, 0.24, 0, 360, 12), arc(0.28, 0.26, 0.28, 0.26, 0, 360, 12)],
  [[[0.12, 0], [0.51, 0.55]], arc(0.28, 0.7, 0.28, 0.3, 0, 360, 12)],
];

/** A number in metal rod, its middle at `x`, its foot at `y`, `h` m high. */
export function numerals(k: Kit, text: string, x: number, y: number, z: number, h: number, color: number): void {
  const step = (WIDE + 0.26) * h;
  const from = x - (step * text.length - 0.26 * h) / 2;
  [...text].forEach((c, i) => {
    for (const line of FIGURES[Number(c)]!)
      for (let j = 0; j + 1 < line.length; j++) {
        const [a, b] = [line[j]!, line[j + 1]!];
        k.rod('paint', [from + step * i + a[0] * h, y + a[1] * h, z], [from + step * i + b[0] * h, y + b[1] * h, z], h * 0.085, color, 5);
      }
  });
}

/** Round the openings `holes` of a ground floor `w` m long, the door in the one at `door`; `top`: where its wall ends. */
export function entrance(k: Kit, w: number, b: Building, holes: readonly Opening[], door: number, top: number, metal: number): void {
  const E = GFX.office.entrance;
  const r = new Rng(Math.floor(hash01(b.a[0] * 7 + b.b[1], b.a[1] * 7 - b.b[0]) * 0x7fffffff) + 749);
  const d = holes[door]!;
  const mid = d.x + d.w / 2;
  const head = d.y + d.h;
  const paint = E.frames[r.int(E.frames.length)]!;
  const number = String(1 + r.int(E.numbers));
  // A frame stood out from the wall round the way in.
  const t = 0.09;
  for (const s of [-1, 1]) k.box('gloss', mid + s * (d.w / 2 + t / 2), 0.12, 0.05, t, d.h + t, 0.14, paint, 0.006);
  k.box('gloss', mid, head, 0.05, d.w, t, 0.14, paint, 0.006);
  // The band over the glass: a line of metal at its foot, joints in the stone.
  k.box('paint', w / 2, head + 0.14, 0.012, w, 0.035, 0.03, metal);
  k.fine(() => {
    numerals(k, number, mid, E.canopy + 0.02, 0.5, E.figure, E.ink);
    for (const x of new Set(holes.flatMap((h) => [h.x, h.x + h.w]))) k.box('paint', x, head + 0.18, 0.001, 0.012, top - head - 0.2, 0.004, 0x3a3a38);
    // So that nobody walks into it: rows of frosted dots.
    for (const [i, h] of holes.entries()) {
      const parts: P[] = i === door ? [[h.x + 0.08, h.x + h.w / 2 - 0.12], [h.x + h.w / 2 + 0.12, h.x + h.w - 0.08]] : [[h.x + 0.07, h.x + h.w - 0.07]];
      for (const [p, q] of parts) {
        const n = Math.floor((q - p) / E.dots.each);
        for (const y of E.dots.rows) for (let j = 0; j < n; j++) {
          const [x, e] = [p + ((q - p) * (j + 0.5)) / n, E.dots.size / 2];
          k.poly('net', [[x, y - e, -0.1], [x + e, y, -0.1], [x, y + e, -0.1], [x - e, y, -0.1]], E.dots.color);
        }
      }
    }
  });
  // A lamp on the pier at each side, up and down the wall.
  for (const s of [-1, 1]) {
    const x = Math.min(w - 0.08, Math.max(0.08, mid + s * (d.w / 2 + E.lamp.beside)));
    k.box('iron', x, E.lamp.y, 0.05, 0.09, E.lamp.high, 0.1, 0x1b1d20, 0.008);
    for (const y of [E.lamp.y - 0.008, E.lamp.y + E.lamp.high]) k.box('lamp', x, y, 0.055, 0.065, 0.008, 0.07, 0xffe2b4);
    halo(k, x, E.lamp.y + E.lamp.high / 2, 0.05, w, top, holes);
  }
  if (b.heaped || b.close || r.next() > E.planted) return;
  // Troughs before the windows, clear of the door.
  const stone = E.troughs[r.int(E.troughs.length)]!;
  const plan = GFX.windowBox.plantings[r.int(GFX.windowBox.plantings.length)]!;
  holes.forEach((h, i) => {
    const long = Math.min(E.trough.long, h.w - 0.3);
    if (i === door || long < 0.6) return;
    const x = i < door ? h.x + long / 2 : h.x + h.w - long / 2;
    k.box('paint', x, 0, E.trough.out, long, E.trough.high, E.trough.deep, stone, 0.012);
    k.box('paint', x, 0, E.trough.out, long - 0.06, 0.04, E.trough.deep + 0.004, mul(stone, 0.4));
    windowBox(k, x, E.trough.high - GFX.windowBox.high + 0.01, E.trough.out, long - 0.08, r, plan);
  });
}

/**
 * GFX-MAP, step 445: what is drawn on the sheets over the flat-pack corner of Oxford Circus (`signature.ts`): how a
 * telephone is put together, and what becomes of it. Two pictures to a sheet, a step to a sheet. Main thread only.
 */
const INK = '#1d2a1f';
const MOSS = '#3f6a48';
const PALE = '#dbe5d0';
const PAPER = '#f6f3ea';
const CARD = '#cfa671';
const GLASS = '#8fc6d8';
const GILT = '#dcaa3c';
const RED = '#c0382c';
type G = CanvasRenderingContext2D;
type XY = readonly [number, number];

function shape(g: G, pts: readonly XY[], fill?: string, w = 1.6, shut = true): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (shut) g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (w) {
    g.lineWidth = w;
    g.stroke();
  }
}
const line = (g: G, pts: readonly XY[], w = 1.6): void => shape(g, pts, undefined, w, false);
function dot(g: G, x: number, y: number, r: number, fill: string, w = 1.6): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (w) {
    g.lineWidth = w;
    g.stroke();
  }
}
/** Somebody, standing at (x, y), `s` high; where the hands are, from the shoulder, in shares of that. */
function somebody(g: G, x: number, y: number, s: number, l: XY, r: XY, happy: boolean): void {
  const sh = y - s * 0.68;
  for (const e of [-1, 1]) line(g, [[x, y - s * 0.36], [x + e * s * 0.09, y]], s * 0.085);
  for (const [dx, dy] of [l, r]) line(g, [[x, sh], [x + dx * s, sh + dy * s]], s * 0.075);
  shape(g, [[x - s * 0.1, sh - s * 0.05], [x + s * 0.1, sh - s * 0.05], [x + s * 0.085, y - s * 0.32], [x - s * 0.085, y - s * 0.32]], MOSS, 1.4);
  dot(g, x, y - s * 0.87, s * 0.125, PAPER, 1.8);
  for (const e of [-1, 1]) dot(g, x + e * s * 0.045, y - s * 0.89, s * 0.013, INK, 0);
  g.beginPath();
  if (happy) g.arc(x, y - s * 0.865, s * 0.055, 0.2 * Math.PI, 0.8 * Math.PI);
  else g.arc(x, y - s * 0.785, s * 0.05, 1.2 * Math.PI, 1.8 * Math.PI);
  g.lineWidth = 1.2;
  g.stroke();
}
/** A telephone by its middle, turned by `a`. */
function phone(g: G, x: number, y: number, w: number, h: number, a = 0, cracked = false): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  shape(g, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], INK, 2.4);
  shape(g, [[-w * 0.4, -h * 0.4], [w * 0.4, -h * 0.4], [w * 0.4, h * 0.38], [-w * 0.4, h * 0.38]], GLASS, 0);
  shape(g, [[-w * 0.4, -h * 0.05], [w * 0.25, -h * 0.4], [w * 0.4, -h * 0.4], [w * 0.4, -h * 0.22], [-w * 0.4, h * 0.2]], '#b9dfe8', 0);
  if (cracked) line(g, [[w * 0.2, -h * 0.4], [-w * 0.05, -h * 0.12], [w * 0.15, 0], [-w * 0.2, h * 0.38]], 1.6);
  g.restore();
}
function crown(g: G, x: number, y: number, s: number): void {
  shape(g, [[x - s, y], [x + s, y], [x + s * 1.25, y - s * 1.1], [x + s * 0.5, y - s * 0.5], [x, y - s * 1.35], [x - s * 0.5, y - s * 0.5], [x - s * 1.25, y - s * 1.1]], GILT, 1.8);
}
function arrow(g: G, x0: number, y0: number, x1: number, y1: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const at = (d: number, e: number): XY => [x1 + Math.cos(a) * d - Math.sin(a) * e, y1 + Math.sin(a) * d + Math.cos(a) * e];
  const back: XY = [x0, y0];
  shape(g, [[back[0] - Math.sin(a) * 2, back[1] + Math.cos(a) * 2], at(-8, 2), at(-8, 6), at(0, 0), at(-8, -6), at(-8, -2), [back[0] + Math.sin(a) * 2, back[1] - Math.cos(a) * 2]], RED, 1.2);
}
function dashes(g: G, x: number, y0: number, y1: number): void {
  for (let y = y0; y < y1; y += 5) line(g, [[x, y], [x, Math.min(y1, y + 2.8)]], 1);
}
/** A flat thing seen from above at a slant, `t` thick, its middle at (x, y). */
function slab(g: G, x: number, y: number, a: number, b: number, t: number, top: string, side: string): void {
  shape(g, [[x - a, y], [x, y + b], [x, y + b + t], [x - a, y + t]], side);
  shape(g, [[x + a, y], [x, y + b], [x, y + b + t], [x + a, y + t]], side);
  shape(g, [[x - a, y], [x, y - b], [x + a, y], [x, y + b]], top);
}

/** The pictures, each on a square of 100. */
const PICTURES: readonly ((g: G) => void)[] = [
  // Out of the box it came in.
  (g) => {
    shape(g, [[22, 58], [50, 68], [50, 94], [22, 84]], CARD);
    shape(g, [[78, 58], [50, 68], [50, 94], [78, 84]], '#b98d58');
    shape(g, [[22, 58], [50, 48], [78, 58], [50, 68]], '#7a5834');
    phone(g, 50, 37, 21, 40, 0.12);
    shape(g, [[22, 58], [50, 68], [40, 77], [10, 66]], '#e0bb8a');
    shape(g, [[78, 58], [50, 68], [60, 77], [90, 66]], '#e0bb8a');
    arrow(g, 82, 46, 82, 16);
  },
  // Not as in the picture.
  (g) => {
    phone(g, 68, 54, 32, 70, 0.09);
    somebody(g, 26, 92, 58, [-0.14, 0.14], [0.17, -0.12], false);
    g.beginPath();
    g.arc(26, 15, 6, 1.1 * Math.PI, 2.4 * Math.PI);
    g.lineTo(26, 26);
    g.lineWidth = 3;
    g.stroke();
    dot(g, 26, 31, 2, INK, 0);
  },
  // What there is of it.
  (g) => {
    dashes(g, 50, 6, 94);
    slab(g, 50, 80, 30, 12, 5, '#4a5650', INK);
    slab(g, 50, 61, 26, 10, 5, '#a9c96a', MOSS);
    slab(g, 50, 43, 26, 10, 3, GILT, '#a87c24');
    slab(g, 50, 25, 30, 12, 3, GLASS, INK);
    dot(g, 50, 7, 3.4, '#b8bcc0');
    for (const [x, y] of [[88, 82], [88, 25]] as const) line(g, [[x - 6, y], [x + 4, y]], 1.4);
  },
  // Round and round.
  (g) => {
    dot(g, 42, 60, 25, '#b8bcc0', 2.4);
    shape(g, Array.from({ length: 6 }, (_, i): XY => [42 + Math.cos((i * Math.PI) / 3) * 11, 60 + Math.sin((i * Math.PI) / 3) * 11]), INK, 0);
    shape(g, [[37, 60], [37, 16], [88, 16], [88, 26], [47, 26], [47, 60]], MOSS, 2);
    g.beginPath();
    g.arc(42, 60, 33, 0.02 * Math.PI, 0.72 * Math.PI);
    g.lineWidth = 4;
    g.strokeStyle = RED;
    g.stroke();
    g.strokeStyle = INK;
    shape(g, [[69, 62], [82, 62], [75, 50]], RED, 1.2);
  },
  // Not alone.
  (g) => {
    somebody(g, 30, 90, 62, [-0.22, 0.2], [0.24, 0.06], false);
    phone(g, 66, 72, 22, 44, 1.15, true);
    line(g, [[10, 10], [90, 94]], 5);
    g.strokeStyle = RED;
    line(g, [[10, 10], [90, 94]], 3.4);
    line(g, [[90, 10], [10, 94]], 3.4);
    g.strokeStyle = INK;
  },
  // Two of you.
  (g) => {
    phone(g, 50, 50, 26, 52, 1.5708);
    somebody(g, 17, 93, 58, [0.13, 0.1], [0.2, -0.1], true);
    somebody(g, 83, 93, 58, [-0.13, 0.1], [-0.2, -0.1], true);
    shape(g, [[50, 26], [40, 15], [43, 8], [50, 13], [57, 8], [60, 15]], RED, 1.6);
  },
  // And there it is.
  (g) => {
    slab(g, 58, 88, 30, 7, 4, CARD, '#8d683c');
    phone(g, 58, 56, 32, 60);
    crown(g, 58, 24, 9);
    for (const a of [-2.7, -2.2, -0.95, -0.45]) line(g, [[58 + Math.cos(a) * 28, 44 + Math.sin(a) * 34], [58 + Math.cos(a) * 37, 44 + Math.sin(a) * 44]], 2);
    somebody(g, 20, 93, 50, [-0.18, -0.26], [0.2, -0.24], true);
  },
  // And there it goes. Begin again.
  (g) => {
    somebody(g, 17, 92, 46, [-0.16, -0.2], [0.26, -0.06], false);
    for (const x of [52, 84]) {
      dot(g, x, 80, 12, PAPER, 3);
      dot(g, x, 80, 1.8, INK, 0);
    }
    line(g, [[52, 80], [62, 62], [78, 62], [84, 80]], 3);
    line(g, [[62, 62], [69, 80], [78, 62], [80, 55]], 3);
    line(g, [[69, 78], [70, 62], [61, 57]], 4.6);
    shape(g, [[57, 59], [66, 59], [75, 38], [66, 34]], INK, 2);
    line(g, [[70, 41], [80, 54]], 4);
    line(g, [[68, 41], [55, 36]], 4);
    dot(g, 74, 28, 7, INK, 2);
    phone(g, 51, 30, 9, 17, -0.2);
    for (const y of [46, 58, 70]) line(g, [[30 + (y % 5), y], [42, y]], 1.6);
  },
];

/** How many sheets there are before they begin again. */
export const STEPS = PICTURES.length / 2;

/** The two pictures of sheet `n`, one over the other between its heading and its screws. */
export function flatPack(g: G, W: number, H: number, n: number): void {
  const i = ((n % STEPS) + STEPS) % STEPS;
  const [top, foot] = [H * 0.125, H * 0.85];
  const tall = (foot - top) / 2;
  const s = Math.min(W * 0.88, tall * 0.96);
  for (const e of [0, 1]) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.fillStyle = e === i % 2 ? PALE : '#ece2c4';
    g.fillRect(W * 0.06, top + e * tall + tall * 0.02, W * 0.88, tall * 0.96);
    g.translate((W - s) / 2, top + e * tall + (tall - s) / 2);
    g.scale(s / 100, s / 100);
    PICTURES[i * 2 + e]!(g);
    g.restore();
  }
}

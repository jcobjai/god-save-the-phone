import { LONDON } from '../../src/config';

/**
 * GFX-MAP, step 226: what is painted on the road to be read from the saddle: drawn in metres, stretched along the road so that it
 * looks right from low down. Our own drawing, stroke by stroke.
 */
type Pt = readonly [number, number];
export interface RoadSign {
  /** The piece of road it has (m), across and along, itself in the middle. */
  wide: number;
  long: number;
  /** How much longer than it is drawn it is laid, and how wide a stroke is (m). */
  stretch: number;
  stroke: number;
  lines: readonly (readonly Pt[])[];
}

/** Part of a circle, or of an oval `ry` high, from one bearing to another (turns, 0 to the right, anticlockwise). */
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): Pt[] =>
  Array.from({ length: 25 }, (_, i) => {
    const a = (from + ((to - from) * i) / 24) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });

const W = LONDON.busWord;
/** Half a letter's height, as drawn; and half its width. */
const [H, B] = [(W.long / 2 - 0.2) / W.stretch, W.letter / 2];
const at = (x: number, line: readonly Pt[]): Pt[] => line.map((p): Pt => [p[0] + x, p[1]]);
export const BUS_WORD: RoadSign = {
  wide: W.wide,
  long: W.long,
  stretch: W.stretch,
  stroke: W.stroke,
  lines: [
    at(-W.apart, [[0, H], [-B, H], [-B, -H], [0, -H], ...arc(0, -H / 2, B, H / 2, -0.25, 0.25), [-B, 0]]),
    at(-W.apart, [[0, H], ...arc(0, H / 2, B * 0.9, H / 2, 0.25, -0.25)]),
    [[-B, H], [-B, -H + B], ...arc(0, -H + B, B, B, 0.5, 1), [B, H]],
    at(W.apart, [...arc(0, H / 2, B, H / 2, 0.04, 0.75), ...arc(0, -H / 2, B, H / 2, 0.25, -0.46)]),
  ],
};

const C = LONDON.cycle;
/** The same for the bicycle: drawn about its bottom bracket, up the road from the wheels. */
const k = C.sign;
const b = (x: number, y: number): Pt => [x * k - C.edge / 2, (y - 0.16) * k];
const ring = (x: number): Pt[] => arc(0, 0, 0.29, 0.29, 0, 1).map(([u, v]) => b(u + x, v));
export const CYCLE_SIGN: RoadSign = {
  wide: C.width,
  long: LONDON.markingStep,
  stretch: C.stretch,
  stroke: C.stroke,
  lines: [
    ring(-0.4),
    ring(0.4),
    [b(0.4, 0), b(0.02, 0), b(-0.25, 0.44), b(0.16, 0.44), b(0.4, 0)],
    [b(0.02, 0), b(0.2, 0.58)],
    [b(0.09, 0.59), b(0.31, 0.59)],
    [b(-0.4, 0), b(-0.24, 0.6), b(-0.38, 0.66)],
  ],
};

/** How much paint there is at a place (0 to 1): `x` m to the right and `y` m further on from its middle, `soft` m of edge. */
export function paintAt(sign: RoadSign, x: number, y: number, soft = 0.01): number {
  const v = y / sign.stretch;
  let near = Infinity;
  for (const line of sign.lines)
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (v - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
      near = Math.min(near, Math.hypot(x - ax - dx * t, v - ay - dy * t));
    }
  return Math.max(0, Math.min(1, 0.5 + (sign.stroke / 2 - near) / soft));
}

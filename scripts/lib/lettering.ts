/**
 * Painted capitals: a stroked sans alphabet drawn from line and arc segments on a unit box (x right, y down), with an even
 * stroke and rounded ends. Original; not traced from any typeface.
 */
type Seg = readonly [number, number, number, number];
const line = (...p: number[]): Seg[] => {
  const out: Seg[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) out.push([p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!]);
  return out;
};
/** Elliptical arc, degrees clockwise from the top. */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Seg[] => {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) / 18));
  const at = (k: number): [number, number] => {
    const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
    return [cx + Math.sin(a) * rx, cy - Math.cos(a) * ry];
  };
  return Array.from({ length: n }, (_, k): Seg => [...at(k), ...at(k + 1)] as unknown as Seg);
};
/** Glyph: advance width (of a 1-high box) and strokes. */
const G: Record<string, { w: number; s: Seg[] }> = {
  A: { w: 0.72, s: [...line(0, 1, 0.36, 0, 0.72, 1), ...line(0.13, 0.66, 0.59, 0.66)] },
  B: { w: 0.62, s: [...line(0, 0, 0, 1), ...line(0, 0, 0.32, 0), ...arc(0.32, 0.24, 0.24, 0.24, 0, 180), ...line(0, 0.48, 0.34, 0.48), ...arc(0.34, 0.74, 0.28, 0.26, 0, 180), ...line(0, 1, 0.34, 1)] },
  C: { w: 0.7, s: arc(0.4, 0.5, 0.4, 0.5, 130, 410) },
  D: { w: 0.68, s: [...line(0, 0, 0, 1), ...line(0, 0, 0.24, 0), ...arc(0.24, 0.5, 0.44, 0.5, 0, 180), ...line(0, 1, 0.24, 1)] },
  E: { w: 0.54, s: [...line(0, 0, 0, 1), ...line(0, 0, 0.54, 0), ...line(0, 0.48, 0.46, 0.48), ...line(0, 1, 0.54, 1)] },
  F: { w: 0.52, s: [...line(0, 0, 0, 1), ...line(0, 0, 0.52, 0), ...line(0, 0.5, 0.44, 0.5)] },
  G: { w: 0.74, s: [...arc(0.4, 0.5, 0.4, 0.5, 118, 410), ...line(0.74, 0.8, 0.74, 0.54, 0.44, 0.54)] },
  H: { w: 0.66, s: [...line(0, 0, 0, 1), ...line(0.66, 0, 0.66, 1), ...line(0, 0.48, 0.66, 0.48)] },
  I: { w: 0.06, s: line(0.03, 0, 0.03, 1) },
  J: { w: 0.5, s: [...line(0.5, 0, 0.5, 0.74), ...arc(0.25, 0.74, 0.25, 0.26, 90, 270)] },
  K: { w: 0.64, s: [...line(0, 0, 0, 1), ...line(0.62, 0, 0.02, 0.56), ...line(0.22, 0.4, 0.64, 1)] },
  L: { w: 0.5, s: line(0, 0, 0, 1, 0.5, 1) },
  M: { w: 0.84, s: line(0, 1, 0, 0, 0.42, 0.72, 0.84, 0, 0.84, 1) },
  N: { w: 0.68, s: line(0, 1, 0, 0, 0.68, 1, 0.68, 0) },
  O: { w: 0.8, s: arc(0.4, 0.5, 0.4, 0.5, 0, 360) },
  P: { w: 0.6, s: [...line(0, 0, 0, 1), ...line(0, 0, 0.32, 0), ...arc(0.32, 0.28, 0.28, 0.28, 0, 180), ...line(0, 0.56, 0.32, 0.56)] },
  Q: { w: 0.8, s: [...arc(0.4, 0.5, 0.4, 0.5, 0, 360), ...line(0.48, 0.72, 0.78, 1.04)] },
  R: { w: 0.64, s: [...line(0, 0, 0, 1), ...line(0, 0, 0.32, 0), ...arc(0.32, 0.27, 0.28, 0.27, 0, 180), ...line(0, 0.54, 0.32, 0.54), ...line(0.32, 0.54, 0.64, 1)] },
  S: { w: 0.58, s: [...arc(0.29, 0.26, 0.28, 0.26, 70, -90), ...arc(0.29, 0.26, 0.28, 0.23, 270, 180), ...arc(0.29, 0.74, 0.29, 0.25, 0, 90), ...arc(0.29, 0.74, 0.29, 0.26, 90, 250)] },
  T: { w: 0.64, s: [...line(0, 0, 0.64, 0), ...line(0.32, 0, 0.32, 1)] },
  U: { w: 0.66, s: [...line(0, 0, 0, 0.68), ...arc(0.33, 0.68, 0.33, 0.32, 270, 90), ...line(0.66, 0.68, 0.66, 0)] },
  V: { w: 0.7, s: line(0, 0, 0.35, 1, 0.7, 0) },
  W: { w: 1, s: line(0, 0, 0.24, 1, 0.5, 0.2, 0.76, 1, 1, 0) },
  X: { w: 0.66, s: [...line(0, 0, 0.66, 1), ...line(0.66, 0, 0, 1)] },
  Y: { w: 0.66, s: [...line(0, 0, 0.33, 0.5, 0.66, 0), ...line(0.33, 0.5, 0.33, 1)] },
  Z: { w: 0.6, s: line(0, 0, 0.6, 0, 0, 1, 0.6, 1) },
  '&': { w: 0.76, s: [...arc(0.3, 0.22, 0.2, 0.22, -130, 130), ...line(0.14, 0.36, 0.74, 1), ...arc(0.32, 0.74, 0.3, 0.26, 300, 130), ...line(0.56, 0.92, 0.74, 0.62)] },
  "'": { w: 0.06, s: line(0.03, 0, 0.03, 0.22) },
  '.': { w: 0.06, s: line(0.03, 0.97, 0.03, 1) },
  ' ': { w: 0.3, s: [] },
  '0': { w: 0.62, s: arc(0.31, 0.5, 0.31, 0.5, 0, 360) },
  '1': { w: 0.3, s: line(0, 0.2, 0.26, 0, 0.26, 1) },
  '2': { w: 0.56, s: [...arc(0.28, 0.28, 0.28, 0.28, 280, 470), ...line(0.53, 0.4, 0, 1, 0.56, 1)] },
  '3': { w: 0.56, s: [...arc(0.27, 0.25, 0.26, 0.25, 290, 540), ...arc(0.27, 0.74, 0.29, 0.26, 0, 250)] },
  '4': { w: 0.6, s: [...line(0.46, 1, 0.46, 0, 0, 0.68, 0.6, 0.68)] },
  '5': { w: 0.56, s: [...line(0.5, 0, 0.08, 0, 0.04, 0.44), ...arc(0.27, 0.68, 0.29, 0.32, 310, 610)] },
  '6': { w: 0.58, s: [...arc(0.29, 0.68, 0.29, 0.32, 0, 360), ...line(0.02, 0.6, 0.42, 0)] },
  '7': { w: 0.54, s: line(0, 0, 0.54, 0, 0.18, 1) },
  '8': { w: 0.56, s: [...arc(0.28, 0.25, 0.24, 0.25, 0, 360), ...arc(0.28, 0.75, 0.28, 0.25, 0, 360)] },
  '9': { w: 0.58, s: [...arc(0.29, 0.32, 0.29, 0.32, 0, 360), ...line(0.56, 0.4, 0.16, 1)] },
};

/** Between letters, unless a sign spaces them wider (step 247). */
export const GAP = 0.2;

/** Width of a word in units of its height. */
export function wordWidth(s: string, gap = GAP): number {
  let w = 0;
  for (const ch of s) w += (G[ch] ?? G[' ']!).w + gap;
  return Math.max(0, w - gap);
}

/** Ink cover 0..1 at a point, in units of the letter height, for a word starting at x = 0. `px` is a pixel's size there. */
export function wordInk(s: string, stroke: number, px: number, serif = false, gap = GAP): (x: number, y: number, squeeze: number) => number {
  const placed: { x0: number; x1: number; segs: Seg[] }[] = [];
  let x = 0;
  for (const ch of s) {
    const g = G[ch] ?? G[' ']!;
    // A serif is a short bar across the end of every upright.
    const feet = serif ? g.s.flatMap(([a, b, c, d]): Seg[] => (Math.abs(a - c) < 0.02 ? [b, d].filter((y) => y === 0 || y === 1).map((y): Seg => [a - 0.1, y, a + 0.1, y]) : [])) : [];
    placed.push({ x0: x, x1: x + g.w, segs: [...g.s, ...feet].map(([a, b, c, d]): Seg => [a + x, b, c + x, d]) });
    x += g.w + gap;
  }
  return (qx, qy, squeeze) => {
    let best = Infinity;
    for (const p of placed) {
      if (qx < p.x0 - stroke * 2 || qx > p.x1 + stroke * 2) continue;
      for (const [ax, ay, bx, by] of p.segs) {
        const dx = (bx - ax) * squeeze;
        const dy = by - ay;
        const l2 = dx * dx + dy * dy || 1e-9;
        const t = Math.max(0, Math.min(1, ((qx - ax) * squeeze * dx + (qy - ay) * dy) / l2));
        best = Math.min(best, Math.hypot((qx - ax) * squeeze - dx * t, qy - ay - dy * t));
      }
    }
    return Math.max(0, Math.min(1, (stroke / 2 - best) / px + 0.5));
  };
}

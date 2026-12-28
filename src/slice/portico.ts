import * as THREE from 'three';
import { GFX } from '../config';
import type { Kit } from './kit';

const TAU = Math.PI * 2;

/** A Tuscan column in the round: a square plinth, a fat ring, a shaft that swells a third of the way up, a necking and a cushion under its square top. */
export function tuscanColumn(k: Kit, x: number, y: number, z: number, h: number, r: number, color: number, mat = 'portland', sides = 28): void {
  const plinth = r * 0.5;
  const cap = r * 0.36;
  k.box(mat, x, y, z, r * 2.7, plinth, r * 2.7, color, 0.02);
  k.box(mat, x, y + h - cap, z, r * 2.5, cap, r * 2.5, color, 0.02);
  const [y0, y1] = [plinth, h - cap];
  const shaft = y1 - y0;
  const p: [number, number][] = [[r * 1.12, y0]];
  // The ring at the foot.
  for (let i = 0; i <= 6; i++) p.push([r * 1.12 + Math.sin((i / 6) * Math.PI) * r * 0.2, y0 + (i / 6) * r * 0.42]);
  p.push([r * 1.08, y0 + r * 0.44], [r * 1.08, y0 + r * 0.54], [r, y0 + r * 0.7]);
  const [s0, s1] = [y0 + r * 0.7, y1 - r * 0.95];
  const steps = sides < 20 ? 4 : 9;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    p.push([r * (t < 0.33 ? 1 : 1 - 0.17 * ((t - 0.33) / 0.67) ** 1.6), s0 + (s1 - s0) * t]);
  }
  const n = r * 0.83;
  p.push([n + r * 0.09, s1 + r * 0.03], [n + r * 0.09, s1 + r * 0.13], [n, s1 + r * 0.16], [n, s1 + r * 0.5], [n + r * 0.06, s1 + r * 0.54]);
  for (let i = 1; i <= 5; i++) p.push([n + r * 0.06 + Math.sin((i / 5) * (Math.PI / 2)) * r * 0.28, s1 + r * 0.54 + (1 - Math.cos((i / 5) * (Math.PI / 2))) * r * 0.41]);
  // (From across the street: every third ring of it, and fewer sides.)
  k.twice(true, (lite) => {
    const g = new THREE.LatheGeometry(p.filter((_, i) => !lite || i % 3 === 0 || i === p.length - 1).map(([a, b]) => new THREE.Vector2(a, b)), lite ? 10 : sides);
    // Its stone in metres: round it, and up it.
    const [uv, pos] = [g.getAttribute('uv') as THREE.BufferAttribute, g.getAttribute('position') as THREE.BufferAttribute];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * r, pos.getY(i));
    k.add(mat, g.translate(x, y, z), color, (q) => (q.y - y < y0 + shaft * 0.04 ? 0.92 : 1));
  });
}

export interface Portico {
  /** How wide the church is, how far its roof comes out past its columns, and back from them to its wall (m). */
  wide: number;
  over: number;
  deep: number;
  /** The tops of its columns, its eaves and its ridge (m). */
  top: number;
  eave: number;
  ridge: number;
  stone: number;
  shade: number;
  /** On the gable, put up at its face. */
  onGable: () => void;
}

/**
 * GFX-MAP, step 327: what is over the columns of St Paul's on the piazza: a beam of stone on them, a ceiling of joists
 * behind it, and the eaves it is known for: a row of timbers as thick as a man's leg run out from the beam and up the
 * gable, the gable itself standing back in their shade. Drawn about the middle of its front, x along it and z out.
 */
export function porticoOver(k: Kit, s: Portico): void {
  const P = GFX.portico;
  const { wide: W, over, deep, top, eave, ridge, stone, shade } = s;
  const high = eave - P.bracket.h - 0.1;
  // The beam: two faces, the upper a little forward, and a fillet; the same back along each side.
  const run = (w: number): void => {
    k.box('portland', 0, top, -0.6, w, (high - top) * 0.46, 1.16, stone);
    k.box('portland', 0, top + (high - top) * 0.46, -0.6, w, (high - top) * 0.54, 1.24, stone);
    k.moulding('portland', -w / 2, w / 2, high - 0.2, 0.02, [[0, 0], [0.05, 0.02], [0.12, 0.09], [0.12, 0.2], [0, 0.2]], shade);
  };
  run(W);
  for (const q of [-1, 1]) {
    k.box('portland', q * (W / 2 - 0.6), top, -(1.2 + deep) / 2, 1.16, high - top, deep - 1.2, stone);
    k.box('portland', q * (W / 2 - 0.6), high - 0.2, -(1.2 + deep) / 2, 1.4, 0.2, deep - 1.2, shade);
  }
  // (Stone between the timbers, over the beam.)
  k.box('portland', 0, high, -0.6, W, eave - high - 0.1, 1.1, shade);
  // The ceiling, boards on joists.
  k.box('timber', 0, top + 0.62, -(1.2 + deep) / 2, W - 2.3, 0.06, deep - 1.2, P.board);
  for (let x = -W / 2 + 1.7; x <= W / 2 - 1.7; x += P.joist.every) k.box('timber', x, top + 0.62 - P.joist.h, -(1.2 + deep) / 2, P.joist.w, P.joist.h, deep - 1.2, P.wood);
  for (const z of [-1.3, -deep + 0.1]) k.box('timber', 0, top + 0.26, z, W - 2.3, 0.4, 0.2, P.wood);
  // The eaves: boards, the timbers under them, each cut back below at its end, and the stone's edge over them.
  const B = P.bracket;
  k.box('timber', 0, eave - 0.1, over / 2 - 0.6, W + over * 2, 0.08, over + 1.2, P.board);
  const n = Math.round((W + over * 1.4) / B.every);
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * (W + over * 1.4);
    k.box('timber', x, high + 0.12, (over - 0.12) / 2, B.w, B.h - 0.12, over - 0.12, P.wood, 0.02);
    k.box('timber', x, high, (over - 0.5) / 2, B.w * 0.8, 0.13, over - 0.5, P.wood, 0.02);
  }
  k.moulding('portland', -W / 2 - over, W / 2 + over, eave - 0.02, over, [[0, 0], [0.05, 0], [0.09, 0.07], [0.09, 0.14], [0.17, 0.24], [0.17, 0.32], [0, 0.34]], stone);
  k.box('portland', 0, eave - 0.02, over - 0.75, W + over * 2, 0.3, 1.5, stone);
  // The gable, back under its own eaves.
  const back = over - P.gable;
  const half = W / 2 + over;
  const rise = ridge - eave;
  k.poly('portland', [[-half, eave + 0.05, back], [half, eave + 0.05, back], [0, ridge + 0.05, back]], stone);
  k.move(0, 0, back, s.onGable);
  const long = Math.hypot(half, rise);
  const slope = Math.atan2(rise, half);
  const m = Math.round(long / B.every);
  for (const q of [-1, 1])
    k.move((q * half) / 2, eave + rise / 2, 0, () => {
      // (Along the slope from its middle; up is out of the roof.)
      k.box('portland', 0, -0.06, over - 0.6, long + 0.4, 0.26, 1.5, stone);
      k.box('portland', 0, 0.02, over + 0.18, long + 0.5, 0.18, 0.14, stone);
      k.box('timber', 0, -0.13, over - 0.7, long, 0.07, 1.2, P.board);
      for (let i = 1; i < m; i++) k.box('timber', q * (0.5 - i / m) * long, -0.13 - B.h * 0.7, (back + over - 0.1) / 2, B.w, B.h * 0.7, over - 0.1 - back, P.wood, 0.02);
    }, 0, 0, -q * slope);
}

/** The stone round a doorway `w` by `h`: a moulded frame, and over a great one a hood on two brackets. Its foot at y = 0, its wall at z = 0. */
export function doorcase(k: Kit, w: number, h: number, great: boolean, stone: number, shade: number): void {
  const f = great ? 0.42 : 0.3;
  for (const [out, deep] of [[f, 0.1], [f * 0.62, 0.16], [f * 0.24, 0.21]] as const) {
    for (const q of [-1, 1]) k.box('portland', q * (w / 2 + out / 2), 0, deep / 2, out, h + out, deep, stone);
    k.box('portland', 0, h, deep / 2, w, out, deep, stone);
  }
  const y = h + f;
  const wide = w + f * 2;
  k.box('portland', 0, y, 0.09, wide, f, 0.18, stone);
  const hood = (z: number, x: number): void => k.moulding('portland', -x, x, y + f, 0, [[0, 0], [z * 0.3, 0.03], [z * 0.62, 0.14], [z * 0.92, 0.16], [z * 0.92, 0.26], [z, 0.32], [0, 0.38]], stone);
  hood(great ? 0.62 : 0.4, wide / 2 + (great ? 0.36 : 0.2));
  if (great)
    for (const q of [-1, 1]) {
      const x = q * (wide / 2 + 0.12);
      k.box('portland', x, y - 0.35, 0.12, 0.24, 0.8, 0.24, shade, 0.03);
      k.box('portland', x, y + 0.05, 0.24, 0.24, 0.38, 0.42, shade, 0.05);
    }
}

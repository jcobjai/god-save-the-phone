import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 720: what makes a bicycle new, in the frame of `locked.ts` (along x, its front to +x): a saddle shaped to sit on,
 * grips, brakes with their cables, a bottle in its cage, a ticket on the bars. (It had a block to sit on and no brakes.)
 */
type P = readonly [number, number, number];
/** Along the saddle, from behind: how far on, half how wide, how high its middle and its edge. */
const SEAT = [[-0.135, 0.045, 0.05, 0.03], [-0.115, 0.07, 0.062, 0.022], [-0.07, 0.074, 0.058, 0.014], [-0.015, 0.052, 0.052, 0.012], [0.04, 0.027, 0.05, 0.016], [0.1, 0.019, 0.052, 0.022], [0.132, 0.011, 0.046, 0.03]] as const;

export function saddle(k: Kit, x: number, y: number, c: number): void {
  const o = new Faces();
  // Over it from edge to edge.
  const ACROSS = [[-1, 0], [-0.82, 0.62], [-0.4, 0.95], [0, 0.86], [0.4, 0.95], [0.82, 0.62], [1, 0]] as const;
  const at = (i: number, j: number): P => {
    const [u, w, top, edge] = SEAT[i]!;
    const [s, h] = ACROSS[j]!;
    return [x + u, y + edge + (top - edge) * h, s * w];
  };
  const tone = (j: number) => col(c, [0.55, 0.95, 1.35, 1.15, 1.45, 1.1, 0.7][j]!);
  for (let i = 1; i < SEAT.length; i++) for (let j = 1; j < ACROSS.length; j++) {
    o.tri(at(i - 1, j - 1), at(i, j - 1), at(i, j), tone(j - 1), tone(j - 1), tone(j));
    o.tri(at(i - 1, j - 1), at(i, j), at(i - 1, j), tone(j - 1), tone(j), tone(j));
  }
  const last = SEAT.length - 1;
  for (let j = 1; j < ACROSS.length; j++) for (const i of [0, last]) o.tri(at(i, 0), at(i, j - 1), at(i, j), col(c, 0.8));
  for (const s of [-1, 1]) {
    o.stick([x - 0.1, y + 0.022, s * 0.025], [x + 0.03, y + 0.006, s * 0.02], 0.007, col(0xb4b9bd));
    o.stick([x + 0.03, y + 0.006, s * 0.02], [x + 0.11, y + 0.03, s * 0.008], 0.007, col(0xb4b9bd));
  }
  o.put(k);
}

/** Where each kind (by its place in LOCKED) is held, half of it: from, to; and where the lever is. */
const HANDS = [
  { grip: [[0.312, 0.988, 0.18], [0.298, 0.992, 0.295]], lever: [[0.325, 0.985, 0.17], [0.375, 0.965, 0.27]] },
  { grip: [[0.24, 1.05, 0.235], [0.165, 1.05, 0.272]], lever: [[0.27, 1.035, 0.215], [0.18, 1.01, 0.285]] },
  { grip: [[0.42, 0.97, 0.2], [0.46, 0.95, 0.2]], lever: [[0.47, 0.965, 0.2], [0.485, 0.85, 0.19]] },
  { grip: [[0.312, 0.988, 0.18], [0.298, 0.992, 0.295]], lever: [[0.325, 0.985, 0.17], [0.375, 0.965, 0.27]] },
] as const;
const GRIPS = [0x2a1c14, 0xc49a6a, 0x26282c, 0x26282c] as const;

/** `far`: it hangs at the back of the shop, where nobody sees a cable. */
export function finery(k: Kit, kind: number, paint: number, far = false): void {
  const H = HANDS[kind]!;
  for (const s of [-1, 1]) {
    const m = (p: P): [number, number, number] => [p[0], p[1], p[2] * s];
    k.rod('shop', m(H.grip[0]), m(H.grip[1]), 0.0175, GRIPS[kind]!, 5);
    const o = new Faces();
    o.stick(m(H.lever[0]), m(H.lever[1]), 0.011, col(0xc4c8cc));
    o.put(k);
  }
  if (!far) k.fine(() => {
    // From the levers: one cable round to the front wheel, one along the top of the frame to the back one.
    const [u, v, w] = H.lever[0];
    const wire = new Faces();
    const run = (l: readonly P[]): void => l.slice(1).forEach((p, i) => wire.stick(l[i]!, p, 0.006, col(0x1c1d20)));
    run([[u, v, w], [u + 0.05, v + 0.035, w * 0.6], [Math.min(u + 0.06, 0.45), v - 0.05, w * 0.2], [0.4, 0.68, 0.02]]);
    run([[u, v, -w], [u + 0.03, v + 0.03, -w * 0.5], [0.24, kind === 1 ? 0.72 : 0.85, -0.02]]);
    wire.put(k);
    for (const [x, y] of [[0.4, 0.655], [-0.33, 0.615]] as const) k.box('shop', x, y - 0.02, 0, 0.022, 0.05, 0.09, 0x2a2c30);
    // A bottle on the down tube, its neck up (the shopping one has no room for it).
    if (kind !== 1) k.move(0.1, 0.522, 0, () => {
      const o = new Faces();
      o.turned(0, 0, [[0.03, 0, col(0xf2efe6, 0.7)], [0.034, 0.02, col(0xf2efe6)], [0.034, 0.06, col(paint, 0.95)], [0.034, 0.1, col(paint, 1.1)], [0.026, 0.125, col(0xf2efe6)], [0.013, 0.133, col(0x26282c, 1.4)], [0.012, 0.155, col(0x26282c, 2)], [0, 0.157, col(0x26282c, 2)]], 7);
      for (const y of [0.018, 0.075]) o.turned(0, 0, [[0.037, y, col(0xb4b9bd, 0.8)], [0.037, y + 0.006, col(0xb4b9bd, 1.2)]], 7);
      o.put(k);
    }, 0, 0, -0.832);
    // Its ticket, on a string.
    const ticket = new Faces();
    ticket.quad(0.272, 0.86, 0.328, 0.95, 0.105, col(0xf6f2e4));
    ticket.quad(0.272, 0.918, 0.328, 0.932, 0.1055, col(0xc83028));
    ticket.tri([0.298, 0.95, 0.105], [0.302, 0.95, 0.105], [0.32, 0.985, 0.1], col(0xe8dcc0));
    ticket.put(k);
  });
}

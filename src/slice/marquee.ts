import * as THREE from 'three';
import { GFX } from '../config';
import { GROUND } from '../map/frontGrid';
import { Faces, col } from './faces';
import type { Building } from './front';
import type { Kit } from './kit';
import { clockAt } from './storeClock';

/**
 * GFX-MAP, step 653: over the door of a department store, now and then, a canopy of iron and pale glass, hung from the wall
 * on rods, with a scalloped edge and small lamps under it: a grand way in, so that it need not be said of what follows.
 */
const [IRON, GILT, PANE] = [0x1b2a26, 0xd0a648, 0xe6dcc0];

/** Where its middle is along a front `w` m long and how wide it is, if this one has it. */
export function marqueeAt(w: number, b: Building): { x: number; wide: number } | undefined {
  const M = GFX.marquee;
  const s = b.shop;
  if (s.goods !== 'counters' || s.row || s.blank || b.office || b.podium || b.sig || b.splay || b.low || b.h < M.tall || w < M.least) return undefined;
  if (clockAt(w, b) !== undefined) return undefined;
  const from = (b.a[0] * (b.b[0] - b.a[0]) + b.a[1] * (b.b[1] - b.a[1])) / Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) / M.every + 0.5;
  if (Math.ceil(from) >= from + w / M.every) return undefined;
  const wide = Math.min(M.wide, w - 0.9);
  return { x: Math.max(wide / 2 + 0.45, Math.min(w - wide / 2 - 0.45, 0.4 + (w - 0.8) * s.door)), wide };
}

/** Its foot on the wall (z 0) at height y, its middle at x. */
export function marquee(k: Kit, x: number, y: number, wide: number): void {
  const { out, rise } = GFX.marquee;
  const at = (u: number, t: number, up = 0): [number, number, number] => [u, rise * t + up, 0.06 + (out - 0.06) * t];
  k.move(x, y, 0, () => {
    // Against the wall, and the beam along the front of it.
    k.box('iron', 0, -0.09, 0.04, wide + 0.1, 0.16, 0.08, IRON);
    k.box('iron', 0, rise - 0.07, out, wide + 0.06, 0.11, 0.05, IRON);
    const n = Math.max(3, Math.round(wide / 0.62));
    for (let i = 0; i <= n; i++) k.rod('iron', at((i / n - 0.5) * wide, 0), at((i / n - 0.5) * wide, 1), i % n ? 0.018 : 0.03, IRON, 5);
    k.fine(() => k.rod('iron', at(-wide / 2, 0.5), at(wide / 2, 0.5), 0.014, IRON, 4));
    // The panes, clearer towards the street; seen from above and from below.
    const o = new Faces();
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n - 0.5) * wide + 0.015, ((i + 1) / n - 0.5) * wide - 0.015];
      const [c, d] = [col(PANE, 0.4 + (i % 2) * 0.05), col(PANE, 0.72)];
      o.tri(at(a, 0, 0.014), at(a, 1, 0.014), at(b, 1, 0.014), c, d, d);
      o.tri(at(a, 0, 0.014), at(b, 1, 0.014), at(b, 0, 0.014), c, d, c);
    }
    // The edge hangs in scallops, gilt at the hem, on three sides.
    const edge = (p: (t: number) => [number, number], long: number, base: (t: number) => number): void => {
      const m = Math.max(4, Math.round(long / 0.2));
      for (let i = 0; i < m; i++) {
        const [t0, t1] = [i / m, (i + 1) / m];
        const [q, r, mid] = [p(t0), p(t1), p((t0 + t1) / 2)];
        const [y0, y1, ym] = [base(t0), base(t1), base((t0 + t1) / 2)];
        const [g, h] = [col(IRON, 1.5), col(GILT, 0.95)];
        o.tri([q[0], y0 - 0.1, q[1]], [r[0], y1 - 0.1, r[1]], [r[0], y1 + 0.03, r[1]], g);
        o.tri([q[0], y0 - 0.1, q[1]], [r[0], y1 + 0.03, r[1]], [q[0], y0 + 0.03, q[1]], g);
        o.tri([q[0], y0 - 0.1, q[1]], [mid[0], ym - 0.19, mid[1]], [r[0], y1 - 0.1, r[1]], h);
      }
    };
    edge((t) => [(t - 0.5) * wide, out + 0.03], wide, () => rise);
    for (const s of [-1, 1]) edge((t) => [s * (wide / 2 + 0.03), 0.08 + (out - 0.05) * t], out, (t) => rise * t);
    o.put(k);
    // Hung by rods from two roses on the wall.
    for (const s of [-1, 1]) {
      const u = s * wide * 0.36;
      k.rod('iron', [u, 1.35, 0.05], [u, rise + 0.03, out - 0.12], 0.014, IRON, 5);
      k.fine(() => {
        k.add('brass', new THREE.CylinderGeometry(0.1, 0.12, 0.05, 12).rotateX(Math.PI / 2).translate(u, 1.35, 0.03), GILT);
        k.ball('brass', u, rise + 0.05, out - 0.12, 0.035, GILT, 1, 6);
      });
    }
    // A small crest in the middle of the edge.
    k.fine(() => {
      k.add('brass', new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16).rotateX(Math.PI / 2).translate(0, rise + 0.12, out + 0.03), GILT);
      k.add('paint', new THREE.CircleGeometry(0.115, 16).translate(0, rise + 0.12, out + 0.052), 0x7a1626);
      for (const s of [-1, 0, 1]) k.ball('brass', s * 0.06, rise + 0.12 + (s ? 0 : 0.03), out + 0.055, 0.028, GILT, 1, 6);
    });
    // Lamps under it, in two rows.
    for (const t of [0.32, 0.86]) for (let i = 0; i < n; i++) {
      const [px, py, pz] = at(((i + 0.5) / n - 0.5) * wide, t);
      k.ball('lamp', px, py - 0.035, pz, 0.038, 0xffe6b0, 1, 6);
    }
  });
}

/** A front with a canopy has no awning under it. */
export const underMarquee = (w: number, b: Building): Building => (b.shop.awning && marqueeAt(w, b) ? { ...b, shop: { ...b.shop, awning: undefined } } : b);

/** The canopy of this front, if it has one. */
export function marqueeOver(k: Kit, w: number, b: Building): void {
  const m = marqueeAt(w, b);
  if (m) marquee(k, m.x, GROUND + GFX.marquee.up, m.wide);
}

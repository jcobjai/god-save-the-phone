import { LANDMARKS } from '../config';
import { Rng } from '../core/rng';

/**
 * GFX-MAP, step 243: the town beyond the haze, as shapes and no longer as a picture of 128 pixels eighteen times round.
 * Three rows of roofs, one behind the other and each darker than the one behind: terraces with their chimney stacks,
 * gables, slabs with plant on them, a steeple here and there, a crane. No model of any building; flat paint, a draw or two.
 */
export interface Skyline {
  /** Three corners a triangle, round the middle, y up (m). */
  position: Float32Array;
  /** Per corner: how much of the haze's own colour it has. */
  shade: Float32Array;
  /** Lit windows, two triangles each, in a mesh of their own. */
  lights: Float32Array;
}

type P = readonly [number, number];

/** Flat shapes, in metres across and up, put into the world by `at`. */
class Paint {
  readonly position: number[] = [];
  readonly shade: number[] = [];
  at: (x: number, y: number) => readonly [number, number, number] = (x, y) => [x, y, 0];
  dark = 1;

  /** A convex shape, a little lighter or darker than its row by `k`. It comes out of the haze at its foot. */
  face(pts: readonly P[], k = 1): void {
    const s = LANDMARKS.skyline.clear;
    for (let i = 1; i + 1 < pts.length; i++)
      for (const p of [pts[0]!, pts[i]!, pts[i + 1]!]) {
        this.position.push(...this.at(p[0], p[1]));
        this.shade.push(1 - (1 - this.dark * k) * Math.max(0, Math.min(1, p[1] / s)));
      }
  }
  /** A wall from the ground, split where the haze ends so that the fade is even. */
  box(x0: number, x1: number, y1: number, k = 1, y0 = 0): void {
    const s = LANDMARKS.skyline.clear;
    const cuts = [y0, ...(s > y0 && s < y1 ? [s] : []), y1];
    for (let i = 0; i + 1 < cuts.length; i++) this.face([[x0, cuts[i]!], [x1, cuts[i]!], [x1, cuts[i + 1]!], [x0, cuts[i + 1]!]], k);
  }
}

const wave = (a: number, phase: number): number => 0.5 + 0.22 * Math.sin(a * 3 + phase) + 0.16 * Math.sin(a * 7 + phase * 2.3) + 0.12 * Math.sin(a * 13 + phase * 4.1);

export function skyline(): Skyline {
  const S = LANDMARKS.skyline;
  const p = new Paint();
  const lights: number[] = [];
  S.rows.forEach((row, j) => {
    const r = new Rng(24300 + j);
    const R = LANDMARKS.ringRadius - j * 10;
    p.dark = row.shade;
    const around = Math.PI * 2 * R;
    // Nothing else stands out for a while after something has.
    let tallAt = r.range(60, 260);
    for (let s = 0; s < around; ) {
      const a = s / R;
      const base = S.low + (S.high - S.low) * wave(a, j * 1.7 + 0.6) + row.lift;
      const special = s > tallAt;
      const kind = special ? r.next() : -1;
      let w = r.range(13, 38);
      if (kind >= 0.35 && kind < 0.75) w = r.range(16, 34);
      if (s + w > around - 8) w = around - s;
      // (One row's houses overlap by a hair, so that no sky shows between two.)
      const mid = s + w / 2;
      p.at = (x, y) => {
        const b = (mid + x) / R;
        return [Math.sin(b) * R, y, -Math.cos(b) * R];
      };
      const [x0, x1] = [-w / 2 - 0.2, w / 2 + 0.2];
      let h = base * r.range(0.72, 1.24);
      const k = r.range(0.96, 1.03);
      const lit = (y0: number, y1: number, share: number): void => {
        for (let y = y0; y < y1 - 2; y += 3.4)
          for (let x = x0 + 1.6; x < x1 - 2.4; x += 3.6) {
            if (r.next() > share) continue;
            const c = ([[x, y], [x + 1.3, y], [x + 1.3, y + 1.7], [x, y + 1.7]] as const).map(([u, v]) => p.at(u, v));
            for (const i of [0, 1, 2, 0, 2, 3]) lights.push(...c[i]!);
          }
      };
      if (special) tallAt = s + r.range(S.apart[0], S.apart[1]);
      if (special && kind < 0.35) {
        // A steeple: a tower, its belfry, and a spire drawn in at the foot.
        h = base * 0.9;
        p.box(x0, x1, h, k);
        const t = r.range(3, 4.4);
        const top = h + r.range(12, 20);
        p.box(-t, t, top, k * 0.985);
        const tip = top + r.range(16, 30);
        p.face([[-t, top], [t, top], [t * 0.55, top + 5], [-t * 0.55, top + 5]], k * 0.985);
        p.face([[-t * 0.55, top + 5], [t * 0.55, top + 5], [0, tip]], k * 0.985);
      } else if (special && kind < 0.75) {
        // A slab of flats, its lift house and tanks.
        h = Math.min(S.tall, base * r.range(1.45, 2.1));
        const turn = r.range(0.25, 0.75) * w + x0;
        p.box(x0, turn, h, k * 1.012);
        p.box(turn, x1, h, k * 0.975);
        p.box(x0 + w * 0.3, x0 + w * 0.55, h + r.range(3, 5), k, h - 0.2);
        p.box(x0 + w * 0.7, x0 + w * 0.8, h + 2.2, k, h - 0.2);
        lit(base * 1.02, h, 0.16);
      } else if (special) {
        // A crane over a site: mast, jib, counterweight, the ties from its head.
        p.box(x0, x1, h, k);
        const top = Math.min(S.tall, h + r.range(26, 40));
        const way = r.next() < 0.5 ? 1 : -1;
        const jib = r.range(30, 44);
        p.box(-0.9, 0.9, top, k, h - 1);
        p.face([[0, top + 7], [-0.7, top], [0.7, top]], k);
        p.face([[-way * 12, top - 1], [way * jib, top - 0.4], [way * jib, top + 0.5], [-way * 12, top + 0.7]], k);
        p.face([[-way * 12, top - 4], [-way * 8, top - 4], [-way * 8, top], [-way * 12, top]], k);
        p.face([[0, top + 7], [0, top + 6.4], [way * jib * 0.7, top + 0.3]], k);
      } else {
        const roof = r.next();
        p.box(x0, x1, h, k);
        if (roof < 0.3) p.face([[x0, h], [x1, h], [0, h + w * r.range(0.18, 0.3)]], k * 0.99);
        else if (roof < 0.62) p.face([[x0, h], [x1, h], [x1 - 1.6, h + 3.6], [x0 + 1.6, h + 3.6]], k * 0.985);
        else if (roof < 0.78) p.box(x0 + w * 0.2, x0 + w * r.range(0.45, 0.7), h + r.range(2, 3.4), k, h - 0.2);
        // Stacks over the party walls, a few pots on each.
        if (roof < 0.62 || roof > 0.86)
          for (const x of [x0 + 0.6, x1 - 2.4]) {
            if (r.next() < 0.3) continue;
            const y = h + r.range(3.4, 5.6);
            p.box(x, x + 1.8, y, k * 0.98, h - 0.2);
          }
        if (j > 0) lit(h * 0.55, h, 0.07);
      }
      s += w;
    }
  });
  // The ground's own haze goes on under them, for whoever looks from high up.
  p.at = (x, y) => [Math.sin(x) * LANDMARKS.ringRadius, y, -Math.cos(x) * LANDMARKS.ringRadius];
  for (let i = 0; i < 48; i++) p.face([[(i / 24) * Math.PI, -120], [((i + 1) / 24) * Math.PI, -120], [((i + 1) / 24) * Math.PI, 0], [(i / 24) * Math.PI, 0]]);
  return { position: new Float32Array(p.position), shade: new Float32Array(p.shade), lights: new Float32Array(lights) };
}

/** What stands out at its true bearing: one unit wide and high, its foot at the ground. */
export function farShape(kind: 'dome' | 'towers'): { position: Float32Array; shade: Float32Array } {
  const p = new Paint();
  p.dark = LANDMARKS.cardShade;
  if (kind === 'dome') {
    // 120 m wide and 111 high: nave, west towers, drum, dome, lantern, cross.
    p.at = (x, y) => [x / 120, y / 111, 0];
    p.box(-56, 56, 30, 1.03);
    for (const e of [-1, 1]) {
      p.box(e * 47 - 7, e * 47 + 7, 48, 1);
      p.face([[e * 47 - 6, 48], [e * 47 + 6, 48], [e * 47 + 3, 55], [e * 47 - 3, 55]], 1.02);
      p.face([[e * 47 - 3, 55], [e * 47 + 3, 55], [e * 47, 64]], 1);
    }
    p.box(-25, 25, 36, 0.98, 29);
    p.box(-23, 23, 54, 1.03, 36);
    for (let i = 0; i < 12; i++) p.box(-22 + i * 3.8, -20.4 + i * 3.8, 51, 0.92, 38);
    p.box(-24.5, 24.5, 55.5, 0.97, 54);
    const n = 14;
    const rim = (i: number): P => [-Math.cos((i / n) * Math.PI) * 21.5, 55.5 + Math.sin((i / n) * Math.PI) * 33];
    for (let i = 0; i < n; i++) {
      const [a, b] = [rim(i), rim(i + 1)];
      // Ribs from the lantern down, the sun on the left.
      p.face([a, b, [0, 55.5]], 1.06 - (i / n) * 0.12 + (i % 2) * 0.015);
    }
    p.box(-4.5, 4.5, 91, 0.97, 86);
    p.box(-3.2, 3.2, 100, 1.02, 91);
    p.face([[-3.2, 100], [3.2, 100], [0, 104]], 1);
    p.box(-0.5, 0.5, 111, 1, 103);
    p.box(-2, 2, 108.6, 1, 107.6);
  } else {
    // Two towers of flats with saw-edged balconies, and their stair cores.
    p.at = (x, y) => [x / 120, y / 118, 0];
    for (const [x, w, h] of [[-26, 13, 104], [24, 14, 78]] as const) {
      p.box(x - w, x - 3, h, 1.04);
      p.box(x - 3, x + 4, h + 5, 0.97);
      p.box(x + 4, x + w, h, 0.94);
      for (let y = 9; y < h - 3; y += 4.2) for (const e of [-1, 1]) p.face([[x + e * w, y], [x + e * (w + 2.2), y + 0.6], [x + e * (w + 2.2), y + 2.1], [x + e * w, y + 2.4]], e < 0 ? 1.04 : 0.94);
    }
    p.box(-58, 58, 12, 1.02);
  }
  return { position: new Float32Array(p.position), shade: new Float32Array(p.shade) };
}

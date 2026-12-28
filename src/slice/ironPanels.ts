import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Building } from './front';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 656: the metal panels between the tall windows of the great stone terraces were bare boxes, some hundreds of
 * them round Oxford Circus alone. They are cast iron now: a beaded frame, and in it, the same all over a building, lozenges
 * with a crowned boss, reeds with a wreath, or a swag of leaves; touched with gilt, in one of three colours of metal.
 */
const house = (b: Building, salt: number): number => hash01(Math.round(b.h * 100), salt);

/** The colour of a building's metal: its panels and window frames both. */
export const metalOf = (b: Building): number => GFX.grand.metals[Math.floor(house(b, 656) * GFX.grand.metals.length)]!;

const GILT = 0xc39a45;
type Put = (x: number, y: number, z: number) => readonly [number, number, number];

/** A four-sided boss, its corners at `l` and its point `z1` out: each side its own shade, as if lit from above. */
export function boss(o: Faces, l: readonly (readonly [number, number])[], z0: number, z1: number, tint: number, at: Put): void {
  const [cx, cy] = [l.reduce((n, p) => n + p[0], 0) / l.length, l.reduce((n, p) => n + p[1], 0) / l.length];
  l.forEach((p, i) => {
    const q = l[(i + 1) % l.length]!;
    // Which way this side looks: up is light, down is dark, and the left a little lighter than the right.
    const [nx, ny] = [q[1] - p[1], p[0] - q[0]];
    const d = Math.hypot(nx, ny) || 1;
    o.tri(at(p[0], p[1], z0), at(q[0], q[1], z0), at(cx, cy, z1), col(tint, 1.4 + 0.75 * (ny / d) - 0.15 * (nx / d)));
  });
}
export const round = (x: number, y: number, r: number, n: number, sy = 1): [number, number][] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r * sy]);
export const lozenge = (x: number, y: number, w: number, h: number): [number, number][] => [[x + w, y], [x, y + h], [x - w, y], [x, y - h]];
const slab = (x: number, y: number, w: number, h: number): [number, number][] => [[x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]];

function crown(o: Faces, x: number, y: number, r: number, z: number, at: Put): void {
  const c = col(GILT, 1.15);
  o.tri(at(x - r, y - r * 0.6, z), at(x + r, y - r * 0.6, z), at(x + r, y - r * 0.3, z), c);
  o.tri(at(x - r, y - r * 0.6, z), at(x + r, y - r * 0.3, z), at(x - r, y - r * 0.3, z), c);
  for (const s of [-1, 0, 1]) o.tri(at(x + s * r * 0.66 - r * 0.33, y - r * 0.3, z), at(x + s * r * 0.66 + r * 0.33, y - r * 0.3, z), at(x + s * r * 0.8, y + r * (s ? 0.45 : 0.75), z), c);
}

/** The relief of one panel: its middle at x along the front, its foot at y0, `w` by `h`. */
export function ironPanel(k: Kit, b: Building, x: number, y0: number, w: number, h: number): void {
  if (w < 0.5 || h < 0.35) return;
  const m = metalOf(b);
  const o = new Faces();
  const z = 0.056;
  const at: Put = (u, v, d) => [x + u, y0 + v, z + d];
  const [hw, mid] = [w / 2 - 0.1, h / 2];
  // Its frame, bevelled, lit along the top.
  const [fw, fh] = [w / 2 - 0.02, h / 2 - 0.02];
  for (const [p, q, r, s, by] of [
    [[-fw, fh], [fw, fh], [hw, mid - 0.1], [-hw, mid - 0.1], 0.75], [[-fw, -fh], [fw, -fh], [hw, 0.1 - mid], [-hw, 0.1 - mid], 1.5],
    [[-fw, -fh], [-fw, fh], [-hw, mid - 0.1], [-hw, 0.1 - mid], 0.9], [[fw, -fh], [fw, fh], [hw, mid - 0.1], [hw, 0.1 - mid], 1.2],
  ] as const) {
    const [a, c, d, e] = [at(p[0]!, mid + p[1]!, 0.035), at(q[0]!, mid + q[1]!, 0.035), at(r[0]!, mid + r[1]!, 0.002), at(s[0]!, mid + s[1]!, 0.002)];
    o.tri(a, c, d, col(m, by));
    o.tri(a, d, e, col(m, by));
  }
  // A dark field to stand out from.
  o.tri(at(-hw, 0.1, 0.002), at(hw, 0.1, 0.002), at(hw, h - 0.1, 0.002), col(m, 0.55));
  o.tri(at(-hw, 0.1, 0.002), at(hw, h - 0.1, 0.002), at(-hw, h - 0.1, 0.002), col(m, 0.55));
  const kind = h < 0.85 ? 0 : Math.floor(house(b, 657) * 3);
  const fit = Math.min(hw, mid - 0.1);
  if (kind === 0) {
    // Lozenges side by side, the middle one with the crown.
    const n = Math.max(1, Math.round(hw / fit / 1.1));
    const r = hw / n;
    for (let i = 0; i < n; i++) boss(o, lozenge(-hw + r * (2 * i + 1), mid, r * 0.94, mid - 0.14), 0.004, 0.05, m, at);
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) if (i % n) boss(o, round(-hw + r * 2 * i, mid + s * (mid - 0.2), 0.055, 6), 0.004, 0.05, GILT, at);
    boss(o, round(0, mid, fit * 0.42, 10), 0.03, 0.06, m, at);
    crown(o, 0, mid, fit * 0.27, 0.066, at);
  } else if (kind === 1) {
    // Reeds up and down, and a wreath over the middle of them.
    const n = Math.max(6, Math.round(hw / 0.075));
    for (let i = 0; i < n; i++) boss(o, slab(-hw + ((i + 0.5) * 2 * hw) / n, mid, (hw / n) * 0.84, mid - 0.13), 0.004, 0.03, m, at);
    const r = fit * 0.72;
    boss(o, round(0, mid, r, 12), 0.03, 0.034, col(m, 0.7).getHex(), at);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      boss(o, round(Math.cos(a) * r * 0.9, mid + Math.sin(a) * r * 0.9, r * 0.24, 5), 0.034, 0.075, i % 3 ? m : GILT, at);
    }
    crown(o, 0, mid, r * 0.42, 0.045, at);
  } else {
    // A swag of leaves from two rosettes, a tassel at either end.
    for (const s of [-1, 1]) {
      boss(o, round(s * hw * 0.8, h - 0.24, 0.075, 8), 0.004, 0.06, GILT, at);
      boss(o, lozenge(s * hw * 0.8, h - 0.24 - Math.min(0.28, h * 0.27), 0.05, Math.min(0.19, h * 0.17)), 0.004, 0.045, m, at);
    }
    // Under it, where the panel is tall, reeds.
    if (h > 1.15) {
      const reeds = Math.max(5, Math.round(hw / 0.09));
      for (let i = 0; i < reeds; i++) boss(o, slab(-hw + ((i + 0.5) * 2 * hw) / reeds, 0.13 + h * 0.13, (hw / reeds) * 0.8, h * 0.13), 0.004, 0.03, m, at);
    }
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const u = (t * 2 - 1) * hw * 0.76;
      const v = h - 0.27 - Math.min(0.55, h * 0.42) * 4 * t * (1 - t);
      const big = 0.055 + 0.05 * Math.sin(t * Math.PI);
      boss(o, round(u, v, big, 6, 1.15), 0.004, 0.07, i % 2 ? m : col(m, 1.25).getHex(), at);
    }
    crown(o, 0, h - 0.28, Math.min(0.15, h * 0.12), 0.02, at);
  }
  o.put(k, 'paint');
}

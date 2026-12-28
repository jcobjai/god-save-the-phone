import { GFX } from '../config';
import { Faces } from './faces';
import type { Opening } from './facade';
import type { Building } from './front';
import { boss, lozenge, round } from './ironPanels';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 662: the great stone terraces that have no iron on them were bare wall from one window to the next. There
 * is carving now where masons put it: a garland between two ribbons over each of the tall windows on the balcony, and a
 * rose between the round heads under the roof.
 */
type Put = (x: number, y: number, z: number) => readonly [number, number, number];

/** A garland `w` wide in a space from y0 to y1, its middle at x. */
export function garland(o: Faces, x: number, y0: number, y1: number, w: number, tint: number): void {
  const at: Put = (u, v, d) => [x + u, y0 + v, 0.012 + d];
  const h = y1 - y0;
  const half = w / 2;
  const fall = Math.min(0.34, h * 0.6);
  for (const s of [-1, 1]) {
    boss(o, round(s * (half - 0.08), h - 0.1, 0.1, 8), 0, 0.09, tint, at);
    // The ribbon's two ends.
    boss(o, lozenge(s * (half - 0.05), h - 0.2 - fall * 0.32, 0.045, fall * 0.42), 0, 0.05, tint, at);
    boss(o, lozenge(s * (half - 0.12), h - 0.18 - fall * 0.2, 0.034, fall * 0.28), 0, 0.04, tint, at);
  }
  const n = Math.max(5, Math.round(w / 0.13)) | 1;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const big = 0.065 + 0.055 * Math.sin(t * Math.PI);
    boss(o, round((t * 2 - 1) * (half - 0.14), h - 0.1 - fall * 4 * t * (1 - t), big, 6), 0, big * 1.05, tint, at);
  }
}

/** A rose in a ring, `r` to its edge. */
export function rose(o: Faces, x: number, y: number, r: number, tint: number): void {
  const at: Put = (u, v, d) => [x + u, y + v, 0.012 + d];
  boss(o, round(0, 0, r, 12), 0, 0.02, tint, at);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    boss(o, round(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.3, 5), 0.014, 0.06, tint, at);
  }
  boss(o, round(0, 0, r * 0.24, 6), 0.02, 0.085, tint, at);
}

/** All of it for one front: `holes` as `grand` has them, a storey after a storey from the first floor. */
export function carving(k: Kit, b: Building, holes: readonly Opening[]): void {
  if (b.grand !== 'arcade' && b.grand !== 'order') return;
  const C = GFX.grand.carved;
  k.fine(() => {
    const o = new Faces();
    const [first, next] = [holes.slice(b.bays, b.bays * 2), holes.slice(b.bays * 2, b.bays * 3)];
    first.forEach((f, i) => {
      const [y0, y1] = [f.y + f.h + C.head, (next[i]?.y ?? 0) - C.sill];
      if (y1 - y0 >= C.least) garland(o, f.x + f.w / 2, y0, y1, Math.min(1.6, f.w + 0.4), C.stone);
    });
    if (b.grand === 'arcade') {
      const row = holes.slice((b.storeys - 2) * b.bays, (b.storeys - 1) * b.bays);
      row.slice(1).forEach((q, i) => {
        const p = row[i]!;
        const gap = q.x - (p.x + p.w);
        const r = Math.min(0.24, gap / 2 - 0.2);
        if (r > 0.1) rose(o, p.x + p.w + gap / 2, p.y + p.h + 0.28, r, C.stone);
      });
    }
    // (In plain paint of the stone's colour: a texture's one corner is a joint, and dark.)
    o.put(k, 'paint');
  });
}

import { BAKE, TACTILE } from '../../src/config';
import type { Pt } from '../../src/map/geom2d';
import { dropPieces, heightOn } from '../../src/map/drops';
import type { NavProp, NavTactile } from '../../src/map/types';
import type { KerbEdge } from './kerb';
import { insideEdges } from './tactile';

/** What is too wide to stand on a slope. */
const WIDE = new Set(['tree', 'station', 'phone_box', 'bus_stop']);

/**
 * GFX-MAP, step 94: which of the crossings' ends get a dropped kerb: where the kerb runs straight for all of its width
 * (`straight` m either way; narrower blisters are tried), clear of what cannot stand on a slope, and not where two would run into each other.
 * Step 248: one with no room is tried again along the kerb, `step` m at a time, as long as who crosses there is still on it;
 * `clear` (map coords): is this pavement the blisters can lie on?
 */
export function planDrops(spots: readonly NavTactile[], edges: readonly KerbEdge[], props: readonly Pick<NavProp, 'type' | 'x' | 'z'>[], clear: (p: Pt) => boolean = () => true): NavTactile[] {
  const R = TACTILE.drop;
  const taken: NavTactile[] = [];
  const fits = (t: NavTactile): boolean => {
    const [ax, az] = [Math.sin(t.h), -Math.cos(t.h)];
    const front = BAKE.kerbStone + TACTILE.depth / 2;
    const near = edges.filter((e) => Math.min(e.a[1], e.b[1]) < 5 - t.z && Math.max(e.a[1], e.b[1]) > -5 - t.z);
    const road = (along: number, back: number): boolean => {
      const p: Pt = [t.x + ax * along - az * (back - front), -(t.z + az * along + ax * (back - front))];
      return insideEdges(near, p);
    };
    const half = t.w / 2 + R.flare;
    for (let k = -8; k <= 8; k++) if (!road((half * k) / 8, -R.straight) || road((half * k) / 8, R.straight)) return false;
    if (taken.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < (o.w + t.w) / 2 + R.flare * 2 && dropPieces(t).flat().concat([[t.x, t.z]]).some(([x, z]) => heightOn(o, x, z, 1) < 0.999))) return false;
    return !props.some((p) => WIDE.has(p.type) && Math.hypot(p.x - t.x, p.z - t.z) < half + 1.2 && [-0.6, 0, 0.6].some((i) => [-0.6, 0, 0.6].some((j) => heightOn(t, p.x + i, p.z + j, 1) < 0.9999)));
  };
  const lies = (t: NavTactile): boolean => {
    const [ax, az] = [Math.sin(t.h), -Math.cos(t.h)];
    return [-0.5, -0.25, 0, 0.25, 0.5].every((k) => [-0.45, 0, 0.5].every((d) => clear([t.x + ax * t.w * k - az * TACTILE.depth * d, -(t.z + az * t.w * k + ax * TACTILE.depth * d)])));
  };
  const post = (t: NavTactile): boolean =>
    props.some((p) => {
      const [dx, dz] = [p.x - t.x, p.z - t.z];
      return Math.abs(dx * Math.sin(t.h) - dz * Math.cos(t.h)) < t.w / 2 + 0.15 && Math.abs(dx * Math.cos(t.h) + dz * Math.sin(t.h)) < TACTILE.depth / 2 + 0.15;
    });
  const out = spots.map((t) => {
    for (const w of TACTILE.widths) {
      const d: NavTactile = { ...t, w, drop: true };
      if (w > t.w || !fits(d)) continue;
      taken.push(d);
      return d;
    }
    return t;
  });
  // Those that have room where they stand first; the others in what is left.
  return out.map((t) => {
    if (t.drop) return t;
    for (const [w, bare] of [true, false].flatMap((b) => TACTILE.widths.map((v) => [v, b] as const)))
      for (let i = 2; w <= t.w && i <= (w / 2 / R.step) * 2 + 1.001; i++) {
        const by = (i >> 1) * R.step * (i % 2 ? -1 : 1);
        const cm = (v: number): number => Math.round(v * 100) / 100;
        const d: NavTactile = { ...t, x: cm(t.x + Math.sin(t.h) * by), z: cm(t.z - Math.cos(t.h) * by), w, drop: true };
        if ((bare && post(d)) || !lies(d) || !fits(d)) continue;
        taken.push(d);
        return d;
      }
    return t;
  });
}

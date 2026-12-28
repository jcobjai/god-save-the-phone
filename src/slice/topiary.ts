import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { type TreeLeaf, leafBlades } from './tree';
import { bloom } from './windowBox';

/**
 * GFX-MAP, step 674: the bay in a tub beside a front door (greenery.ts). It was shaped like a spinning top, had leaves as long as a
 * hand and stood in a smooth box of bare earth. Now a ball is round and a cone straight, of leaves half the size and twice as many,
 * dark within and light at the tips; the tub is panelled, and something white flowers round the stem.
 */
type V3 = [number, number, number];
const G = GFX.greenery;
const unit = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const BALL = { mid: 1.2, r: 0.225 } as const;
const CONE = { foot: 0.41, top: 1.52, wide: 0.19 } as const;
/** How far out the leaves are and how high, `t` of the way up (0 to 1). */
export const skin = (cone: boolean, t: number): readonly [out: number, y: number] => {
  if (cone) return [CONE.wide * (1 - t) ** 0.92 * Math.min(1, 0.72 + t * 5), CONE.foot + (CONE.top - CONE.foot) * t];
  const y = 2 * t - 1;
  return [BALL.r * Math.sqrt(Math.max(0, 1 - y * y)), BALL.mid + BALL.r * y];
};

export function topiary(k: Kit, x: number, z: number, cone: boolean, box: number, r: Rng): void {
  k.box('lead', x, 0, z, 0.32, 0.34, 0.32, box, 0.012);
  k.box('lead', x, 0.34, z, 0.35, 0.04, 0.35, box, 0.01);
  k.box('shop', x, 0.33, z, 0.28, 0.055, 0.28, 0x2a1d12);
  // A panel in each side one sees, its upper edge in shadow, its lower one lit.
  k.fine(() => {
    for (const side of [-1, 0, 1]) k.move(x, 0, z, () => {
      const o = new Faces();
      const [w, y0, y1, f] = [0.108, 0.06, 0.29, 0.1615];
      const slope = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], by: number): void => {
        o.tri(a, b, c, col(box, by));
        o.tri(a, c, d, col(box, by));
      };
      const e = 0.014;
      o.quad(-w + e, y0 + e, w - e, y1 - e, f, col(box, 0.86));
      slope([-w, y1, f], [-w + e, y1 - e, f], [w - e, y1 - e, f], [w, y1, f], 0.5);
      slope([-w, y0, f], [w, y0, f], [w - e, y0 + e, f], [-w + e, y0 + e, f], 1.4);
      slope([-w, y0, f], [-w + e, y0 + e, f], [-w + e, y1 - e, f], [-w, y1, f], 0.66);
      slope([w, y0, f], [w, y1, f], [w - e, y1 - e, f], [w - e, y0 + e, f], 1.16);
      o.put(k, 'lead');
    }, (side * Math.PI) / 2);
  });
  if (!cone) k.tube('bark', x, 0.36, z, 0.014, 0.019, 0.68, 0x5a4632, 7);
  const [low, high] = [skin(cone, 0)[1], skin(cone, 1)[1]];
  const ring = Array.from({ length: 8 }, (_, i) => {
    const [out, y] = skin(cone, cone ? i / 7 : (1 - Math.cos((Math.PI * i) / 7)) / 2);
    return new THREE.Vector2(Math.max(0.001, out * (cone ? 0.7 : 0.88)), y);
  });
  // The dark inside it, which from over the road is the whole of it.
  k.add('leaf', new THREE.LatheGeometry(ring, 10).translate(x, 0, z), G.bay, (p) => 0.38 + 0.34 * ((p.y - low) / (high - low)));
  // (As many draws as before for the leaves there were, then dice of its own: those after it on the front keep theirs.)
  const own = new Rng(Math.round(Math.abs(x) * 997) + 674);
  const old: TreeLeaf[] = [];
  const young: TreeLeaf[] = [];
  for (let i = 0; i < G.leaves * 2.4; i++) {
    const d6 = i < G.leaves ? r : own;
    const [t, a] = [cone ? 1 - d6.next() ** (i < G.leaves ? 0.5 : 0.8) : d6.next(), d6.next() * Math.PI * 2];
    const [out, y] = skin(cone, t);
    const d = unit(Math.cos(a) * (cone ? 1 : out), cone ? 0.25 : y - BALL.mid, Math.sin(a) * (cone ? 1 : out));
    const leaf: TreeLeaf = {
      at: [x + Math.cos(a) * out * 0.9, y - 0.01, z + Math.sin(a) * out * 0.9], out: d,
      along: unit(d[0] + (d6.next() - 0.5) * 1.3, d[1] * 0.6 + 0.35 + d6.next() * 0.5, d[2] + (d6.next() - 0.5) * 1.3),
      size: (cone ? 0.042 : 0.034) + d6.next() * 0.018, tone: (0.66 + d6.next() * 0.5) * (0.8 + 0.35 * t),
    };
    (i % 4 === 3 ? young : old).push(leaf);
  }
  k.fine(() => {
    leafBlades(k, old, () => 1, G.bay);
    leafBlades(k, young, () => 1, G.tips);
    if (cone) return;
    // Round the foot of the stem.
    const low_: TreeLeaf[] = [];
    const petals: TreeLeaf[] = [];
    for (let i = 0; i < 30; i++) {
      const [a, out] = [own.next() * Math.PI * 2, 0.03 + own.next() * 0.1];
      low_.push({ at: [x + Math.cos(a) * out, 0.375, z + Math.sin(a) * out], out: unit(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), along: unit(Math.cos(a), 0.5 + own.next(), Math.sin(a)), size: 0.05 + own.next() * 0.025, tone: 0.7 + own.next() * 0.5 });
      if (i % 5 === 0) bloom(petals, [x + Math.cos(a) * out, 0.425, z + Math.sin(a) * out], unit(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), 0.022, a, 0.95);
    }
    leafBlades(k, low_, () => 1, G.tips);
    leafBlades(k, petals, () => 1, 0xf2efe6, 'leaf', true);
  });
}

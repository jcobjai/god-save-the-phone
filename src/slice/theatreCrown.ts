import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Playhouse } from './playhouse';

/**
 * GFX-MAP, step 696: what stands on a theatre's parapet. Its roof was any other house's: a level edge and two chimneys. Over
 * each of its bills there is a gable with swept shoulders, an urn on either side, the two masks in the middle, and bulbs along
 * its edge for the night.
 */
type P2 = [number, number];
export const CROWN = { least: 4.2, most: 6.2, high: 2.05, out: 0.16, back: 0.34 } as const;

/** Its edge from the left foot over the top to the right one, `w` wide; `n`: how fine. */
export function crownEdge(w: number, n: number): P2[] {
  const [H, a, sh, st] = [CROWN.high, w / 2, 0.42, 1.18];
  const half: P2[] = [[-a, 0], [-a, sh], [-a + 0.34, sh]];
  // A hollow sweep up to the step, and a round head from there.
  const [x0, x1] = [-a + 0.34, -a * 0.52];
  for (let i = 1; i <= n; i++) {
    const t = (i / n) * (Math.PI / 2);
    half.push([x0 + (x1 - x0) * Math.sin(t), sh + (st - sh) * (1 - Math.cos(t))]);
  }
  half.push([x1 + 0.1, st]);
  const r = -(x1 + 0.1);
  for (let i = 0; i < n; i++) {
    const t = Math.PI - (i / n) * (Math.PI / 2);
    half.push([Math.cos(t) * r, st + 0.1 + Math.sin(t) * (H - st - 0.1)]);
  }
  return [...half, [0, H], ...half.map(([x, y]): P2 => [-x, y]).reverse()];
}

const GOLD = 0xc4913f;
const BIG = 1.4;
/** One of the masks, about 0.85 m high, its middle at (x, y): `s` 1 laughs, -1 does not. */
function mask(o: Faces, x: number, y: number, z: number, s: 1 | -1, tilt: number, n: number): void {
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const at = (u: number, v: number, out: number): number[] => [x + BIG * (u * ct - v * st), y + BIG * (u * st + v * ct), z + BIG * out];
  const gold = (l: number): THREE.Color => col(GOLD, l);
  /** Its edge: broad over the brow, a chin below. */
  const rim = (a: number): P2 => [0.25 * Math.cos(a) * (Math.sin(a) < 0 ? 1 + 0.32 * Math.sin(a) : 1), Math.sin(a) < 0 ? 0.36 * Math.sin(a) : 0.23 * Math.sin(a)];
  const rings = [[1, 0], [0.82, 0.075], [0.45, 0.125], [0, 0.14]] as const;
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
    const p = (q: number, g: readonly [number, number]): number[] => {
      const [u, v] = rim((q / n) * Math.PI * 2);
      return at(u * g[0], v * g[0], g[1]);
    };
    const l = (q: number): THREE.Color => gold(0.62 + 0.3 * Math.sin((q / n) * Math.PI * 2) + 0.12 * j);
    o.tri(p(i, rings[j - 1]!), p(i + 1, rings[j - 1]!), p(i + 1, rings[j]!), l(i), l(i + 1), l(i + 1));
    if (j < rings.length - 1) o.tri(p(i, rings[j - 1]!), p(i + 1, rings[j]!), p(i, rings[j]!), l(i), l(i + 1), l(i));
  }
  // Eyes and mouth: crescents, dark, that go up or down with its mood.
  const dark = col(0x1a120c);
  const moon = (cx: number, cy: number, w: number, bend: number, fat: number): void => {
    const N = 6;
    const e = (i: number, up: number): number[] => {
      const t = (i / N) * 2 - 1;
      return at(cx + t * w, cy + bend * t * t + up * fat * (1 - t * t), 0.152);
    };
    for (let i = 0; i < N; i++) {
      o.tri(e(i, -1), e(i + 1, -1), e(i + 1, 1), dark);
      o.tri(e(i, -1), e(i + 1, 1), e(i, 1), dark);
    }
  };
  for (const e of [-1, 1]) moon(e * 0.1, 0.045, 0.062, s > 0 ? -0.03 : 0.018, 0.022);
  moon(0, s > 0 ? -0.17 : -0.13, 0.115, s > 0 ? 0.085 : -0.085, 0.034);
  // Brows and a nose, that catch the light.
  for (const e of [-1, 1]) {
    const b = (t: number, up: number): number[] => at(e * (0.035 + 0.14 * t), 0.105 + up + (s > 0 ? 0.03 * Math.sin(t * Math.PI) : 0.05 * (1 - t)), 0.155 - 0.05 * t);
    for (const [t0, t1] of [[0, 0.5], [0.5, 1]] as const) {
      const q = e > 0 ? [b(t0, 0), b(t1, 0), b(t1, 0.022), b(t0, 0.022)] : [b(t1, 0), b(t0, 0), b(t0, 0.022), b(t1, 0.022)];
      o.tri(q[0]!, q[1]!, q[2]!, gold(1.3));
      o.tri(q[0]!, q[2]!, q[3]!, gold(1.3));
    }
  }
  o.tri(at(-0.03, -0.06, 0.13), at(0, -0.06, 0.2), at(0, 0.08, 0.14), gold(1.25));
  o.tri(at(0, -0.06, 0.2), at(0.03, -0.06, 0.13), at(0, 0.08, 0.14), gold(0.8));
}

/** On a front `w` long, over its parapet at `top`; in the stone `mat` of its trim. */
export function theatreCrown(k: Kit, w: number, top: number, p: Playhouse, mat: string, tone: number): void {
  if ((p.i % 2 === 0 && p.n > 1) || w < CROWN.least) return;
  const wide = Math.min(CROWN.most, w - 0.9);
  const n = k.lean ? 3 : 9;
  const edge = crownEdge(wide, n);
  k.move(w / 2, top + 0.06, 0, () => {
    const face = new THREE.Shape(edge.map(([x, y]) => new THREE.Vector2(x, y)));
    k.add(mat, new THREE.ExtrudeGeometry(face, { depth: CROWN.back + 0.02, bevelEnabled: false }).translate(0, 0, -CROWN.back), tone);
    // The moulding along its edge: out over the face, in two steps.
    const inner = (d: number): THREE.Vector2[] => edge.map(([x, y]) => new THREE.Vector2(x * (1 - (2 * d) / wide), Math.max(0, y - (y > 0.01 ? d : 0))));
    for (const [d, z] of k.lean ? [[0.13, 0.13]] as const : [[0.2, 0.07], [0.11, 0.14]] as const) {
      const ring = new THREE.Shape([...edge.map(([x, y]) => new THREE.Vector2(x, y)), ...inner(d).reverse()]);
      k.add(mat, new THREE.ExtrudeGeometry(ring, { depth: z + 0.02, bevelEnabled: false }).translate(0, 0, 0), tone);
    }
    k.box(mat, 0, -0.06, -0.09, wide + 0.12, 0.12, 0.5, tone);
    // An urn on each shoulder.
    for (const s of [-1, 1]) {
      const x = s * (wide / 2 - 0.17);
      let y = 0.42;
      for (const [r0, r1, h] of k.lean ? [[0.1, 0.06, 0.18], [0.07, 0.18, 0.2], [0.18, 0.03, 0.34]] as const : [[0.15, 0.15, 0.08], [0.06, 0.05, 0.1], [0.07, 0.17, 0.2], [0.17, 0.14, 0.1], [0.18, 0.18, 0.04], [0.13, 0.02, 0.2]] as const) {
        k.tube(mat, x, y, -0.13, r0, r1, h, tone, k.lean ? 5 : 12);
        y += h;
      }
    }
    k.fine(() => {
      const o = new Faces();
      mask(o, -0.37, 1.13, 0.02, 1, 0.14, 14);
      mask(o, 0.37, 0.98, 0.05, -1, -0.14, 14);
      // Two ribbons from under them.
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
        const q = (t: number, v: number): number[] => [s * (0.52 + t * 0.95), 0.62 - 0.1 * t + 0.05 * Math.sin(t * 9) + v, 0.05 + 0.02 * Math.cos(t * 9)];
        const [a, b] = [i / 6, (i + 1) / 6];
        const [l, r] = s > 0 ? [a, b] : [b, a];
        const c = col(GOLD, 0.8 + 0.3 * Math.cos(((a + b) / 2) * 9));
        o.tri(q(l, 0), q(r, 0), q(r, 0.1), c);
        o.tri(q(l, 0), q(r, 0.1), q(l, 0.1), c);
      }
      o.put(k);
      // Bulbs along its edge, as on the canopy.
      const path = edge.slice(2, -2);
      let left = 0.1;
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1]!, path[i]!];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (; left < long; left += 0.23) {
          const t = left / long;
          k.add('bulb', new THREE.OctahedronGeometry(0.036).translate((a[0] + (b[0] - a[0]) * t) * 0.982, a[1] + (b[1] - a[1]) * t - 0.055, CROWN.out + 0.02), 0xffe2a8);
        }
        left -= long;
      }
    });
    k.afar(() => k.box('brass', 0, 0.68, 0.06, 0.9, 0.5, 0.08, 0xb8924a));
  });
}

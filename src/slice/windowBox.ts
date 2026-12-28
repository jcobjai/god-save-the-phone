import * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import type { Kit } from './kit';
import { type TreeLeaf, leafBlades } from './tree';

/**
 * GFX-MAP, step 270: a window box: a trough of earth with leaves standing thick in it, some hanging over its front, and
 * round flowers held out of them on every side but the window's. One house has one planting, as if one person saw to it.
 */
export interface Planting {
  leaf: number;
  /** The colours of its flowers, the first the more. */
  flowers: readonly number[];
  /** The share of its leaves that hang. */
  hang: number;
}
type V3 = [number, number, number];
const unit = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** One round flower at `at`, looking along `face`: five petals, `size` m each, into `of`. */
export function bloom(of: TreeLeaf[], at: V3, face: V3, size: number, turn: number, tone: number): void {
  const u = unit(...cross(face, Math.abs(face[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(face, u);
  for (let q = 0; q < 5; q++) {
    const a = turn + (q / 5) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    of.push({ at, out: face, along: unit(u[0] * c + v[0] * s + face[0] * 0.3, u[1] * c + v[1] * s + face[1] * 0.3, u[2] * c + v[2] * s + face[2] * 0.3), size, tone });
  }
}

/** Step 276: one flower for several, from across the street: a square at `at` looking along `face`, `size` m across. */
export function dab(k: Kit, mat: string, at: V3, face: V3, size: number, color: number): void {
  const g = new THREE.PlaneGeometry(size, size).rotateZ(Math.PI / 4);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...face)));
  k.add(mat, g.translate(...at), color);
}

/** Step 271: a small bunch in a pot whose rim is at (x, y, z), as on a cafe table. */
export function posy(k: Kit, x: number, y: number, z: number, colours: readonly number[], r: Rng): void {
  const leaves: TreeLeaf[] = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    leaves.push({ at: [x + Math.cos(a) * 0.02, y - 0.01, z + Math.sin(a) * 0.02], out: unit(Math.cos(a), 0.6, Math.sin(a)), along: unit(Math.cos(a), 0.7 + r.next(), Math.sin(a)), size: 0.07 + r.next() * 0.03, tone: 0.75 + r.next() * 0.4 });
  }
  leafBlades(k, leaves, () => 1, 0x4f7a38);
  for (let i = 0; i < 4; i++) {
    const [a, out] = [i * 2.1 + r.next(), i ? 0.045 : 0];
    const of: TreeLeaf[] = [];
    bloom(of, [x + Math.cos(a) * out, y + 0.07 + r.next() * 0.03, z + Math.sin(a) * out], unit(Math.cos(a) * (i ? 0.8 : 0.1), 1, Math.sin(a) * (i ? 0.8 : 0.1)), 0.03 + r.next() * 0.008, a, 0.9 + r.next() * 0.2);
    leafBlades(k, of, () => 1, colours[i % colours.length]!, 'leaf', true);
  }
}

/** Its foot at (x, y), its middle `z` m out from the wall, `w` m long. */
export function windowBox(k: Kit, x: number, y: number, z: number, w: number, r: Rng, p: Planting): void {
  const B = GFX.windowBox;
  const top = y + B.high;
  k.box('paint', x, y, z, w, B.high, B.deep, B.trough, 0.015);
  // The dark of the plants' inside, which is also all there is of them from far off.
  k.add('leaf', new THREE.CylinderGeometry(B.deep * 0.4, B.deep * 0.4, w * 0.92, 6, 1).rotateZ(Math.PI / 2).scale(1, B.heart / (B.deep * 0.4), 1).translate(x, top, z), p.leaf, () => B.dark);
  const across = (over: number): number => x + (r.next() - 0.5) * (w + over);
  const leaves: TreeLeaf[] = [];
  for (let i = 0; i < w * B.leaves; i++) {
    const size = B.leaf[0] + r.next() * (B.leaf[1] - B.leaf[0]);
    const side = r.next() - 0.5;
    const tone = 0.75 + 0.55 * r.next();
    if (r.next() < p.hang) {
      const down = r.next();
      leaves.push({ at: [across(-0.04), top + 0.02 - down * B.drop, z + B.deep * 0.5 + 0.015 + 0.03 * r.next()], out: unit(side * 0.6, 0.45, 1), along: unit(side * 0.9, -0.55 - 0.5 * down, 0.55 - 0.3 * down), size, tone: tone * (1 - 0.25 * down) });
    } else {
      const deep = r.next();
      leaves.push({ at: [across(-0.06), top + r.next() * 0.09, z + (deep - 0.45) * B.deep * 0.8], out: unit(side * 0.5, 0.7, 0.55), along: unit(side * 1.6, 0.8 + 0.5 * r.next(), (deep - 0.3) * 1.3), size: size * 1.25, tone });
    }
  }
  const petals: TreeLeaf[][] = p.flowers.map(() => []);
  for (let i = 0; i < w * B.blooms; i++) {
    const which = r.next() < 0.62 ? 0 : Math.min(petals.length - 1, 1 + r.int(petals.length));
    const of = petals[which]!;
    const low = r.next() < p.hang * 0.8;
    const at: V3 = low
      ? [across(-0.08), top - r.next() * B.drop * 0.7, z + B.deep * 0.5 + 0.06]
      : [across(-0.06), top + 0.07 + r.next() * 0.13, z + (r.next() - 0.35) * B.deep];
    const face = unit((r.next() - 0.5) * 1.1, low ? 0.3 : 0.45 + 0.7 * r.next(), 0.9);
    const size = B.petal * (0.8 + 0.45 * r.next());
    const turn = r.next() * Math.PI;
    bloom(of, at, face, size, turn, 0.82 + 0.3 * r.next());
    if (i % B.far.of === 0) k.afar(() => dab(k, 'leaf', at, face, B.far.size, p.flowers[which]!));
  }
  // (Leaves this small are nothing from over the road.)
  k.fine(() =>
    k.blowing(top, GFX.beds.wind, () => {
      // Lighter towards the tips of what stands up, darker down in the box.
      leafBlades(k, leaves, (q) => 0.62 + 0.4 * Math.min(1, Math.max(0, (q.y - top) / 0.18)), p.leaf, 'blown');
      petals.forEach((list, i) => list.length && leafBlades(k, list, () => 1, p.flowers[i]!, 'blown', true));
    }),
  );
}

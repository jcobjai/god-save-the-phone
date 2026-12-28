import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { pointInRing, signedArea } from '../map/geom2d';
import type { NavData } from '../map/types';
import { Kit } from './kit';
import type { Piece } from './signature';
import { type TreeLeaf, leafBlades } from './tree';
import type { MergePlan } from './merge';

/**
 * GFX-MAP, step 162: the squares' flower beds (`nav.beds`): dark earth inside a clipped hedge of box, planted in bands of
 * one colour each, the tallest in the middle. The town shows each when the camera is near, as it does the landmarks.
 */

type XZ = readonly [number, number];
type V3 = [number, number, number];
const B = GFX.beds;

/** A ring drawn `d` metres further in; corners stay corners. */
export function inset(ring: readonly XZ[], d: number): [number, number][] {
  const turn = signedArea(ring as [number, number][]) > 0 ? 1 : -1;
  return ring.map((p, i) => {
    const [a, b] = [ring[(i + ring.length - 1) % ring.length]!, ring[(i + 1) % ring.length]!];
    const n = (q: XZ, r: XZ): [number, number] => {
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
      return [(-(r[1] - q[1]) / l) * turn, ((r[0] - q[0]) / l) * turn];
    };
    const [u, v] = [n(a, p), n(p, b)];
    // (A very sharp corner is cut short, or its point would run off across the bed.)
    const k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
}

const edgeGap = (ring: readonly XZ[], x: number, z: number): number =>
  Math.min(...ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k);
  }));

export interface Plant {
  x: number;
  z: number;
  /** Which band it is in, from the edge in. */
  band: number;
}

/** Where everything is planted: rows along the bed's longest side, each plant a little out of line. */
export function bedPlants(ring: readonly XZ[], seed: number): Plant[] {
  const r = new Rng(B.seed + seed);
  let [ux, uz, most] = [1, 0, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > most) [ux, uz, most] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l];
  });
  const [cx, cz] = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  const n = Math.ceil(Math.max(...ring.map((p) => Math.hypot(p[0] - cx, p[1] - cz))) / B.apart);
  const out: Plant[] = [];
  for (let j = -n; j <= n; j++)
    for (let i = -n; i <= n; i++) {
      const [s, t] = [(i + (j % 2 ? 0.5 : 0) + (r.next() - 0.5) * 0.35) * B.apart, (j + (r.next() - 0.5) * 0.35) * B.apart];
      const [x, z] = [cx + ux * s - uz * t, cz + uz * s + ux * t];
      if (!pointInRing([x, z], ring as [number, number][])) continue;
      const d = edgeGap(ring, x, z) - B.hedge.wide - 0.08;
      if (d > 0) out.push({ x, z, band: Math.min(B.bands[0]!.length - 1, Math.floor(d / B.band)) });
    }
  return out;
}

export function flowerBed(k: Kit, ring: readonly XZ[], seed: number, y: number): void {
  const r = new Rng(B.seed * 3 + seed);
  const H = B.hedge;
  // Earth, a little heaped.
  const soil = [inset(ring, H.wide * 0.5), inset(ring, H.wide + 0.25)].map((q, i) => q.map(([x, z]): V3 => [x, y + (i ? 0.07 : 0.02), z]));
  const n = ring.length;
  const face = (a: V3, b: V3, c: V3, mat: string, color: number): void => {
    // Whichever way the ring goes round, up is up.
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0;
    k.poly(mat, up ? [a, b, c] : [a, c, b], color);
  };
  const flat = (q: V3[]): void => {
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(q.map((p) => new THREE.Vector2(p[0], p[2])), [])) face(q[a!]!, q[b!]!, q[c!]!, 'canvas', B.earth);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(soil[0]![i]!, soil[0]![j]!, soil[1]![j]!, 'canvas', B.earth);
    face(soil[0]![i]!, soil[1]![j]!, soil[1]![i]!, 'canvas', B.earth);
  }
  flat(soil[1]!);

  // The hedge: one clipped length all round, darker towards the foot, small leaves standing out of it.
  const profile = [[0, 0], [0.01, 0.8], [0.16, 1], [0.84, 1], [0.99, 0.8], [1, 0]] as const;
  const rings = profile.map(([w, h]) => inset(ring, w * H.wide).map(([x, z]): V3 => [x, y + h * H.high, z]));
  const pos: number[] = [];
  for (let q = 0; q + 1 < rings.length; q++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pos.push(...rings[q]![i]!, ...rings[q]![j]!, ...rings[q + 1]![j]!, ...rings[q]![i]!, ...rings[q + 1]![j]!, ...rings[q + 1]![i]!);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  const tone = (at: THREE.Vector3): number => 0.45 + 0.5 * Math.min(1, Math.max(0, (at.y - y) / H.high));
  k.add('crown', g, H.leaf, (at) => tone(at) * 0.6);
  const mid = inset(ring, H.wide / 2);
  const box: TreeLeaf[] = [];
  const unit = (a: number, b: number, c: number): V3 => {
    const l = Math.hypot(a, b, c) || 1;
    return [a / l, b / l, c / l];
  };
  mid.forEach((a, i) => {
    const b = mid[(i + 1) % n]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)];
    for (let q = 0; q < l * H.leaves; q++) {
      const s = r.next() * l;
      // Over the top and down both sides.
      const across = (r.next() - 0.5) * 1.9;
      const over = Math.min(1, Math.max(-1, across * 1.4));
      const h = Math.abs(across) < 0.6 ? H.high * 1.01 : H.high * (0.14 + 0.83 * r.next());
      const out = unit(-uz * over, 1 - Math.abs(over) * 0.8, ux * over);
      box.push({
        at: [a[0] + ux * s - uz * over * H.wide * 0.52, y + h, a[1] + uz * s + ux * over * H.wide * 0.52],
        out,
        along: unit(out[0] * 0.5 + (r.next() - 0.5) * 1.5, out[1] * 0.4 + (r.next() - 0.4), out[2] * 0.5 + (r.next() - 0.5) * 1.5),
        size: H.size[0] + r.next() * (H.size[1] - H.size[0]),
        tone: 0.7 + r.next() * 0.75,
      });
    }
  });
  leafBlades(k, box, tone, H.leaf, 'crown');

  // The planting.
  const colours = B.bands[seed % B.bands.length]!;
  const green: TreeLeaf[] = [];
  const petals = colours.map((): TreeLeaf[] => []);
  for (const p of bedPlants(ring, seed)) {
    const tall = B.tall[0] + (B.tall[1] - B.tall[0]) * (p.band / (colours.length - 1)) + (r.next() - 0.5) * 0.06;
    for (let q = 0; q < B.leaves; q++) {
      const a = r.next() * Math.PI * 2;
      const lift = 0.4 + r.next() * 1.3;
      const out = unit(Math.cos(a), 0.7, Math.sin(a));
      green.push({ at: [p.x + Math.cos(a) * 0.02, y + 0.05 + r.next() * tall * 0.45, p.z + Math.sin(a) * 0.02], out, along: unit(Math.cos(a), lift, Math.sin(a)), size: tall * (0.45 + 0.3 * r.next()), tone: 0.7 + 0.6 * r.next() });
    }
    const heads = 1 + r.int(B.heads);
    for (let f = 0; f < heads; f++) {
      const at: V3 = [p.x + (r.next() - 0.5) * 0.2, y + tall * (0.82 + 0.25 * r.next()), p.z + (r.next() - 0.5) * 0.2];
      const turn = r.next() * Math.PI;
      const tint = 0.75 + 0.4 * r.next();
      const size = B.petal * (0.8 + 0.5 * r.next());
      // Two rounds of petals, the inner one more upright.
      for (const [count, lift, long] of [[5, 0.25, 1], [3, 1.1, 0.7]] as const)
        for (let q = 0; q < count; q++) {
          const a = turn + (q / count) * Math.PI * 2;
          petals[p.band]!.push({ at, out: unit(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35), along: unit(Math.cos(a), lift, Math.sin(a)), size: size * long, tone: tint * (lift > 1 ? 1.12 : 0.92) });
        }
    }
  }
  k.blowing(y, B.wind, () => {
    leafBlades(k, green, (at) => 0.4 + 0.6 * Math.min(1, (at.y - y) / 0.25), B.green, 'blown');
    petals.forEach((list, i) => list.length && leafBlades(k, list, () => 1, colours[i]!, 'blown', true));
  });
}

/** All the map's, each a piece of its own. */
export function flowerBeds(nav: NavData, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece[] {
  return (nav.beds ?? []).map((ring, i) => {
    const k = new Kit();
    flowerBed(k, ring, i, nav.kerbHeight);
    const group = k.build(mats, plan);
    group.name = `bed_${i}`;
    return { id: 'bed', x: ring.reduce((s, p) => s + p[0], 0) / ring.length, z: ring.reduce((s, p) => s + p[1], 0) / ring.length, group };
  });
}

import * as THREE from 'three';
import { HOUSE_FLAG } from '../config';
import type { NavData, NavFlag } from '../map/types';
import { Kit } from './kit';
import type { MergePlan } from './merge';
import type { Piece } from './signature';
import { DEVICES } from './strings';

const F = HOUSE_FLAG;
type V3 = [number, number, number];

/** The flags of the map, but for those on a house with builders in: they are taken in. */
export function flagPlaces(nav: NavData): NavFlag[] {
  return (nav.flags ?? []).filter(([x, , z]) => !(nav.scaffolds ?? []).some(({ a, b }) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const along = (x - a[0]) * ux + (z - a[1]) * uz;
    return along > -F.long && along < len + F.long && Math.abs((z - a[1]) * ux - (x - a[0]) * uz) < 2;
  }));
}

/** Where the cloth is, `u` of the way out along the pole and `v` of the way down: in pleats that open as they fall, drawn in at the foot. */
function cloth(u: number, v: number, turn: number): V3 {
  const s = F.long * (F.from + (F.to - F.from) * u);
  const [y, z] = [s * Math.sin(F.rake), s * Math.cos(F.rake)];
  const mid = F.long * ((F.from + F.to) / 2) * Math.cos(F.rake);
  const a = u * F.pleats * Math.PI * 2 + turn;
  return [F.fold * v ** 0.6 * (Math.sin(a + v * 0.9) + 0.35 * Math.sin(a * 2.3 + 1)), y - v * F.deep * (1 - 0.05 * Math.cos(a)), z + (mid - z) * F.gather * v];
}

/** Triangles of (u, v) laid on the cloth, `lift` m off it to one side; what is under the pole by `v` is loose by as much. */
function lay(k: Kit, tris: readonly (readonly [number, number])[], turn: number, lift: number, color: number): void {
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const [p, q, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const [u, v] of tris) {
    const at = cloth(u, v, turn);
    p.fromArray(cloth(u + 0.01, v, turn)).sub(n.fromArray(at));
    q.fromArray(cloth(u, v + 0.01, turn)).sub(n);
    n.crossVectors(p, q).normalize();
    if (n.x * (lift || 1) < 0) n.negate();
    pos.push(at[0] + n.x * Math.abs(lift), at[1] + n.y * Math.abs(lift), at[2] + n.z * Math.abs(lift));
    nor.push(n.x, n.y, n.z);
    uv.push(0, Math.max(0, v) * F.deep * F.loose);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // Darker in the folds.
  k.add('valance', g, color, (at) => 0.84 + Math.max(-0.34, Math.min(0.16, (at.x * (lift < 0 ? -1 : 1)) / F.fold / 3.5)));
}

/** A flat shape cut fine enough to lie in the pleats. */
function cut(points: readonly (readonly [number, number])[], most: number): [number, number][] {
  const out: [number, number][] = [];
  const split = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): void => {
    const [ab, bc, ca] = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.abs(p![0] - q![0]) + 0.3 * Math.abs(p![1] - q![1]));
    const long = Math.max(ab!, bc!, ca!);
    if (long < most) return void out.push([a[0], a[1]], [b[0], b[1]], [c[0], c[1]]);
    const half = (p: readonly [number, number], q: readonly [number, number]): [number, number] => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (long === ab) (split(a, half(a, b), c), split(half(a, b), b, c));
    else if (long === bc) (split(b, half(b, c), a), split(half(b, c), c, a));
    else (split(c, half(c, a), b), split(half(c, a), a, b));
  };
  for (let i = 1; i + 1 < points.length; i++) split(points[0]!, points[i]!, points[i + 1]!);
  return out;
}

/** GFX-MAP, step 379: a flag on a raked pole, its foot at 0 and out along z: a gilt band at the hoist, a crown or a telephone on either side. */
export function houseFlag(k: Kit, i: number): void {
  const tip: V3 = [0, F.long * Math.sin(F.rake), F.long * Math.cos(F.rake)];
  k.rod('paint', [0, 0, 0], tip, 0.032, 0xe9e4d6, 8);
  k.ball('brass', tip[0], tip[1], tip[2], 0.075, 0xd6b060, 1, 10);
  k.box('iron', 0, -0.16, 0.02, 0.14, 0.34, 0.08, 0x1c1d20, 0.02);
  const turn = i * 1.9;
  const field = F.colours[i % F.colours.length]!;
  const grid = (v0: number, v1: number, rows: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let a = 0; a < F.across; a++)
      for (let b = 0; b < rows; b++) {
        const [u0, u1, w0, w1] = [a / F.across, (a + 1) / F.across, v0 + ((v1 - v0) * b) / rows, v0 + ((v1 - v0) * (b + 1)) / rows];
        out.push([u0, w0], [u0, w1], [u1, w1], [u0, w0], [u1, w1], [u1, w0]);
      }
    return out;
  };
  k.flying(() => {
    lay(k, grid(0, 0.08, 1), turn, 0, F.gilt);
    lay(k, grid(0.08, 0.92, 5), turn, 0, field);
    lay(k, grid(0.92, 1, 1), turn, 0, F.gilt);
    const wide = F.long * (F.to - F.from) * Math.cos(F.rake);
    for (const s of [1, -1])
      DEVICES[i % 2]!.forEach(([c, l], j) => {
        // (Seen the right way round from either side.)
        const points = l.map(([a, b]) => [0.5 - (s * a * F.device) / wide, 0.5 - (b * F.device) / F.deep] as const);
        lay(k, cut(points, 1 / F.across), turn, s * (0.014 + j * 0.002), c === 'field' ? field : c === 'gilt' ? F.gilt : F.cream);
      });
  });
}

/** All of them, each a piece of its own. */
export function buildHouseFlags(nav: NavData, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece[] {
  return flagPlaces(nav).map(([x, y, z, nx, nz], i) => {
    const k = new Kit();
    k.move(x, y, z, () => houseFlag(k, i), Math.atan2(nx, nz));
    const group = k.build(mats, plan);
    group.name = `flag_${i}`;
    return { id: `flag${i}`, x, z, group, see: F.see };
  });
}

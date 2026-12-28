import * as THREE from 'three';
import { GFX } from '../config';
import { type Underside, holds } from '../map/undersides';
import { type Kit, wallFrame } from './kit';

/**
 * GFX-MAP, step 699: what carries the storeys that stand out over the pavement. There was nothing: twenty metres of brick
 * hung in the air on beams that ended at a wall. Between the windows of the house below there are cast-iron brackets, each on
 * a stone, as under a railway's canopy: a leg down the wall, a sweep out to the beams, a ring in the corner between.
 */
const [IRON, EDGE, STONE] = [0x4a5650, 0x5c6a62, 0xcfcabd] as const;
export const UNDERPIN = { leg: 1.15, arm: 1.35, least: 0.5 } as const;

/** Where one can stand: between two windows of a front, and which way that looks. */
export interface Pier { x: number; z: number; nx: number; nz: number }

/** Under a beam that runs along +x from the wall at x = 0, `long` m free; its underside at `y`. */
export function underpin(k: Kit, long: number, y: number): void {
  const [a, h] = [Math.min(UNDERPIN.arm, long * 0.8), UNDERPIN.leg * Math.min(1, 0.55 + long * 0.3)];
  if (a < UNDERPIN.least) return;
  const T = 0.075;
  k.box('iron', 0.035, y - h, 0, 0.07, h, 0.13, IRON);
  k.box('iron', a / 2, y - 0.05, 0, a, 0.05, 0.13, IRON);
  // The sweep: from the foot of the leg, hollow side to the street, up to the end of the arm.
  const n = k.lean ? 7 : 12;
  const at = (t: number, out: number): THREE.Vector2 => {
    const q = (t * Math.PI) / 2;
    return new THREE.Vector2(a - (a - 0.05) * Math.cos(q) + out * Math.cos(q), y - h + (h - 0.05) * Math.sin(q) - out * Math.sin(q));
  };
  const sweep = [...Array.from({ length: n + 1 }, (_, i) => at(i / n, 0)), ...Array.from({ length: n + 1 }, (_, i) => at(1 - i / n, 0.075))].map((p) => new THREE.Vector2(Math.min(a, Math.max(0, p.x)), Math.min(y, p.y)));
  k.add('iron', new THREE.ExtrudeGeometry(new THREE.Shape(sweep), { depth: T, bevelEnabled: false }).translate(0, 0, -T / 2), EDGE);
  k.fine(() => {
    // A ring in the corner.
    const r = Math.min(a, h) * 0.135;
    k.add('iron', new THREE.TorusGeometry(r, 0.022, 4, k.lean ? 12 : 20).translate(0.07 + r + 0.02, y - 0.05 - r - 0.02, 0), EDGE);
    k.ball('iron', 0.09, y - h - 0.02, 0, 0.055, IRON, 1.2, 7);
  });
  // The stone it stands on.
  k.box('portland', 0.09, y - h - 0.2, 0, 0.2, 0.2, 0.3, STONE, 0.02);
  k.box('portland', 0.06, y - h - 0.32, 0, 0.13, 0.12, 0.22, STONE, 0.02);
}

/** Those of `piers` that are under `u`, each as long as there is something over it; built about (cx, cz). */
export function underpinned(k: Kit, u: Underside, piers: readonly Pier[], [cx, cz]: readonly [number, number]): void {
  const y = u.y - GFX.soffit.drop;
  for (const p of piers) {
    let long = 0;
    const under = (d: number): boolean => holds(u.tris, p.x + p.nx * d, p.z + p.nz * d);
    // (Its sheet may begin a little out from the wall that was built.)
    const from = [0.2, 0.4, 0.6].find(under);
    while (from !== undefined && long < 3 && (long < from || under(long + 0.1))) long += 0.1;
    if (long * 0.8 < UNDERPIN.least) continue;
    const at = (d: number): [number, number] => [p.x + p.nx * d - cx, p.z + p.nz * d - cz];
    k.at(wallFrame(at(0), at(1), 0).frame, () => {
      const web = GFX.soffit.beam;
      k.box('iron', long / 2, y - web, 0, long, web, 0.05, IRON);
      underpin(k, long, y - web);
    });
  }
}

/** The places between the windows of a front from a to b, its outside at (-dz, dx): every other one, and none at its ends, where the pipes are. */
export function piersOf(a: readonly [number, number], b: readonly [number, number], bays: number, margin: number): Pier[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return Array.from({ length: Math.max(0, Math.floor(bays / 2)) }, (_, i) => {
    const s = margin + ((L - margin * 2) * (i * 2 + 1)) / bays;
    return { x: a[0] + dx * s, z: a[1] + dz * s, nx: -dz, nz: dx };
  });
}

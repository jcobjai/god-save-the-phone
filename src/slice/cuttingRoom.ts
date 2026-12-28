import * as THREE from 'three';
import { Faces, col } from './faces';
import { drape, fittedCounter } from './fittings';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 657: a tailor's shop was a dark wall with small dark things on it, and a table on four pegs. The cloth now
 * lies in a wall of walnut, in the colours cloth is sold in, and is cut on a panelled table with a length of it over the edge.
 */
export const CLOTHS = [0x7e3a36, 0x3f5c86, 0xb08a58, 0x4d7252, 0xa9a49a, 0x6e4a72, 0xc2a35a, 0x5f7f90, 0x8a5a3a, 0xcfc4ac] as const;
const [WALNUT, LIGHT, GILT] = [0x6b4527, 0x8a5e38, 0xc39a45];
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;

/** The wall the shelves are in: boards from x0 to x1 before the wall at `back`, uprights between the places, a cornice. */
export function clothWall(k: Kit, shade: Shade, x0: number, x1: number, back: number): void {
  const [w, x] = [x1 - x0, (x0 + x1) / 2];
  k.box('shop', x, 0.1, back + 0.02, w, 2.66, 0.03, WALNUT, 0, (p, n) => shade(p, n) * (0.62 + 0.12 * p.y));
  k.box('shop', x, 0, back + 0.24, w, 0.2, 0.42, LIGHT, 0, shade);
  k.box('shop', x, 2.74, back + 0.24, w + 0.08, 0.1, 0.47, LIGHT, 0, shade);
  k.fine(() => {
    k.box('shop', x, 2.84, back + 0.3, w + 0.16, 0.05, 0.58, LIGHT, 0, shade);
    k.box('shop', x, 2.755, back + 0.48, w + 0.06, 0.02, 0.006, GILT, 0);
  });
  const n = Math.max(1, Math.round(w / 1.26));
  for (let i = 0; i <= n; i++) k.box('shop', x0 + 0.03 + ((w - 0.06) * i) / n, 0.2, back + 0.24, 0.05, 2.54, 0.42, LIGHT, 0, shade);
}

/** The table, its middle at (x, z), `w` long: panelled, a length of `cloth` on it and over its front, and what one cuts with. */
export function cuttingTable(k: Kit, shade: Shade, x: number, z: number, w: number, cloth: number, look: number): void {
  if (w < 0.6) return;
  const [h, d] = [0.88, 0.8];
  fittedCounter(k, shade, x, z, w, h, d, WALNUT, 0xb98a55, look);
  const [cx, cw] = [x - w * 0.12, w * 0.56];
  const top = h + 0.045;
  k.box('shop', cx, top, z, cw, 0.012, d - 0.04, cloth, 0, shade);
  k.fine(() => {
    drape(k, cx, top + 0.012, z + d / 2 + 0.045, cw, 0.42, cloth, undefined, look);
    const o = new Faces();
    const y = top + 0.016;
    // The pattern, in paper, and chalk round it.
    const at = (u: number, v: number): number[] => [cx + u * cw, y, z + v * d];
    const leaf = [[-0.36, 0.3], [0.02, 0.32], [0.06, 0.05], [0.0, -0.1], [-0.1, -0.3], [-0.3, -0.32], [-0.38, -0.05]];
    for (let i = 1; i + 1 < leaf.length; i++) o.tri(at(...(leaf[0] as [number, number])), at(...(leaf[i] as [number, number])), at(...(leaf[i + 1] as [number, number])), col(0xe2cfa0));
    // A tape that has been let go of: along the table, and over the end of it.
    let [px, pz] = [cx + cw * 0.14, z + 0.2];
    for (let i = 1; i < 14; i++) {
      const [qx, qz] = [cx + cw * (0.14 + i * 0.026), z + 0.2 - i * 0.02 + Math.sin(i * 0.9) * 0.05];
      const c = col(i % 2 ? 0xf0c83a : 0xe4b52a);
      o.tri([px, y + 0.004, pz - 0.012], [qx, y + 0.004, qz - 0.012], [qx, y + 0.004, qz + 0.012], c);
      o.tri([px, y + 0.004, pz - 0.012], [qx, y + 0.004, qz + 0.012], [px, y + 0.004, pz + 0.012], c);
      [px, pz] = [qx, qz];
    }
    o.put(k);
    // Bolts at the end of it, waiting.
    for (let i = 0; i < 3; i++) {
      const [bx, by, bz] = [x + w / 2 - 0.22, top + 0.07 + (i === 2 ? 0.11 : 0), z + (i === 2 ? 0 : i ? 0.075 : -0.075)];
      k.add('shop', new THREE.CylinderGeometry(0.07, 0.07, 0.34, 8, 1, true).rotateZ(Math.PI / 2).translate(bx, by, bz), CLOTHS[(look + i * 3) % CLOTHS.length]!, (p, n) => shade(p, n) * (0.7 + 0.4 * Math.max(0, n.y)));
      k.add('shop', new THREE.CircleGeometry(0.068, 8).rotateY(-Math.PI / 2).translate(bx - 0.17, by, bz), 0xc9ab78, shade);
    }
  });
}

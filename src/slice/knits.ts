import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 590: folded clothes in a pile, on the shelves and tables of clothes shops and launderettes. Each was a brick; now
 * it is folded round towards the shop, dark beneath, a hair out of true, and the one on top shows its collar.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = readonly [number, number, number];

/** The pile's foot at (x, y), its middle at z; each `w` wide, `h` high, `d` deep; a colour apiece from the bottom; `seed` tells it from the next. */
export function foldedPile(k: Kit, shade: Shade, x: number, y: number, z: number, w: number, h: number, d: number, colors: readonly number[], seed: number): void {
  colors.forEach((c, i) => {
    const of = (salt: number): number => hash01(seed * 31 + i * 7 + salt);
    const top = i === colors.length - 1;
    const half = (w / 2) * (0.95 + of(1) * 0.07);
    const front = d / 2 - 0.012 + of(2) * 0.014;
    const pos: number[] = [];
    const face = (...f: P[]): void => { for (let j = 1; j + 1 < f.length; j++) pos.push(...f[0]!, ...f[j]!, ...f[j + 1]!); };
    // Up the fold: tucked in beneath, out, and in again over the top; its ends hang a little.
    const line = [[0, -0.014], [h * 0.42, 0.012], [h, -0.016]] as const;
    for (let j = 1; j < line.length; j++) {
      const [[a, p], [b, q]] = [line[j - 1]!, line[j]!];
      face([-half, a, front + p], [half, a, front + p], [half, b, front + q], [-half, b, front + q]);
    }
    for (const s of [-1, 1]) face([s * half, 0, front - 0.014], [s * half, 0, -d / 2], [s * half, h, -d / 2], [s * half, h, front - 0.016]);
    face([-half, h, front - 0.016], [half, h, front - 0.016], [half, h, -d / 2], [-half, h, -d / 2]);
    const turn = (of(3) - 0.5) * 0.09;
    k.move(x + (of(4) - 0.5) * 0.014, y + i * h, z, () => {
      k.add('shop', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), c, (p, n) => shade(p, n) * (p.y < h * 0.1 ? 0.42 : p.y > h * 0.9 ? (Math.abs(n.y) > 0.9 ? 1.04 : 0.86) : 1));
      if (top) k.fine(() => {
        // The neck of it, and the neck's inside.
        const [r, back] = [w * 0.2, d * 0.12];
        k.add('shop', new THREE.CircleGeometry(r, 6).scale(1, 0.55, 1).rotateX(-Math.PI / 2).translate(0, h + 0.003, -back), c, (p, n) => shade(p, n) * 0.5);
        k.add('shop', new THREE.RingGeometry(r, r * 1.22, 4, 1, Math.PI, Math.PI).scale(1, 0.55, 1).rotateX(-Math.PI / 2).translate(0, h + 0.005, -back), c, (p, n) => shade(p, n) * 0.8);
      });
    }, turn);
  });
}

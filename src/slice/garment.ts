import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 543: clothes as they hang in a shop. Its paint takes no light, so the folds are in the colours; one on a hanger is as
 * many triangles as the plank it was.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = readonly [number, number, number];

const skin = (faces: readonly (readonly P[])[]): THREE.BufferGeometry => {
  const pos: number[] = [];
  for (const f of faces) for (let i = 1; i + 1 < f.length; i++) for (const p of [f[0]!, f[i]!, f[i + 1]!]) pos.push(...p);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
};

/** One thing on a hanger, seen edge on from the shop (+z), the rail along x: shoulder, sleeve, and the body behind it. Hangs from y. */
export function onHanger(k: Kit, shade: Shade, x: number, y: number, z: number, color: number, long: number, turn: number): void {
  const half = 0.03;
  const cuff = Math.min(0.58, long - 0.08);
  // [down, how far the fold comes out]
  const line = [[0.02, 0.06], [0.1, 0.18], [cuff, 0.2], [cuff + 0.03, 0.15], [long, 0.165]] as const;
  const faces: P[][] = [];
  for (const s of [-1, 1]) {
    for (let i = 1; i < line.length; i++) {
      const [[a, p], [b, q]] = [line[i - 1]!, line[i]!];
      faces.push([[0, -a, p], [0, -b, q], [s * half, -b, q - 0.05], [s * half, -a, p - 0.05]]);
    }
    faces.push([[s * half, -0.02, 0.01], [s * half, -0.02, -0.06], [s * half, -0.1, -0.18], [s * half, -0.1, 0.13]]);
    faces.push([[s * half, -0.1, 0.13], [s * half, -0.1, -0.18], [s * half, -long, -0.18], [s * half, -long, 0.115]]);
  }
  k.move(x, y, z, () => k.add('shop', skin(faces), color, (p, n) => {
    const under = Math.abs(p.y + cuff + 0.03) < 0.001 ? 0.72 : 1;
    return shade(p, n) * (1 - 0.45 * (Math.abs(p.x) / half)) * (1.04 - 0.26 * Math.min(1, -p.y)) * under;
  }), turn);
}

/** A shirt pinned up face on, its collar at y; `which` sets how it creases. */
export function onWall(k: Kit, shade: Shade, x: number, y: number, z: number, color: number, which: number): void {
  const rows = [[0, 0.1], [0.05, 0.205], [0.17, 0.215], [0.32, 0.21], [0.48, 0.215], [0.64, 0.225]] as const;
  const [cols, faces]: [number, P[][]] = [6, []];
  const at = (r: number, c: number): P => {
    const u = (c / cols) * 2 - 1;
    const [down, half] = rows[r]!;
    // (The neck is cut out of the top row.)
    return [u * half, -down - (r ? 0 : 0.055 * (1 - u * u)), 0.03 * (1 - u * u)];
  };
  for (let r = 1; r < rows.length; r++) for (let c = 0; c < cols; c++) faces.push([at(r - 1, c), at(r, c), at(r, c + 1), at(r - 1, c + 1)]);
  for (const s of [-1, 1]) faces.push([[s * 0.2, -0.045, 0.004], [s * 0.36, -0.2, 0], [s * 0.275, -0.27, 0], [s * 0.21, -0.17, 0.004]]);
  k.move(x, y, z, () => {
    k.add('shop', skin(faces), color, (p, n) => {
      const u = p.x / 0.21;
      const crease = Math.sin(u * 5 + which * 1.7 - p.y * 9) * 0.09 * Math.min(1, -p.y * 2.4);
      const sleeve = Math.abs(u) > 1.12 ? 0.86 : 1;
      return shade(p, n) * sleeve * (0.98 - 0.2 * u * u * Math.min(1, -p.y * 3) - 0.14 * -p.y + crease);
    });
    // The collar, a shade darker, and what is seen of the inside of the back.
    const neck = Array.from({ length: 5 }, (_, c): P => { const u = c / 2 - 1; return [u * 0.1, -0.055 * (1 - u * u), 0.032 * (1 - u * u)]; });
    k.add('shop', skin(neck.slice(1).map((b, i): P[] => { const a = neck[i]!; return [a, [a[0] * 1.12, a[1] - 0.018, a[2] + 0.002], [b[0] * 1.12, b[1] - 0.018, b[2] + 0.002], b]; })), color, (p, n) => shade(p, n) * 0.66);
    k.add('shop', skin([[[-0.1, 0, 0], ...neck.slice(1, 4).map((q): P => [q[0], q[1], 0]), [0.1, 0, 0]]]), color, (p, n) => shade(p, n) * 0.42);
  });
}

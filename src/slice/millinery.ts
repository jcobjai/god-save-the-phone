import * as THREE from 'three';
import type { Kit } from './kit';

/** GFX-MAP, step 644: hats, in felt and straw. Each is a stack of ovals, bent; it stands on y 0, its front to +z. */
interface Shape {
  /** From the brim's edge up: half its width, half its length, height. */
  rings: readonly (readonly [rx: number, rz: number, y: number])[];
  /** Which ring the ribbon starts from (to the next), or none. */
  ribbon?: number;
  /** How the brim's edge rises and falls, by the way it faces; how far the crown is pinched, before. */
  bend?: (a: number) => number;
  pinch?: number;
  trim: 'flower' | 'feather' | 'bow' | 'stalk' | 'stripe' | 'pin';
}
const SHAPES: readonly Shape[] = [
  // For the sun: a wide soft brim, a low crown.
  { rings: [[0.2, 0.215, 0.012], [0.15, 0.165, 0.022], [0.088, 0.102, 0.014], [0.088, 0.102, 0.045], [0.076, 0.088, 0.092], [0.04, 0.05, 0.108]], ribbon: 2, bend: (a) => 0.016 * Math.sin(a * 3 + 0.6), trim: 'flower' },
  // For the opera: tall, waisted, the brim curled up at the sides.
  { rings: [[0.145, 0.165, 0], [0.12, 0.14, -0.006], [0.085, 0.1, 0.004], [0.081, 0.095, 0.04], [0.088, 0.102, 0.165], [0.08, 0.094, 0.172]], ribbon: 2, bend: (a) => 0.034 * Math.cos(a) ** 2, trim: 'pin' },
  // A trilby: snapped down before, up behind, its crown pinched.
  { rings: [[0.142, 0.162, 0.006], [0.12, 0.138, 0.006], [0.086, 0.103, 0.004], [0.084, 0.1, 0.036], [0.066, 0.088, 0.108], [0.026, 0.055, 0.092]], ribbon: 2, bend: (a) => 0.02 * Math.cos(a) ** 2 - 0.022 * Math.sin(a), pinch: 0.34, trim: 'feather' },
  // A cloche: a bell.
  { rings: [[0.122, 0.132, -0.012], [0.106, 0.118, 0.012], [0.096, 0.108, 0.03], [0.094, 0.106, 0.058], [0.078, 0.09, 0.108], [0.042, 0.05, 0.13]], ribbon: 2, bend: (a) => -0.016 * Math.sin(a), trim: 'bow' },
  // A beret, all to one side.
  { rings: [[0.082, 0.088, 0], [0.084, 0.09, 0.014], [0.134, 0.138, 0.03], [0.142, 0.146, 0.05], [0.11, 0.114, 0.074], [0.05, 0.052, 0.08]], bend: () => 0, trim: 'stalk' },
  // A boater: flat every way.
  { rings: [[0.15, 0.17, 0.004], [0.12, 0.14, 0.006], [0.086, 0.102, 0.005], [0.086, 0.102, 0.05], [0.086, 0.102, 0.074], [0.05, 0.06, 0.078]], ribbon: 2, trim: 'stripe' },
];
export const HATS = SHAPES.length;
/** As the light falls on one tipped to the street. */
const felt = (p: THREE.Vector3, n: THREE.Vector3): number => (0.44 + 0.62 * Math.max(0, n.x * 0.2 + n.y * 0.9 - n.z * 0.38)) * (p.y < 0.03 && Math.hypot(p.x, p.z) < 0.12 ? 0.8 : 1);
const N = 10;

function rounds(k: Kit, rings: readonly (readonly [number, number, number])[], at: (a: number, r: readonly [number, number, number], i: number) => readonly [number, number, number], cap: number | null, c: number): void {
  const pos: number[] = [];
  const idx: number[] = [];
  rings.forEach((r, i) => {
    for (let j = 0; j < N; j++) pos.push(...at((j / N) * Math.PI * 2, r, i));
  });
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < N; j++) {
    const [a, b, d, e] = [(i - 1) * N + j, (i - 1) * N + ((j + 1) % N), i * N + j, i * N + ((j + 1) % N)];
    idx.push(a, d, b, b, d, e);
  }
  if (cap !== null) {
    pos.push(0, cap, 0);
    const top = (rings.length - 1) * N;
    for (let j = 0; j < N; j++) idx.push(top + j, rings.length * N, top + ((j + 1) % N));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add('shop', g, c, felt);
}

/** The `kind`th sort of hat in one colour, its ribbon in another, whatever is stuck in it in a third. */
export function hat(k: Kit, kind: number, color: number, ribbon: number, trim: number): void {
  const s = SHAPES[((kind % HATS) + HATS) % HATS]!;
  const at = (a: number, [rx, rz, y]: readonly [number, number, number], i: number): readonly [number, number, number] => {
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const p = s.pinch && i > 3 ? 1 - s.pinch * Math.max(0, cz) : 1;
    const side = s.trim === 'stalk' ? 0.03 * Math.min(1, i / 3) : 0;
    return [cx * rx * p + side, y + (s.bend ? s.bend(a) * (i === 0 ? 1 : i === 1 ? 0.45 : 0) : 0) + (s.trim === 'stalk' ? cx * -0.016 * Math.min(1, i / 3) : 0), cz * rz];
  };
  const top = s.rings[s.rings.length - 1]!;
  rounds(k, s.rings, at, top[2] + (s.pinch ? -0.004 : 0.002), color);
  if (s.ribbon !== undefined) {
    const [a, b] = [s.rings[s.ribbon]!, s.rings[s.ribbon + 1]!];
    rounds(k, [[a[0] + 0.003, a[1] + 0.003, a[2] + 0.001], [b[0] + 0.003, b[1] + 0.003, b[2]]], (t, [rx, rz, y]) => [Math.cos(t) * rx, y, Math.sin(t) * rz], null, ribbon);
  }
  const [bx, bz] = [0.092, 0.03];
  if (s.trim === 'flower') {
    for (let i = 0; i < 6; i++) {
      const [t, u] = [(i / 6) * Math.PI * 2, ((i + 0.72) / 6) * Math.PI * 2];
      k.poly('shop', [[bx, 0.036, bz], [bx + 0.008 + 0.03 * Math.cos(t), 0.042, bz + 0.03 * Math.sin(t)], [bx + 0.008 + 0.03 * Math.cos(u), 0.042, bz + 0.03 * Math.sin(u)]], trim);
    }
  } else if (s.trim === 'feather') k.poly('shop', [[bx, 0.012, 0.01], [bx + 0.012, 0.06, -0.012], [bx + 0.014, 0.12, -0.06], [bx + 0.004, 0.06, -0.034]], trim);
  else if (s.trim === 'bow') {
    k.poly('shop', [[bx + 0.012, 0.044, bz], [bx + 0.022, 0.07, bz + 0.042], [bx + 0.022, 0.022, bz + 0.042]], ribbon);
    k.poly('shop', [[bx + 0.012, 0.044, bz], [bx + 0.022, 0.022, bz - 0.042], [bx + 0.022, 0.07, bz - 0.042]], ribbon);
  } else if (s.trim === 'stalk') k.rod('shop', [0.03, 0.078, 0], [0.036, 0.105, 0.006], 0.005, color, 4);
  else if (s.trim === 'stripe') rounds(k, [[0.0905, 0.1065, 0.022], [0.0905, 0.1065, 0.034]], (t, [rx, rz, y]) => [Math.cos(t) * rx, y, Math.sin(t) * rz], null, trim);
  else k.box('shop', bx - 0.004, 0.012, 0.02, 0.006, 0.02, 0.026, trim);
}

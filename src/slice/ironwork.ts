import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 593: the iron before a first floor window, one pattern to a house: spears; a band of rings over plain bars;
 * crosses with a ring at the middle; bars that belly out over the street.
 */
export const IRONS = ['spears', 'rings', 'crosses', 'bellied'] as const;
const BLACK = 0x15171a;
type P = readonly [number, number, number];

/** From x0 to x1, its foot at y, `z` out from the wall. */
export function windowIron(k: Kit, kind: number, x0: number, x1: number, y: number, z: number): void {
  const what = IRONS[kind % IRONS.length]!;
  const wide = x1 - x0;
  const rod = (a: P, b: P, r: number, n = 4): void => k.rod('iron', [...a], [...b], r, BLACK, n, true);
  /** A flat ring facing the street. */
  const ring = (x: number, at: number, r: number, t = 0.013): void => k.add('iron', new THREE.TorusGeometry(r, t / 2, 3, 8).translate(x, at, z), BLACK);
  const rails = (...ys: number[]): void => { for (const u of ys) rod([x0, y + u, z], [x1, y + u, z], 0.013); };
  const bars = (n: number, a: number, b: number, r = 0.009): number[] => Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + (wide * i) / n;
    rod([x, y + a, z], [x, y + b, z], i === 0 || i === n ? 0.013 : r);
    return x;
  });
  if (what === 'spears') {
    rails(0.08, 0.6);
    for (const x of bars(12, 0, 0.66)) k.add('iron', new THREE.OctahedronGeometry(0.02).scale(1, 2.2, 0.8).translate(x, y + 0.695, z), BLACK);
  } else if (what === 'rings') {
    rails(0.06, 0.5, 0.66);
    bars(9, 0, 0.5);
    for (const x of [x0, x1]) rod([x, y + 0.5, z], [x, y + 0.68, z], 0.013);
    const n = Math.max(4, Math.round(wide / 0.16));
    k.fine(() => { for (let i = 0; i < n; i++) ring(x0 + (wide * (i + 0.5)) / n, y + 0.58, Math.min(0.068, wide / n / 2)); });
  } else if (what === 'crosses') {
    rails(0.06, 0.66);
    const n = Math.max(2, Math.round(wide / 0.46));
    const posts = bars(n, 0, 0.69, 0.012);
    for (let i = 0; i < n; i++) {
      const [a, b] = [posts[i]!, posts[i + 1]!];
      rod([a, y + 0.06, z], [b, y + 0.66, z], 0.009);
      rod([a, y + 0.66, z], [b, y + 0.06, z], 0.009);
      ring((a + b) / 2, y + 0.36, Math.min(0.11, (b - a) * 0.24), 0.018);
    }
    k.fine(() => { for (const x of posts) k.add('iron', new THREE.OctahedronGeometry(0.026).translate(x, y + 0.715, z), BLACK); });
  } else {
    rails(0.66);
    rod([x0, y + 0.04, z], [x1, y + 0.04, z], 0.013);
    for (let i = 0; i <= 9; i++) {
      const x = x0 + (wide * i) / 9;
      const at: P[] = [[x, y + 0.02, z], [x, y + 0.14, z + 0.09], [x, y + 0.3, z + 0.085], [x, y + 0.66, z]];
      for (let j = 1; j < at.length; j++) rod(at[j - 1]!, at[j]!, 0.009, 3);
    }
  }
  // Tied back to the wall.
  for (const x of [x0, x1]) rod([x, y + 0.6, 0], [x, y + 0.6, z], 0.012);
}

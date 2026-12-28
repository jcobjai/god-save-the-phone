import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { type Kit, metreUvs } from './kit';

/**
 * GFX-MAP, step 518: what a hundred years do to a passage's wall, as a share of its own tone at `x` along and `y` up it: soot under
 * the ceiling (`H`), dust at the foot, water run down from the pipe here and there, and no two yards alike.
 */
export function grimeOf(x: number, y: number, H: number, dado: number, house: number, L = Infinity): number {
  const G = GFX.lining.grime;
  const soft = (a: number, b: number, v: number): number => THREE.MathUtils.smoothstep(v, a, b);
  const patch = (size: number, salt: number): number => {
    const [u, v] = [x / size, y / size];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [f, g] = [soft(0, 1, u - i), soft(0, 1, v - j)];
    const at = (p: number, q: number): number => hash01(house * 7 + (i + p) * 131 + salt, (j + q) * 17 + salt);
    return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g;
  };
  // Even at both ends, where the next wall goes on from it.
  const mid = soft(0, 0.9, Math.min(x, L - x));
  const uneven = 1 - G.uneven * (0.5 + (0.65 * patch(1.5, 1) + 0.35 * patch(0.6, 2) - 0.5) * mid);
  if (y < dado) return uneven * (1 - G.dust * (1 - soft(0.2, 0.6, y)));
  // (A run is as wide as the wall is cut in pieces.)
  const run = Math.round(x / GFX.lining.piece);
  const wet = hash01(house + run * 97, 5) < G.runs ? mid * G.run * soft(H - 0.3, H - 0.6, y) * soft(H - 0.5 - 2.2 * hash01(run, house), H - 0.5, y) : 0;
  return Math.max(0.27, uneven * (1 - G.soot * soft(H - 1.3, H - 0.1, y)) * (1 - wet));
}

/** A wall's face from x0 to x1, y0 to y1, its front at `z`, with its years on it; from afar one plain board of the same tone. */
export function grimed(k: Kit, mat: string, x0: number, x1: number, y0: number, y1: number, z: number, color: number, tone: (x: number, y: number) => number): void {
  const [w, h] = [x1 - x0, y1 - y0];
  const mean = tone((x0 + x1) / 2, y0 + h * 0.45);
  k.box(mat, (x0 + x1) / 2, y0, z / 2 - 0.006, w, h, z - 0.012, color, 0, () => mean);
  k.fine(() => {
    const s = GFX.lining.piece;
    const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.round(w / s)), Math.max(1, Math.round(h / s)));
    g.translate((x0 + x1) / 2, y0 + h / 2, z);
    metreUvs(g);
    k.add(mat, g, color, (p) => tone(p.x, p.y));
  });
}

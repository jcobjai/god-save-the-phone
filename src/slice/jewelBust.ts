import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 660: what a necklace is shown on, neck and shoulders in velvet, was a cone with a hoop round it, like a
 * flask in a laboratory. It has shoulders now, and the string of stones lies on them and hangs down the front.
 */
const RINGS: readonly (readonly [number, number])[] = [[0.3, 0], [0.43, 0.17], [0.38, 0.38], [0.165, 0.56], [0.135, 0.72], [0.15, 0.94], [0, 0.97]];
const DEEP = 0.62;
/** How far out from the middle it is at `t` of its height. */
export const breast = (t: number): number => {
  const i = Math.max(1, RINGS.findIndex(([, y]) => y >= t));
  const [[r0, y0], [r1, y1]] = [RINGS[i - 1]!, RINGS[i]!];
  return r0 + ((r1 - r0) * (t - y0)) / (y1 - y0);
};

/** One `h` high, its foot at (x, y, z): velvet of one colour, a string of `gold` or pearls with a `stone` at the bottom of it. */
export function jewelBust(k: Kit, x: number, y: number, z: number, h: number, velvet: number, gold: number, stone: number): void {
  k.afar(() => k.tube('shop', x, y, z, h * 0.14, h * 0.34, h * 0.95, velvet, 6));
  k.fine(() => {
    const o = new Faces();
    // (The small ones are seen from further off.)
    const n = h < 0.3 ? 7 : 9;
    for (let j = 1; j < RINGS.length; j++) {
      const [[r0, y0], [r1, y1]] = [RINGS[j - 1]!, RINGS[j]!];
      for (let i = 0; i < n; i++) {
        const at = (s: number, r: number, t: number): number[] => [x + Math.cos((s / n) * Math.PI * 2) * r * h, y + t * h, z + Math.sin((s / n) * Math.PI * 2) * r * h * DEEP];
        const lit = (s: number, t: number): THREE.Color => col(velvet, 0.6 + 0.36 * Math.max(0, Math.sin((s / n) * Math.PI * 2 + 0.45)) + 0.2 * t);
        o.tri(at(i, r0, y0), at(i + 1, r0, y0), at(i, r1, y1), lit(i, y0), lit(i + 1, y0), lit(i, y1));
        if (r1 > 0) o.tri(at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1), lit(i + 1, y0), lit(i + 1, y1), lit(i, y1));
      }
    }
    // The string: from the sides of the neck down over the breast. Small stones, each two faces and a light one.
    const beads = h < 0.3 ? 9 : 11;
    for (let i = 0; i < beads; i++) {
      const u = (i / (beads - 1)) * 2 - 1;
      const t = 0.6 - 0.34 * Math.cos((u * Math.PI) / 2) ** 0.8;
      const px = Math.sin((u * Math.PI) / 2) * 0.2;
      const r = breast(t);
      const pz = Math.sqrt(Math.max(0.0004, 1 - (px / r) ** 2)) * r * DEEP + 0.012;
      const mid = i === (beads - 1) / 2;
      const s = h * (mid ? 0.062 : 0.03 + 0.012 * (1 - Math.abs(u)));
      const [bx, by, bz] = [x + px * h, y + t * h - (mid ? s * 0.8 : 0), z + pz * h];
      const c = mid ? stone : gold;
      const [up, down, left, right, out] = [[bx, by + s, bz], [bx, by - s * (mid ? 1.3 : 1), bz], [bx - s, by, bz], [bx + s, by, bz], [bx, by, bz + s]] as const;
      o.tri(left, out, up, col(c, 1.2));
      o.tri(out, right, up, col(c, 1.45));
      o.tri(left, down, out, col(c, 0.75));
      o.tri(down, right, out, col(c, 0.95));
    }
    o.put(k);
  });
}

/** A tray of rings, tipped to the street, its middle at (x, y, z): two rows of slots with a stone in each. */
export function ringTray(k: Kit, x: number, y: number, z: number, w: number, lining: number, gold: number, stones: readonly number[], n: number): void {
  k.fine(() => {
    const o = new Faces();
    const [d, up] = [0.13, 0.05];
    const at = (u: number, v: number, l = 0): number[] => [x + u * w, y + 0.012 + (0.5 - v) * up + l, z + (v - 0.5) * d];
    const q4 = (a: number[], b: number[], c: number[], e: number[], t: THREE.Color): void => { o.tri(a, b, c, t); o.tri(a, c, e, t); };
    q4(at(-0.5, 1), at(0.5, 1), at(0.5, 0), at(-0.5, 0), col(gold, 0.8));
    q4(at(-0.47, 0.94, 0.003), at(0.47, 0.94, 0.003), at(0.47, 0.06, 0.003), at(-0.47, 0.06, 0.003), col(lining, 0.95));
    q4([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], at(0.5, 1), at(-0.5, 1), col(gold, 1.05));
    const many = Math.max(3, Math.round(w / 0.062));
    for (const v of [0.28, 0.72]) for (let i = 0; i < many; i++) {
      const u = ((i + 0.5) / many - 0.5) * 0.9;
      const c = stones[(n + i * 2 + (v > 0.5 ? 1 : 0)) % stones.length]!;
      const [p, s] = [at(u, v, 0.012), 0.011];
      o.tri([p[0]! - s, p[1]!, p[2]!], [p[0]! + s, p[1]!, p[2]!], [p[0]!, p[1]! + s * 1.3, p[2]! - 0.004], col(c, 1.25));
      o.tri([p[0]! - s, p[1]!, p[2]!], [p[0]!, p[1]! - s, p[2]! + 0.008], [p[0]! + s, p[1]!, p[2]!], col(gold, 1.1));
    }
    o.put(k);
  });
}

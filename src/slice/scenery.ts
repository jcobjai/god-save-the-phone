import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 648: for the windows of a department store: a cloth that hangs in folds, and umbrellas, open, in the air. */
const GILT = 0xd6b060;

/** A round table's cloth to the floor: `R` at the top, `top` high, a shorter one of another colour laid over it. */
export function roundCloth(k: Kit, x: number, z: number, R: number, top: number, under: number, over: number): void {
  const o = new Faces();
  const n = 40;
  const skirt = (r0: number, y0: number, r1: number, y1: number, deep: number, c: number, hem: number): void => {
    // In folds that are nothing at the edge of the table and deepest at the hem.
    const at = (i: number, t: number): number[] => {
      const a = (i / n) * Math.PI * 2;
      const r = r0 + (r1 - r0) * t + deep * t * (i % 4 === 0 ? 1 : i % 4 === 2 ? -1 : 0);
      return [x + Math.cos(a) * r, y0 + (y1 - y0) * t, z + Math.sin(a) * r];
    };
    const tone = (i: number, t: number): THREE.Color => {
      const a = (i / n) * Math.PI * 2;
      return col(t > 0.93 ? hem : c, (0.66 + 0.26 * Math.max(0, Math.sin(a) * 0.9 + Math.cos(a) * 0.4)) * (1 + (i % 4 === 0 ? 0.1 : i % 4 === 2 ? -0.34 : -0.06) * t) * (1.05 - 0.12 * t));
    };
    for (const [a, b] of [[0, 0.93], [0.93, 1]] as const) for (let i = 0; i < n; i++) {
      // (What is behind the table is not made.)
      if (Math.sin(((i + 0.5) / n) * Math.PI * 2) < -0.35) continue;
      const e = b === 1 ? 1 : 0;
      o.tri(at(i, b), at(i + 1, b), at(i + 1, a), tone(i, b - 0.01 + e * 0.01), tone(i + 1, b - 0.01 + e * 0.01), tone(i + 1, a + e * 0.01));
      o.tri(at(i, b), at(i + 1, a), at(i, a), tone(i, b - 0.01 + e * 0.01), tone(i + 1, a + e * 0.01), tone(i, a + e * 0.01));
    }
  };
  skirt(R - 0.004, top - 0.01, R + 0.05, 0.01, 0.034, under, under);
  skirt(R, top, R + 0.026, top - 0.2, 0.016, over, GILT);
  for (let i = 0; i < 20; i++) {
    const [a, b] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2];
    o.tri([x, top, z], [x + Math.cos(b) * R, top, z + Math.sin(b) * R], [x + Math.cos(a) * R, top, z + Math.sin(a) * R], col(over, 0.98), col(over, 0.9), col(over, 0.9));
  }
  o.put(k);
}

/** One umbrella open, `R` m wide of its half, hung with its handle down from (0, 0, 0), its peak. */
export function umbrella(k: Kit, R: number, color: number, pale: number, wood: number): void {
  const o = new Faces();
  const n = 8;
  const rise = [[0, 0], [0.42, -0.07], [0.78, -0.24], [1, -0.44]] as const;
  const at = (i: number, j: number): number[] => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    // Between two ribs the edge is drawn in.
    return [Math.cos(a) * rise[j]![0] * R, rise[j]![1] * R, Math.sin(a) * rise[j]![0] * R];
  };
  for (let i = 0; i < n; i++) {
    const mid = ((i + 1) / n) * Math.PI * 2;
    const c = i % 2 ? color : pale;
    const by = 0.6 + 0.34 * Math.max(0, Math.sin(mid) * 0.8 + Math.cos(mid) * 0.45);
    for (let j = 1; j < rise.length; j++) {
      const [p, q, s, t] = [at(i, j - 1), at(i + 1, j - 1), at(i + 1, j), at(i, j)];
      const [u, v] = [col(c, by * (1.12 - j * 0.07)), col(c, by * (1.05 - j * 0.07))];
      if (j === rise.length - 1) {
        const m = [Math.cos(mid) * R * 0.86, rise[j]![1] * R * 0.9, Math.sin(mid) * R * 0.86];
        o.tri(p, q, m, u, u, v);
        o.tri(q, s, m, u, v, v);
        o.tri(t, p, m, v, u, v);
      } else {
        if (j > 1) o.tri(p, q, s, u, u, v);
        o.tri(p, s, t, u, v, v);
      }
    }
  }
  o.put(k);
  k.rod('shop', [0, 0.07, 0], [0, -R * 1.42, 0], 0.009, 0x2a2622, 6);
  k.fine(() => {
    k.add('shop', new THREE.TorusGeometry(0.045, 0.014, 5, 8, Math.PI).rotateX(Math.PI).translate(0.045, -R * 1.42, 0), wood);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      k.rod('shop', [0, -R * 0.55, 0], [Math.cos(a) * R * 0.6, -R * 0.17, Math.sin(a) * R * 0.6], 0.0035, 0x8a8a8a, 4, true);
    }
  });
}

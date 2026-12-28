import * as THREE from 'three';
import type { Kit } from './kit';

/** Faces with a colour of their own to every corner, put in as one piece. */
export class Faces {
  private at: number[] = [];
  private tone: number[] = [];
  tri(a: readonly number[], b: readonly number[], c: readonly number[], ...cols: readonly THREE.Color[]): void {
    for (const [i, p] of [a, b, c].entries()) {
      this.at.push(p[0]!, p[1]!, p[2]!);
      const t = cols[Math.min(i, cols.length - 1)]!;
      this.tone.push(t.r, t.g, t.b);
    }
  }
  quad(x0: number, y0: number, x1: number, y1: number, z: number, c: THREE.Color, top = 0): void {
    const [a, b] = [x0 + top, x1 - top];
    this.tri([x0, y0, z], [x1, y0, z], [b, y1, z], c);
    this.tri([x0, y0, z], [b, y1, z], [a, y1, z], c);
  }
  /** Turned about an upright line at (x, z): rings of radius, height and colour, one above or within the other. */
  turned(x: number, z: number, rings: readonly (readonly [r: number, y: number, c: THREE.Color])[], n: number, sx = 1, sz = 1): void {
    for (let j = 1; j < rings.length; j++) {
      const [[r0, y0, c0], [r1, y1, c1]] = [rings[j - 1]!, rings[j]!];
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
        const at = (t: number, r: number, y: number): number[] => [x + Math.cos(t) * r * sx, y, z + Math.sin(t) * r * sz];
        if (r0 > 0) this.tri(at(a, r0, y0), at(b, r0, y0), at(a, r1, y1), c0, c0, c1);
        if (r1 > 0) this.tri(at(b, r0, y0), at(b, r1, y1), at(a, r1, y1), c0, c1, c1);
      }
    }
  }
  /** A stick from a to b, `t` thick: its top and two sides. */
  stick(a: readonly number[], b: readonly number[], t: number, c: THREE.Color): void {
    const [dx, dz] = [b[0]! - a[0]!, b[2]! - a[2]!];
    const l = Math.hypot(dx, dz) || 1;
    const [px, pz] = [(-dz / l) * t * 0.5, (dx / l) * t * 0.5];
    const dim = c.clone().multiplyScalar(0.68);
    const at = (p: readonly number[], s: number, y: number): number[] => [p[0]! + px * s, p[1]! + y, p[2]! + pz * s];
    for (const [s0, y0, s1, y1, k] of [[-1, t, 1, t, c], [1, t, 1, 0, dim], [-1, 0, -1, t, dim]] as const) {
      this.tri(at(a, s0, y0), at(b, s0, y0), at(b, s1, y1), k);
      this.tri(at(a, s0, y0), at(b, s1, y1), at(a, s1, y1), k);
    }
  }
  put(k: Kit, mat = 'shop'): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.userData.marks = this.tone;
    k.add(mat, g);
  }
}

export const col = (c: number, by = 1): THREE.Color => new THREE.Color(c).multiplyScalar(by);

import * as THREE from 'three';

/** A rectangle of a front's face: m along it, m up. */
export interface Cut {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** What is further back (m) than this is in the house, not of its wall. */
const DEEP = -0.45;

/**
 * GFX-MAP, step 374: `geo` (triangles, not indexed) without what of it is in one of `cuts`, in the frame `inv` leads to; null if that is all of it. A
 * triangle that is only partly in one is cut along the edge. Only what is at the face: one with a corner behind it stays whole.
 */
export function cutOut(geo: THREE.BufferGeometry, inv: THREE.Matrix4, cuts: readonly Cut[]): THREE.BufferGeometry | null {
  const names = Object.keys(geo.attributes);
  const from = names.map((n) => geo.getAttribute(n) as THREE.BufferAttribute);
  const sizes = from.map((a) => a.itemSize);
  const wide = sizes.reduce((a, b) => a + b, 0) + 3;
  const n = geo.getAttribute('position').count;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  // Each corner: where it is on the front, then all it carries.
  const corners: number[][] = [];
  let touched = false;
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(inv);
    corners.push([p.x, p.y, p.z]);
  }
  const box = new THREE.Box3();
  for (const c of corners) box.expandByPoint(p.set(c[0]!, c[1]!, c[2]!));
  const near = cuts.filter((c) => box.max.z > DEEP && box.max.x > c.x0 + 1e-4 && box.min.x < c.x1 - 1e-4 && box.max.y > c.y0 + 1e-4 && box.min.y < c.y1 - 1e-4);
  if (!near.length) return geo;
  for (let i = 0; i < n; i++) for (let a = 0; a < from.length; a++) for (let q = 0; q < sizes[a]!; q++) corners[i]!.push(from[a]!.array[i * sizes[a]! + q]!);
  const out: number[][] = [];
  for (let i = 0; i < n; i += 3) {
    const tri = [corners[i]!, corners[i + 1]!, corners[i + 2]!];
    let left = [tri];
    if (tri.every((c) => c[2]! > DEEP))
      for (const c of near) {
        left = left.flatMap((poly) => {
          if (poly.every((v) => v[0]! <= c.x0 + 1e-5) || poly.every((v) => v[0]! >= c.x1 - 1e-5) || poly.every((v) => v[1]! <= c.y0 + 1e-5) || poly.every((v) => v[1]! >= c.y1 - 1e-5)) return [poly];
          touched = true;
          const kept: number[][][] = [];
          let rest = poly;
          for (const [axis, at, sign] of [[0, c.x0, -1], [0, c.x1, 1], [1, c.y0, -1], [1, c.y1, 1]] as const) {
            const beyond = clip(rest, axis, at, sign);
            if (beyond.length > 2) kept.push(beyond);
            rest = clip(rest, axis, at, sign > 0 ? -1 : 1);
            if (rest.length < 3) break;
          }
          return kept;
        });
      }
    for (const poly of left) for (let k = 1; k + 1 < poly.length; k++) out.push(poly[0]!, poly[k]!, poly[k + 1]!);
  }
  if (!touched) return geo;
  if (!out.length) return null;
  const made = new THREE.BufferGeometry();
  let first = 3;
  names.forEach((name, a) => {
    const size = sizes[a]!;
    const to = new Float32Array(out.length * size);
    out.forEach((c, i) => {
      for (let q = 0; q < size; q++) to[i * size + q] = c[first + q]!;
    });
    made.setAttribute(name, new THREE.BufferAttribute(to, size));
    first += size;
  });
  if (first !== wide) throw new Error('cutOut: attributes');
  return made;
}

/** The part of a polygon on the side `sign` of `at` along `axis`. */
function clip(poly: number[][], axis: number, at: number, sign: number): number[][] {
  const out: number[][] = [];
  poly.forEach((c, i) => {
    const d = poly[(i + 1) % poly.length]!;
    const [p, q] = [(c[axis]! - at) * sign, (d[axis]! - at) * sign];
    if (p >= 0) out.push(c);
    if (p > 0 !== q > 0 && Math.abs(p - q) > 1e-9 && p !== 0 && q !== 0) out.push(c.map((v, k) => v + ((d[k]! - v) * p) / (p - q)));
  });
  return out;
}

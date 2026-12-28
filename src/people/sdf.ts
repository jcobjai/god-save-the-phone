import * as THREE from 'three';

/** Signed distance (m) to a solid; negative inside. */
export type Sdf = (x: number, y: number, z: number) => number;
type V = readonly [number, number, number];

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Smooth union, intersection and difference; k is the width of the blend. */
export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);

export const ball = (c: V, r: number): Sdf => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg = (c: V, r: V): Sdf => (x, y, z) => {
  const px = (x - c[0]) / r[0];
  const py = (y - c[1]) / r[1];
  const pz = (z - c[2]) / r[2];
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
/** A limb: a capsule whose radius runs from r0 to r1. `fx`, `fz` squash its section. */
export const cone = (a: V, b: V, r0: number, r1: number): Sdf => {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = clamp01((px * bx + py * by + pz * bz) / l2);
    return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r0 + (r1 - r0) * t);
  };
};
export const block = (c: V, h: V, r: number): Sdf => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - h[0] + r;
  const qy = Math.abs(y - c[1]) - h[1] + r;
  const qz = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
/** Ring about the y axis through c. */
export const ringY = (c: V, R: number, r: number, squash = 1): Sdf => (x, y, z) => Math.hypot(Math.hypot(x - c[0], (z - c[2]) / squash) - R, y - c[1]) - r;

/** Blend of many. */
export const blend = (k: number, ...parts: readonly Sdf[]): Sdf => (x, y, z) => {
  let d = parts[0]!(x, y, z);
  for (let i = 1; i < parts.length; i++) d = smin(d, parts[i]!(x, y, z), k);
  return d;
};
export const join = (...parts: readonly Sdf[]): Sdf => (x, y, z) => {
  let d = Infinity;
  for (const p of parts) d = Math.min(d, p(x, y, z));
  return d;
};
export const cut = (a: Sdf, b: Sdf, k: number): Sdf => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const meet = (a: Sdf, b: Sdf, k: number): Sdf => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const grow = (a: Sdf, r: number): Sdf => (x, y, z) => a(x, y, z) - r;
/** Both sides from the right-hand one. */
export const mirror = (a: Sdf): Sdf => (x, y, z) => a(Math.abs(x), y, z);
export const above = (h: number): Sdf => (_, y) => h - y;
export const below = (h: number): Sdf => (_, y) => y - h;

/** Cheap smooth noise for folds and clumps, about -1..1. */
export function wob(x: number, y: number, z: number): number {
  return (Math.sin(x * 1.7 + Math.sin(y * 1.3 + 1.1) * 1.2 + z * 0.9) + Math.sin(y * 2.1 + Math.sin(z * 1.9 + 2.3) * 1.1 + x * 0.6) + Math.sin(z * 2.3 + Math.sin(x * 1.5 + 0.7) * 1.3 + y * 0.8)) / 3;
}

export interface Solid {
  position: Float32Array;
  normal: Float32Array;
  /** How open to the air each corner is, 0..1. */
  ao: Float32Array;
  index: Uint32Array;
}

/** Surface nets over the boxes that can hold some surface. */
export function polygonise(f: Sdf, min: V, max: V, step: number, aoReach = 0.05): Solid {
  const B = 8;
  const nx = Math.ceil((max[0] - min[0]) / step / B) * B + 1;
  const ny = Math.ceil((max[1] - min[1]) / step / B) * B + 1;
  const nz = Math.ceil((max[2] - min[2]) / step / B) * B + 1;
  const field = new Float32Array(nx * ny * nz).fill(1);
  const at = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
  const reach = B * step * 0.5 * 1.75;
  const blocks: [number, number, number][] = [];
  for (let k = 0; k + B < nz; k += B)
    for (let j = 0; j + B < ny; j += B)
      for (let i = 0; i + B < nx; i += B) {
        const d = f(min[0] + (i + B / 2) * step, min[1] + (j + B / 2) * step, min[2] + (k + B / 2) * step);
        if (Math.abs(d) > reach * 1.35) {
          if (d < 0) for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) field.fill(-1, at(i, j + b, k + c), at(i, j + b, k + c) + B + 1);
          continue;
        }
        blocks.push([i, j, k]);
      }
  for (const [i, j, k] of blocks)
    for (let c = 0; c <= B; c++)
      for (let b = 0; b <= B; b++)
        for (let a = 0; a <= B; a++) field[at(i + a, j + b, k + c)] = f(min[0] + (i + a) * step, min[1] + (j + b) * step, min[2] + (k + c) * step);

  const pos: number[] = [];
  const ids = new Int32Array(nx * ny * nz).fill(-1);
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++) {
          let sx = 0;
          let sy = 0;
          let sz = 0;
          let n = 0;
          const v = [field[at(i, j, k)]!, field[at(i + 1, j, k)]!, field[at(i, j + 1, k)]!, field[at(i + 1, j + 1, k)]!, field[at(i, j, k + 1)]!, field[at(i + 1, j, k + 1)]!, field[at(i, j + 1, k + 1)]!, field[at(i + 1, j + 1, k + 1)]!];
          const edge = (p: number, q: number): void => {
            const a = v[p]!;
            const b = v[q]!;
            if (a < 0 === b < 0) return;
            const t = a / (a - b);
            sx += (p & 1) + ((q & 1) - (p & 1)) * t;
            sy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
            sz += (p >> 2) + ((q >> 2) - (p >> 2)) * t;
            n++;
          };
          edge(0, 1); edge(2, 3); edge(4, 5); edge(6, 7);
          edge(0, 2); edge(1, 3); edge(4, 6); edge(5, 7);
          edge(0, 4); edge(1, 5); edge(2, 6); edge(3, 7);
          if (n === 0) continue;
          ids[at(i, j, k)] = pos.length / 3;
          pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step);
        }
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (const [bi, bj, bk] of blocks)
    for (let k = Math.max(1, bk); k < bk + B; k++)
      for (let j = Math.max(1, bj); j < bj + B; j++)
        for (let i = Math.max(1, bi); i < bi + B; i++) {
          const o = field[at(i, j, k)]! < 0;
          if (o !== field[at(i + 1, j, k)]! < 0) quad(ids[at(i, j - 1, k - 1)]!, ids[at(i, j, k - 1)]!, ids[at(i, j, k)]!, ids[at(i, j - 1, k)]!, !o);
          if (o !== field[at(i, j + 1, k)]! < 0) quad(ids[at(i - 1, j, k - 1)]!, ids[at(i - 1, j, k)]!, ids[at(i, j, k)]!, ids[at(i, j, k - 1)]!, !o);
          if (o !== field[at(i, j, k + 1)]! < 0) quad(ids[at(i - 1, j - 1, k)]!, ids[at(i, j - 1, k)]!, ids[at(i, j, k)]!, ids[at(i - 1, j, k)]!, !o);
        }
  const count = pos.length / 3;
  const normal = new Float32Array(count * 3);
  const ao = new Float32Array(count);
  const e = step * 0.6;
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3]!;
    const y = pos[i * 3 + 1]!;
    const z = pos[i * 3 + 2]!;
    n.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
    normal[i * 3] = n.x;
    normal[i * 3 + 1] = n.y;
    normal[i * 3 + 2] = n.z;
    let open = 0;
    for (const q of [0.3, 0.65, 1]) open += clamp01(f(x + n.x * aoReach * q, y + n.y * aoReach * q, z + n.z * aoReach * q) / (aoReach * q));
    ao[i] = 0.35 + (0.65 * open) / 3;
  }
  return { position: Float32Array.from(pos), normal, ao, index: Uint32Array.from(idx) };
}

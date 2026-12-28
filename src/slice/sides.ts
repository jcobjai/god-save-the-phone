type XZ = readonly [number, number];

export interface SideRule {
  /** Shortest wall taken (m). */
  min: number;
  /** How far out the ground must be clear of buildings, from `near` to `open` m: a yard, not a slot between two walls. */
  near: number;
  open: number;
  /** A street's middle must be this near the wall's middle (m): seen from where one rides. */
  reach: number;
}

const CELL = 20;
/** A storey and a parapet (m). */
const STOREY = 4;

interface Ring {
  r: ArrayLike<number>;
  top: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * GFX-MAP: which walls that face no street are still worth rebuilding. The town rebuilt only street fronts; a third as
 * much wall again looks onto yards, squares and gaps between buildings, most of it within sight of a street, and stayed
 * the baked flat picture. Here: is the ground in front of a wall open, and is a street near.
 */
export class Sides {
  private readonly rings = new Map<number, Ring[]>();
  private readonly roads = new Map<number, (readonly [XZ, XZ])[]>();

  /** `tops`: how high each ring stands (m), for `blocked`. */
  constructor(rings: readonly ArrayLike<number>[], streets: readonly (readonly [XZ, XZ])[], tops: readonly number[] = []) {
    for (const [i, r] of rings.entries()) {
      let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i < r.length; i += 2) {
        x0 = Math.min(x0, r[i]!);
        x1 = Math.max(x1, r[i]!);
        z0 = Math.min(z0, r[i + 1]!);
        z1 = Math.max(z1, r[i + 1]!);
      }
      const ring: Ring = { r, top: tops[i] ?? Infinity, x0, x1, z0, z1 };
      for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) put(this.rings, x * 65536 + z, ring);
    }
    for (const s of streets) {
      const [a, b] = s;
      for (let x = Math.floor(Math.min(a[0], b[0]) / CELL); x <= Math.floor(Math.max(a[0], b[0]) / CELL); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / CELL); z <= Math.floor(Math.max(a[1], b[1]) / CELL); z++) put(this.roads, x * 65536 + z, s);
    }
  }

  /** Inside any building (of at least `top` m). */
  inside(x: number, z: number, top = 0): boolean {
    for (const { r, top: own, x0, x1, z0, z1 } of this.rings.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)) ?? []) {
      if (own < top || x < x0 || x > x1 || z < z0 || z > z1) continue;
      let c = false;
      const n = r.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = r[i * 2]!, zi = r[i * 2 + 1]!, xj = r[j * 2]!, zj = r[j * 2 + 1]!;
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
      }
      if (c) return true;
    }
    return false;
  }

  /**
   * GFX-MAP, step 86: does a front a -> b, `h` m high, open into another building: a party wall inside a block. (Of one
   * more than a storey taller than what it opens into, the upper floors show, and it stays.) `over`: every ring, with the
   * upper floors that stand on another's.
   */
  blocked(a: XZ, b: XZ, h: number, over: Sides = this): boolean {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / L;
    const nz = (b[0] - a[0]) / L;
    for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const x = a[0] + (b[0] - a[0]) * t + nx * 0.7;
      const z = a[1] + (b[1] - a[1]) * t + nz * 0.7;
      if (!this.inside(x, z) || !over.inside(x, z, h - STOREY)) return false;
    }
    return true;
  }

  /** GFX-MAP, step 209: does the wall a -> b look out (the way of nx, nz) onto open ground at least `far` m across: a square, so it is a front. */
  square(a: XZ, b: XZ, nx: number, nz: number, far: number): boolean {
    for (const t of [0.15, 0.5, 0.85]) for (let d = 1.5; d <= far; d += 1.5) if (this.inside(a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + nz * d)) return false;
    return true;
  }

  /** Is a street's middle within `reach` m. */
  streetWithin(x: number, z: number, reach: number): boolean {
    const n = Math.ceil(reach / CELL);
    for (let gx = -n; gx <= n; gx++)
      for (let gz = -n; gz <= n; gz++)
        for (const [a, b] of this.roads.get((Math.floor(x / CELL) + gx) * 65536 + Math.floor(z / CELL) + gz) ?? []) {
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < reach) return true;
        }
    return false;
  }

  /** The wall a -> b, whose outside is the way (nx, nz) points. */
  is(a: XZ, b: XZ, nx: number, nz: number, rule: SideRule): boolean {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < rule.min) return false;
    for (const t of [0.2, 0.5, 0.8])
      for (const d of [rule.near, rule.open]) if (this.inside(a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + nz * d)) return false;
    return this.streetWithin((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, rule.reach);
  }
}

/** Step 751: how far a place is outside the play area (m; less than nothing within it). */
export const past = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number): number => Math.max(b.minX - x, x - b.maxX, b.minZ - z, z - b.maxZ);

/** One more in the list under `key`. */
export function put<T>(m: Map<number, T[]>, key: number, v: T): void {
  const l = m.get(key);
  if (l) l.push(v);
  else m.set(key, [v]);
}

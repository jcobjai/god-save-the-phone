import { BAKE, TACTILE } from '../config';
import type { NavTactile } from './types';

/**
 * GFX-MAP, step 94: dropped kerbs. At a crossing the pavement slopes down to the road over the depth of the kerbstone and
 * the blister paving, for the width of the blisters, with a sloping triangle at each side (`TACTILE.drop`). Every piece is
 * a plane that is at the pavement's own height where it meets it, so the ground stays closed. The bake cuts it
 * (`scripts/bake-map.ts`); this says how high it is, for the bake, the blisters and the people on it.
 */
const DEPTH = BAKE.kerbStone + TACTILE.depth;
const { flare: FLARE, low: LOW, lip: LIP } = TACTILE.drop;

/** How high the ground is at (x, z), on pavement `kerb` m high, as far as this crossing is concerned. */
export function heightOn(t: NavTactile, x: number, z: number, kerb: number): number {
  const [ax, az] = [Math.sin(t.h), -Math.cos(t.h)];
  const [dx, dz] = [x - t.x, z - t.z];
  const along = Math.abs(dx * ax + dz * az) - t.w / 2;
  const back = dz * ax - dx * az + DEPTH - TACTILE.depth / 2;
  if (back < -LIP - 0.01) return kerb;
  const k = 1 - Math.max(0, back) / DEPTH - Math.max(0, along) / FLARE;
  return k > 0 ? kerb - (kerb - LOW) * k : kerb;
}

/** Its pieces, as rings of (x, z): the slope, the triangle at each side, and the lip in front. */
export function dropPieces(t: NavTactile): [number, number][][] {
  const [ax, az] = [Math.sin(t.h), -Math.cos(t.h)];
  const at = (along: number, back: number): [number, number] => {
    const b = back - DEPTH + TACTILE.depth / 2;
    return [t.x + ax * along - az * b, t.z + az * along + ax * b];
  };
  const h = t.w / 2;
  return [
    [at(-h, 0), at(h, 0), at(h, DEPTH), at(-h, DEPTH)],
    [at(h, 0), at(h + FLARE, 0), at(h, DEPTH)],
    [at(-h, 0), at(-h, DEPTH), at(-h - FLARE, 0)],
    // In front of the line, for a kerb that bows out: level with its foot.
    [at(-h, -LIP), at(h, -LIP), at(h, 0), at(-h, 0)],
    [at(h, -LIP), at(h + FLARE, -LIP), at(h + FLARE, 0), at(h, 0)],
    [at(-h - FLARE, -LIP), at(-h, -LIP), at(-h, 0), at(-h - FLARE, 0)],
  ];
}

const CELL = 8;
const key = (i: number, j: number): number => (i + 4096) * 8192 + j + 4096;

/** All of the map's, to look one up by place. */
export class Drops {
  private readonly cells = new Map<number, NavTactile[]>();

  constructor(
    spots: readonly NavTactile[],
    private readonly kerb: number,
  ) {
    for (const t of spots) {
      if (!t.drop) continue;
      for (let i = Math.floor((t.x - 4) / CELL); i <= Math.floor((t.x + 4) / CELL); i++)
        for (let j = Math.floor((t.z - 4) / CELL); j <= Math.floor((t.z + 4) / CELL); j++) {
          const l = this.cells.get(key(i, j));
          if (l) l.push(t);
          else this.cells.set(key(i, j), [t]);
        }
    }
  }

  /** How high somebody at (x, z) stands; `crossing`: on their way over a road, whose ends lie on the pavement. */
  at(x: number, z: number, crossing: boolean): number {
    const near = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    let y = crossing ? 0 : this.kerb;
    if (!near) return y;
    for (let i = 0; i < near.length; i++) {
      const t = near[i]!;
      const [ax, az] = [Math.sin(t.h), -Math.cos(t.h)];
      const dx = x - t.x;
      const dz = z - t.z;
      const back = dz * ax - dx * az + DEPTH - TACTILE.depth / 2;
      if (back < (crossing ? 0 : -LIP) || back > DEPTH + 2.5 || Math.abs(dx * ax + dz * az) > t.w / 2 + FLARE) continue;
      const h = heightOn(t, x, z, this.kerb);
      y = crossing ? Math.max(y, h) : Math.min(y, h);
    }
    return y;
  }
}

import { BIKE, REACH } from '../config';
import { stairBlocks } from '../sim/stairs';
import { streetSolids } from '../sim/streetSolids';
import type { CollisionData, NavData } from './types';

/** Where the bike can actually be ridden, worked out from the baked walls: a flood fill of its capsule from a street corner. */
export class ReachGrid {
  readonly cell: number;
  readonly w: number;
  readonly h: number;
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
  /** 0 sealed off, 1 wall or post, 2 rideable. */
  readonly cells: Uint8Array;

  /** `known`: its cells, if they have been worked out already. */
  constructor(nav: NavData, collision: CollisionData, cell: number = REACH.cell, known?: Uint8Array) {
    // The walls of the world are collision.bounds; that, not the map's own idea of its edge, is what stops the bike.
    const B = collision.bounds;
    this.cell = cell;
    this.minX = B.minX;
    this.minZ = B.minZ;
    this.maxX = B.maxX;
    this.maxZ = B.maxZ;
    this.w = Math.ceil((B.maxX - B.minX) / cell);
    this.h = Math.ceil((B.maxZ - B.minZ) / cell);
    this.cells = known ?? new Uint8Array(this.w * this.h);
    if (known) return;
    const rad = BIKE.capsuleRadius + 0.02;
    for (const w of collision.walls) {
      if (w.y0 > REACH.headroom) continue;
      const r = w.ring;
      for (let i = 0; i < r.length; i += 2) {
        const ax = r[i]!;
        const az = r[i + 1]!;
        const bx = r[(i + 2) % r.length]!;
        const bz = r[(i + 3) % r.length]!;
        const k = Math.ceil(Math.hypot(bx - ax, bz - az) / (cell * 0.4)) + 1;
        for (let j = 0; j <= k; j++) this.stamp(ax + ((bx - ax) * j) / k, az + ((bz - az) * j) / k, rad);
      }
    }
    // Lamp posts, trees and kiosks too.
    for (const s of streetSolids(nav)) this.stamp(s.x, s.z, s.radius + rad);
    // And the stair heads: a box, stamped as discs along its length.
    for (const b of stairBlocks(nav)) {
      const k = Math.ceil((b.hz * 2) / (cell * 0.4));
      for (let j = 0; j <= k; j++) {
        const t = (b.hz - Math.min(b.hx, b.hz)) * ((j / k) * 2 - 1);
        this.stamp(b.x + b.bx * t, b.z + b.bz * t, Math.min(b.hx, b.hz) + rad);
      }
    }
    const start = this.at(nav.spawns[2]!.x, nav.spawns[2]!.z);
    this.flood([start], (i) => this.cells[i] === 0, (i) => {
      this.cells[i] = 2;
      return false;
    });
  }

  /** Cell at a point, or -1 off the map. */
  at(x: number, z: number): number {
    const i = Math.floor((x - this.minX) / this.cell);
    const j = Math.floor((z - this.minZ) / this.cell);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }

  has(x: number, z: number): boolean {
    const i = this.at(x, z);
    return i >= 0 && this.cells[i] === 2;
  }

  /** Cells whose centres are within `r` of a point. */
  disc(x: number, z: number, r: number, visit: (i: number) => void): void {
    const q = Math.ceil(r / this.cell) + 1;
    const cx = Math.floor((x - this.minX) / this.cell);
    const cz = Math.floor((z - this.minZ) / this.cell);
    for (let Z = Math.max(0, cz - q); Z <= Math.min(this.h - 1, cz + q); Z++)
      for (let X = Math.max(0, cx - q); X <= Math.min(this.w - 1, cx + q); X++)
        if ((this.minX + (X + 0.5) * this.cell - x) ** 2 + (this.minZ + (Z + 0.5) * this.cell - z) ** 2 < r * r) visit(Z * this.w + X);
  }

  /** Spread from some cells through open ones. `visit` is told each once and may stop it; true if it did. */
  flood(from: readonly number[], open: (i: number) => boolean, visit: (i: number) => boolean): boolean {
    const seen = new Uint8Array(this.w * this.h);
    const stack: number[] = [];
    const add = (i: number): boolean => {
      if (i < 0 || seen[i] || !open(i)) return false;
      seen[i] = 1;
      stack.push(i);
      return visit(i);
    };
    for (const i of from) if (add(i)) return true;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % this.w;
      if ((x > 0 && add(i - 1)) || (x < this.w - 1 && add(i + 1)) || (i >= this.w && add(i - this.w)) || (i + this.w < seen.length && add(i + this.w))) return true;
    }
    return false;
  }

  /** 1 where there is ground to ride on: every reachable cell, and what the bike covers standing in it. */
  floor(skirt: number = REACH.skirt): Uint8Array {
    const { cells, w } = this;
    const out = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== 2) continue;
      out[i] = 1;
      const x = i % w;
      const rim = (x > 0 && cells[i - 1] !== 2) || (x < w - 1 && cells[i + 1] !== 2) || (i >= w && cells[i - w] !== 2) || (i + w < cells.length && cells[i + w] !== 2);
      if (rim) this.disc(this.minX + (x + 0.5) * this.cell, this.minZ + (Math.floor(i / w) + 0.5) * this.cell, skirt, (k) => (out[k] = 1));
    }
    return out;
  }

  private stamp(x: number, z: number, r: number): void {
    this.disc(x, z, r, (i) => {
      this.cells[i] = 1;
    });
  }
}

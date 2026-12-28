import { inRing } from './edge';

/** GFX-MAP, step 490: things by where they are, so that a place looks at the few whose box may hold it and not at the whole map's. */
export class Cells<T> {
  private readonly cells = new Map<number, T[]>();

  constructor(private readonly size: number) {}

  private key(i: number, j: number): number {
    return (i + 32768) * 65536 + j + 32768;
  }

  /** `x0`..`z1`: its box, with whatever is to be kept clear round it. */
  add(thing: T, x0: number, z0: number, x1: number, z1: number): void {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
      for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
        const k = this.key(i, j);
        const l = this.cells.get(k);
        if (l) l.push(thing);
        else this.cells.set(k, [thing]);
      }
  }

  /** All that may be at a place, in the order they came. */
  at(x: number, z: number): readonly T[] {
    return this.cells.get(this.key(Math.floor(x / this.size), Math.floor(z / this.size))) ?? [];
  }
}

/** Points to be asked whether one of them is nearer than `reach` m at most. */
export class Spots<T extends { x: number; z: number }> {
  private readonly cells: Cells<T>;

  constructor(private readonly reach: number, points: Iterable<T> = []) {
    this.cells = new Cells<T>(Math.max(4, reach));
    for (const p of points) this.add(p);
  }

  add(p: T): void {
    this.cells.add(p, p.x - this.reach, p.z - this.reach, p.x + this.reach, p.z + this.reach);
  }

  /** Is there one nearer than `d` (no more than `reach`) that will do? */
  near(x: number, z: number, d: number = this.reach, will?: (p: T) => boolean): boolean {
    return this.cells.at(x, z).some((p) => Math.hypot(p.x - x, p.z - z) < d && (!will || will(p)));
  }
}

const asked = new WeakMap<object, (x: number, z: number) => boolean>();
/** Is a place inside one of these walls' rings: a building, or a courtyard's own. (Sorted once for each list: several ask of the whole map's.) */
export function insides(walls: readonly { ring: readonly number[] }[]): (x: number, z: number) => boolean {
  let ask = asked.get(walls);
  if (!ask) asked.set(walls, (ask = sorted(walls)));
  return ask;
}

function sorted(walls: readonly { ring: readonly number[] }[]): (x: number, z: number) => boolean {
  const cells = new Cells<{ ring: readonly number[]; x0: number; x1: number; z0: number; z1: number }>(16);
  for (const { ring } of walls) {
    const w = { ring, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (let i = 0; i < ring.length; i += 2) {
      w.x0 = Math.min(w.x0, ring[i]!);
      w.x1 = Math.max(w.x1, ring[i]!);
      w.z0 = Math.min(w.z0, ring[i + 1]!);
      w.z1 = Math.max(w.z1, ring[i + 1]!);
    }
    cells.add(w, w.x0, w.z0, w.x1, w.z1);
  }
  return (x, z) => cells.at(x, z).some((w) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && inRing(w.ring, x, z));
}

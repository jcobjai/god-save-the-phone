/**
 * Who is near whom on the pavement, so giving way does not mean asking everybody. A hashed grid of linked lists in fixed
 * arrays: nothing is allocated per tick. Two cells may share a bucket; callers check real distances anyway.
 */
export class CrowdGrid {
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  private readonly prev: Int32Array;
  /** Bucket each person is in, or -1. */
  private readonly at: Int32Array;
  private readonly mask: number;
  readonly found: Int32Array;

  constructor(
    count: number,
    private readonly cell: number,
    /** How many are usually about, if fewer: the buckets are for them, so that a larger pool changes nothing for a ride alone. */
    usual = count,
  ) {
    let size = 256;
    while (size < usual * 2) size *= 2;
    this.mask = size - 1;
    this.head = new Int32Array(size).fill(-1);
    this.next = new Int32Array(count).fill(-1);
    this.prev = new Int32Array(count).fill(-1);
    this.at = new Int32Array(count).fill(-1);
    this.found = new Int32Array(count * 9);
  }

  private bucket(cx: number, cz: number): number {
    return (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & this.mask;
  }

  /** Put `i` where they now are, or take them out. */
  set(i: number, active: boolean, x: number, z: number): void {
    const b = active ? this.bucket(Math.floor(x / this.cell), Math.floor(z / this.cell)) : -1;
    const was = this.at[i]!;
    if (b === was) return;
    if (was >= 0) {
      const n = this.next[i]!;
      const p = this.prev[i]!;
      if (p >= 0) this.next[p] = n;
      else this.head[was] = n;
      if (n >= 0) this.prev[n] = p;
    }
    this.at[i] = b;
    if (b < 0) return;
    const h = this.head[b]!;
    this.next[i] = h;
    this.prev[i] = -1;
    if (h >= 0) this.prev[h] = i;
    this.head[b] = i;
  }

  /** Fills `found` with everyone in the nine cells round (x, z) (some perhaps twice, and some from further off); returns how many. */
  near(x: number, z: number): number {
    const cx = Math.floor(x / this.cell);
    const cz = Math.floor(z / this.cell);
    let n = 0;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (let j = this.head[this.bucket(cx + dx, cz + dz)]!; j >= 0; j = this.next[j]!) this.found[n++] = j;
    return n;
  }
}

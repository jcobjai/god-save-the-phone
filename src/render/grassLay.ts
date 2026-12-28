import { GFX } from '../config';
import { Rng } from '../core/rng';
import { type Pt, hash01, pointInRing } from '../map/geom2d';
import { lawnWear } from './look';

/** x, z three times. */
export type Tri = readonly [number, number, number, number, number, number];
interface Edge {
  a: Pt;
  b: Pt;
  /** Off the lawn. */
  out: Pt;
}
interface Cell {
  tris: Tri[];
  edges: Edge[];
  not: (readonly Pt[])[];
}
const G = GFX.grass;

const inside = (t: Tri, x: number, z: number): boolean => {
  const p = (t[2] - t[0]) * (z - t[1]) - (t[3] - t[1]) * (x - t[0]);
  const q = (t[4] - t[2]) * (z - t[3]) - (t[5] - t[3]) * (x - t[2]);
  const r = (t[0] - t[4]) * (z - t[5]) - (t[1] - t[5]) * (x - t[4]);
  return (p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0);
};

/** GFX-MAP, step 172: where the blades of the map's lawns stand, a square of `GFX.grass.cell` m at a time. */
export class Lawns {
  private readonly cells = new Map<string, Cell>();

  /** `not`: outlines on the grass that are not grass (flower beds, a court). */
  constructor(tris: readonly Tri[], private readonly not: readonly (readonly Pt[])[]) {
    const each = (xs: readonly number[], zs: readonly number[], put: (c: Cell) => void, make: boolean): void => {
      for (let i = Math.floor((Math.min(...xs) - 0.05) / G.cell); i <= Math.floor((Math.max(...xs) + 0.05) / G.cell); i++)
        for (let j = Math.floor((Math.min(...zs) - 0.05) / G.cell); j <= Math.floor((Math.max(...zs) + 0.05) / G.cell); j++) {
          let c = this.cells.get(`${i},${j}`);
          if (!c && make) this.cells.set(`${i},${j}`, (c = { tris: [], edges: [], not: [] }));
          if (c) put(c);
        }
    };
    for (const t of tris) each([t[0], t[2], t[4]], [t[1], t[3], t[5]], (c) => c.tris.push(t), true);
    for (const r of not) each(r.map((p) => p[0]), r.map((p) => p[1]), (c) => c.not.push(r), false);
    for (const t of tris)
      for (const [i, j, k] of [[0, 2, 4], [2, 4, 0], [4, 0, 2]] as const) {
        // A long side may be a neighbour's in one part and the lawn's edge in another.
        const l = Math.hypot(t[j]! - t[i]!, t[j + 1]! - t[i + 1]!);
        const n = Math.ceil(l / 1.5);
        if (l < 0.02) continue;
        let out: Pt = [(t[j + 1]! - t[i + 1]!) / l, -(t[j]! - t[i]!) / l];
        if (out[0] * (t[k]! - t[i]!) + out[1] * (t[k + 1]! - t[i + 1]!) > 0) out = [-out[0], -out[1]];
        for (let q = 0; q < n; q++) {
          const at = (s: number): Pt => [t[i]! + (t[j]! - t[i]!) * s, t[i + 1]! + (t[j + 1]! - t[i + 1]!) * s];
          const [a, b, m] = [at(q / n), at((q + 1) / n), at((q + 0.5) / n)];
          if (this.on(m[0] + out[0] * 0.03, m[1] + out[1] * 0.03)) continue;
          this.cells.get(this.key(m[0] - out[0] * 0.01, m[1] - out[1] * 0.01))?.edges.push({ a, b, out });
        }
      }
  }

  private key(x: number, z: number): string {
    return `${Math.floor(x / G.cell)},${Math.floor(z / G.cell)}`;
  }

  private on(x: number, z: number): boolean {
    const c = this.cells.get(this.key(x, z));
    return !!c && c.tris.some((t) => inside(t, x, z)) && !c.not.some((r) => pointInRing([x, z], r));
  }

  /** Step 196: 0 on the grass, n in the nth of the outlines that are not, null on neither. */
  under(x: number, z: number): number | null {
    const c = this.cells.get(this.key(x, z));
    if (!c?.tris.some((t) => inside(t, x, z))) return null;
    return this.not.findIndex((r) => c.not.includes(r) && pointInRing([x, z], r)) + 1;
  }

  has(i: number, j: number): boolean {
    return this.cells.has(`${i},${j}`);
  }

  /**
   * The tufts of square (i, j), into `at` (x, z, turn, how tall) and `more` (lean along x and z, how far off it is still
   * seen); how many there are.
   */
  lay(i: number, j: number, at: Float32Array, more: Float32Array): number {
    const c = this.cells.get(`${i},${j}`);
    if (!c) return 0;
    const r = new Rng(1 + Math.floor(hash01(i * 7919 + j, 172) * 1e9));
    let n = 0;
    const put = (x: number, z: number, tall: number, lx: number, lz: number, see: number): void => {
      if (n >= G.most || !this.on(x, z)) return;
      const wear = lawnWear(x, z);
      if (r.next() < wear.bare * 1.1) return;
      at.set([x, z, r.next() * Math.PI * 2, tall * (1 - 0.5 * wear.bare)], n * 4);
      more.set([lx, lz, see], n * 3);
      n++;
    };
    // The edges first: if there is no room for all, it is the middle that goes thin.
    for (const e of c.edges) {
      const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      for (let q = 0; q < l * G.edge; q++) {
        const [s, back, lean] = [r.next(), 0.004 + r.next() * 0.06, r.next() * 0.9];
        put(e.a[0] + (e.b[0] - e.a[0]) * s - e.out[0] * back, e.a[1] + (e.b[1] - e.a[1]) * s - e.out[1] * back, r.range(...G.edgeTall), e.out[0] * lean, e.out[1] * lean, r.range(G.near * 1.4, G.reach));
      }
    }
    for (let q = 0; q < G.cell * G.cell * G.tufts; q++) put((i + r.next()) * G.cell, (j + r.next()) * G.cell, r.range(...G.tall), (r.next() - 0.5) * 0.9, (r.next() - 0.5) * 0.9, G.near + (G.reach - G.near) * r.next());
    return n;
  }
}

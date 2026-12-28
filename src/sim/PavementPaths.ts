import type { NavEdge, NavGraph, PavementEdge } from '../map/types';

export interface PathPoint {
  x: number;
  z: number;
  /** Unit tangent in the a -> b direction. */
  tx: number;
  tz: number;
}

/** A spot on the pavement graph a walker can be dropped at. */
export interface PathSample {
  edge: number;
  dist: number;
  x: number;
  z: number;
}

/**
 * A baked nav graph (pavements or roads), preprocessed for moving along it: edge lengths,
 * node adjacency and a coarse grid of sample points for "find me some pavement / road near here".
 */
export class GraphPaths<E extends NavEdge> {
  readonly lengths: Float32Array;
  private readonly cumulative: Float32Array[] = [];
  private readonly adjacency: number[][];
  private readonly grid = new Map<number, PathSample[]>();

  constructor(
    readonly graph: NavGraph<E>,
    sampleSpacing: number,
    private readonly cellSize: number,
    /** Edges nothing should be dropped onto (they can still be travelled). */
    noSpawn: (edge: E) => boolean = () => false,
  ) {
    const { edges, nodes } = graph;
    this.lengths = new Float32Array(edges.length);
    this.adjacency = nodes.map(() => []);
    const pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };
    edges.forEach((e, i) => {
      const cum = new Float32Array(e.points.length);
      for (let k = 1; k < e.points.length; k++) {
        const a = e.points[k - 1]!;
        const b = e.points[k]!;
        cum[k] = cum[k - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      this.cumulative.push(cum);
      const len = cum[cum.length - 1] ?? 0;
      this.lengths[i] = len;
      this.adjacency[e.a]?.push(i);
      if (e.b !== e.a) this.adjacency[e.b]?.push(i);
      if (noSpawn(e) || len < 1) return;
      const n = Math.max(1, Math.round(len / sampleSpacing));
      for (let k = 0; k < n; k++) {
        const dist = ((k + 0.5) / n) * len;
        this.pointAt(i, dist, pt);
        const key = this.cellKey(pt.x, pt.z);
        let cell = this.grid.get(key);
        if (!cell) this.grid.set(key, (cell = []));
        cell.push({ edge: i, dist, x: pt.x, z: pt.z });
      }
    });
  }

  private cellKey(x: number, z: number): number {
    return (Math.floor(x / this.cellSize) + 512) * 4096 + (Math.floor(z / this.cellSize) + 512);
  }

  /** Nearest sample point to (x, z) within the surrounding 3x3 cells that passes `ok`, or null. */
  nearestSample(x: number, z: number, ok: (s: PathSample) => boolean = () => true): PathSample | null {
    let best: PathSample | null = null;
    let bestD = Infinity;
    for (let cx = -1; cx <= 1; cx++) {
      for (let cz = -1; cz <= 1; cz++) {
        for (const s of this.samplesNear(x + cx * this.cellSize, z + cz * this.cellSize)) {
          const d = (s.x - x) ** 2 + (s.z - z) ** 2;
          if (d < bestD && ok(s)) {
            bestD = d;
            best = s;
          }
        }
      }
    }
    return best;
  }

  /** Sample points in the grid cell containing (x, z). */
  samplesNear(x: number, z: number): readonly PathSample[] {
    return this.grid.get(this.cellKey(x, z)) ?? EMPTY;
  }

  /** Every sample point. */
  samples(): PathSample[] {
    return [...this.grid.values()].flat();
  }

  edgesAt(node: number): readonly number[] {
    return this.adjacency[node] ?? EMPTY_NUM;
  }

  /** Position and tangent `dist` metres along an edge (clamped to the edge). */
  pointAt(edge: number, dist: number, out: PathPoint): PathPoint {
    const pts = this.graph.edges[edge]!.points;
    const cum = this.cumulative[edge]!;
    const d = Math.max(0, Math.min(dist, this.lengths[edge]!));
    let k = 1;
    while (k < cum.length - 1 && cum[k]! < d) k++;
    const a = pts[k - 1]!;
    const b = pts[k] ?? a;
    const seg = cum[k]! - cum[k - 1]! || 1;
    const t = (d - cum[k - 1]!) / seg;
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
    out.tx = (b[0] - a[0]) / seg;
    out.tz = (b[1] - a[1]) / seg;
    return out;
  }
}

const EMPTY: readonly PathSample[] = [];
const EMPTY_NUM: readonly number[] = [];

/** The pavement graph; walkers are never dropped onto a road crossing. */
export class PavementPaths extends GraphPaths<PavementEdge> {
  constructor(graph: NavGraph<PavementEdge>, sampleSpacing: number, cellSize: number) {
    super(graph, sampleSpacing, cellSize, (e) => e.kind === 'crossing');
  }
}

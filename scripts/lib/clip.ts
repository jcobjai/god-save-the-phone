/**
 * Polygon offsetting / boolean ops for the bake, via clipper-lib (integer Clipper 6).
 * Regions are passed around as integer `Paths` (centimetres) and only converted back
 * to metre polygons at the end.
 */
import ClipperLib from 'clipper-lib';
import earcut from 'earcut';
import { type Pt, orient, signedArea } from '../../src/map/geom2d';

export interface IntPoint {
  X: number;
  Y: number;
}
export type Paths = IntPoint[][];

export interface ExPolygon {
  /** Counter-clockwise outer ring. */
  outer: Pt[];
  /** Clockwise holes. */
  holes: Pt[][];
}

/** Whole numbers to a metre in a path. */
export const UNITS = 100;
const SCALE = UNITS;

export const toPath = (pts: readonly Pt[]): IntPoint[] => pts.map((p) => ({ X: Math.round(p[0] * SCALE), Y: Math.round(p[1] * SCALE) }));
export const fromPath = (path: IntPoint[]): Pt[] => path.map((p) => [p.X / SCALE, p.Y / SCALE] as const);

export function rectPath(minA: number, minB: number, maxA: number, maxB: number): Paths {
  return [
    toPath([
      [minA, minB],
      [maxA, minB],
      [maxA, maxB],
      [minA, maxB],
    ]),
  ];
}

/** Buffer open polylines by `halfWidth` metres with round joins and caps (or ends cut `square`); overlapping results are merged. */
export function offsetPolylines(lines: readonly (readonly Pt[])[], halfWidth: number, arcTolerance: number, square = false): Paths {
  const co = new ClipperLib.ClipperOffset(2, arcTolerance * SCALE);
  for (const line of lines) {
    if (line.length >= 2) co.AddPath(toPath(line), ClipperLib.JoinType.jtRound, square ? ClipperLib.EndType.etOpenButt : ClipperLib.EndType.etOpenRound);
  }
  const out: Paths = new ClipperLib.Paths();
  co.Execute(out, halfWidth * SCALE);
  return out;
}

/** The region grown by `d` metres all round, or shrunk where `d` is less than nothing; corners go round. */
export function offsetRegion(region: Paths, d: number, arcTolerance: number): Paths {
  const co = new ClipperLib.ClipperOffset(2, arcTolerance * SCALE);
  co.AddPaths(region, ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const out: Paths = new ClipperLib.Paths();
  co.Execute(out, d * SCALE);
  return out;
}

function run(clipType: number, subject: Paths, clip: Paths): Paths {
  const c = new ClipperLib.Clipper();
  if (subject.length) c.AddPaths(subject, ClipperLib.PolyType.ptSubject, true);
  if (clip.length) c.AddPaths(clip, ClipperLib.PolyType.ptClip, true);
  const out: Paths = new ClipperLib.Paths();
  c.Execute(clipType, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return out;
}

/** Union of closed polygons given as metre rings (any orientation). */
export function unionRings(rings: readonly (readonly Pt[])[]): Paths {
  // Force a common orientation so NonZero filling treats every ring as solid.
  return run(
    ClipperLib.ClipType.ctUnion,
    rings.filter((r) => r.length >= 3).map((r) => toPath(orient(r, true))),
    [],
  );
}

export const union = (a: Paths, b: Paths): Paths => run(ClipperLib.ClipType.ctUnion, [...a, ...b], []);
export const difference = (a: Paths, b: Paths): Paths => (a.length ? run(ClipperLib.ClipType.ctDifference, a, b) : []);
export const intersect = (a: Paths, b: Paths): Paths => (a.length && b.length ? run(ClipperLib.ClipType.ctIntersection, a, b) : []);

/** The same shape with fewer corners: those within `tolerance` metres of the line without them are left out. */
export const cleaned = (a: Paths, tolerance: number): Paths => ClipperLib.Clipper.CleanPolygons(a, tolerance * SCALE).filter((p: IntPoint[]) => p.length >= 3);

/** The same region without its pinholes, or bits of itself, smaller than `least` m2. */
export const withoutScraps = (a: Paths, least: number): Paths => a.filter((p) => Math.abs(signedArea(fromPath(p))) >= least);

/** Overlap of two simple polygons (m2). */
export function sharedArea(a: readonly Pt[], b: readonly Pt[]): number {
  return toExPolygons(intersect([toPath(orient(a, true))], [toPath(orient(b, true))])).reduce((s, p) => s + Math.abs(signedArea(p.outer)), 0);
}

/** Resolve paths into outer-with-holes polygons in metres. */
export function toExPolygons(paths: Paths): ExPolygon[] {
  if (!paths.length) return [];
  const c = new ClipperLib.Clipper();
  c.AddPaths(paths, ClipperLib.PolyType.ptSubject, true);
  const tree = new ClipperLib.PolyTree();
  c.Execute(ClipperLib.ClipType.ctUnion, tree, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  const ex: { outer: IntPoint[]; holes: IntPoint[][] }[] = ClipperLib.JS.PolyTreeToExPolygons(tree);
  const out: ExPolygon[] = [];
  for (const e of ex) {
    const outer = orient(fromPath(e.outer), true);
    if (outer.length < 3 || Math.abs(signedArea(outer)) < 0.01) continue;
    out.push({
      outer,
      holes: e.holes.map((h) => orient(fromPath(h), false)).filter((h) => h.length >= 3 && Math.abs(signedArea(h)) >= 0.01),
    });
  }
  return out;
}

/** Triangulate a polygon with holes. Calls back with counter-clockwise triangles. */
export function triangulate(poly: ExPolygon, emit: (a: Pt, b: Pt, c: Pt) => void): void {
  const pts: Pt[] = [...poly.outer];
  const holeIdx: number[] = [];
  for (const h of poly.holes) {
    holeIdx.push(pts.length);
    pts.push(...h);
  }
  const flat = new Array<number>(pts.length * 2);
  for (let i = 0; i < pts.length; i++) {
    flat[i * 2] = pts[i]![0];
    flat[i * 2 + 1] = pts[i]![1];
  }
  const tris = earcut(flat, holeIdx, 2);
  for (let i = 0; i < tris.length; i += 3) {
    const a = pts[tris[i]!]!;
    let b = pts[tris[i + 1]!]!;
    let c = pts[tris[i + 2]!]!;
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(cross) < 1e-6) continue;
    if (cross < 0) [b, c] = [c, b];
    emit(a, b, c);
  }
}

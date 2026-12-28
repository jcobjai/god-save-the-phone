/**
 * Build-time only: data/soho-overpass.json (cached OSM extract, ODbL) ->
 *   public/assets/map/city.glb        render mesh (atlas-textured, tinted, baked AO, chunked)
 *   public/assets/map/collision.json  building wall loops + world bounds
 *   public/assets/map/nav.json        road / pavement graphs, places, spawns, props
 *   public/assets/tex/city-*.png      the painted tile sheet (original art, not map data)
 *
 * Deterministic and offline: same input file -> same output bytes.
 * The bake works in map coordinates [e, n] (east, north, metres) and converts to the
 * game's world frame (+X east, -Z north) only when emitting.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { BAKE, CITY_DETAIL, GFX, IRON, LONDON, MAP, PLAY, STATUE, TACTILE } from '../src/config';
import { oneShop } from '../src/map/shopRuns';
import { type Pt, centroid, hash01, orient, pointInRing, signedArea, simplifyLine, simplifyRing } from '../src/map/geom2d';
import { type Tags, estimateHeight } from '../src/map/heights';
import { lowerHuts } from './lib/huts';
import { bboxLocal, insetRect, lonLatToLocal } from '../src/map/projection';
import type { CollisionData, CollisionWall, NavData, NavGraph, NavPlay, NavProp, NavSite, PavementEdge, PavementKind, RoadEdge, XZ } from '../src/map/types';
import { type ExPolygon, type Paths, cleaned, difference, intersect, offsetPolylines, offsetRegion, rectPath, toExPolygons, triangulate, union, unionRings, withoutScraps } from './lib/clip';
import { sitePlot } from './lib/sites';
import { layPlay, playWalls } from '../src/map/play';
import { gardenPaths, offWalls } from './lib/gardens';
import { cornerRoom, nearPiece, roundAll, roundCorners, smoothKerb, softKerb } from './lib/corners';
import { type KerbEdge, kerbUv } from './lib/kerb';
import { insideEdges, planTactile } from './lib/tactile';
import { planDrops } from './lib/drops';
import { offRoad } from './lib/offRoad';
import { planIron } from './lib/iron';
import { settsOf } from './lib/setts';
import { besideWalls, shortOfWalls } from './lib/footways';
import { tapers } from './lib/tapers';
import { ALONG, O } from '../src/slice/stretch';
import { dropPieces, heightOn } from '../src/map/drops';
import { tileLayer } from '../src/map/tiles';
import { bakeAtlas } from './lib/atlas';
import { type ShopPoi, planVenues } from './lib/venues';
import { planArchways } from './lib/passages';
import { CityContext, contains, type Prism, type Street, emitBuildings, wingKey, emitCentrePoint, inRing } from './lib/buildings';
import { emitFarBlocks } from './lib/farTown';
import { type LondonRoad, RoadIndex, emitMarkings, findZebras, placeABoards, placeBollards, placeIslands, placeLamps, placeSignal, side } from './lib/london';
import { type GlbMesh, MeshBuilder, type V3, writeGlb } from './lib/glb';
import { separate } from './lib/overlaps';
import { clearShops } from './lib/raised';
import { joinExtracts } from './lib/extracts';
import { STAGE, type StagePlace } from '../src/map/stage';
import { ATLAS_ALBEDO_PATH, ATLAS_GLOW_PATH, CITY_GLB_PATH, COLLISION_PATH, MAP_OUT_DIR, NAV_PATH, OSM_EXTRACTS, PLAN_DIR, TEX_OUT_DIR } from './lib/paths';

// ---------------------------------------------------------------------------
// OSM input
// ---------------------------------------------------------------------------

interface LatLon {
  lat: number;
  lon: number;
}
interface OsmMember {
  type: string;
  ref: number;
  role: string;
  geometry?: (LatLon | null)[];
}
interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  nodes?: number[];
  geometry?: (LatLon | null)[];
  members?: OsmMember[];
}

const ATTRIBUTION = 'Map data from OpenStreetMap, © OpenStreetMap contributors, https://www.openstreetmap.org/copyright';
const LICENCE = 'ODbL 1.0 — https://opendatacommons.org/licenses/odbl/';

/** Hand-placed named places (WGS84), per stage (src/map/stage.ts). Spawns are snapped to the nearest drivable road. */
const PLACES: StagePlace[] = STAGE.places;

const PROP_TYPES: Record<string, string> = {
  'highway=traffic_signals': 'signal',
  'highway=street_lamp': 'lamp',
  'highway=bus_stop': 'bus_stop',
  'amenity=bench': 'bench',
  'amenity=post_box': 'post_box',
  'amenity=waste_basket': 'bin',
  'amenity=telephone': 'phone_box',
  'amenity=bicycle_parking': 'bike_rack',
  'natural=tree': 'tree',
};

const VEHICLE_CLASSES = new Set(Object.keys(BAKE.roadWidth));
const FOOT_CLASSES = new Set(['footway', 'path', 'pedestrian']);
const GREEN_LEISURE = new Set(['park', 'garden', 'playground']);
const GREEN_LANDUSE = new Set(['grass', 'village_green', 'recreation_ground', 'flowerbed', 'cemetery']);

// ---------------------------------------------------------------------------
// Frames and small helpers
// ---------------------------------------------------------------------------

const project = (g: LatLon): Pt => {
  const p = lonLatToLocal(g.lon, g.lat);
  return [p.x, -p.z];
};
const world = (p: Pt, y: number): V3 => [p[0], y, -p[1]];
const r2 = (v: number): number => Math.round(v * 100) / 100;
const xz = (p: Pt): XZ => [r2(p[0]), r2(-p[1])];

const playable = bboxLocal();
/** Render extent in map coords [e, n]. */
const EXT = {
  minE: playable.minX - BAKE.renderMargin,
  maxE: playable.maxX + BAKE.renderMargin,
  minN: -playable.maxZ - BAKE.renderMargin,
  maxN: -playable.minZ + BAKE.renderMargin,
};
const inExtent = (p: Pt): boolean => p[0] >= EXT.minE && p[0] <= EXT.maxE && p[1] >= EXT.minN && p[1] <= EXT.maxN;
const onExtentEdge = (p: Pt): boolean =>
  Math.abs(p[0] - EXT.minE) < 0.02 || Math.abs(p[0] - EXT.maxE) < 0.02 || Math.abs(p[1] - EXT.minN) < 0.02 || Math.abs(p[1] - EXT.maxN) < 0.02;

const isNo = (v: string | undefined): boolean => v === 'no' || v === 'none' || v === 'separate';
const layerOf = (t: Tags): number => Number.parseInt(t.layer ?? '0', 10) || 0;

function wayPoints(el: { geometry?: (LatLon | null)[] }): Pt[] {
  return (el.geometry ?? []).filter((g): g is LatLon => g !== null).map(project);
}

/** Drop the repeated closing vertex; returns null if the way is not a closed ring. */
function closedRing(pts: Pt[]): Pt[] | null {
  if (pts.length < 4) return null;
  const a = pts[0]!;
  const b = pts[pts.length - 1]!;
  if (Math.abs(a[0] - b[0]) > 1e-6 || Math.abs(a[1] - b[1]) > 1e-6) return null;
  return pts.slice(0, -1);
}

/** Stitch multipolygon member ways of one role into closed rings. */
function assembleRings(members: OsmMember[], role: 'outer' | 'inner'): Pt[][] {
  const pieces = members
    .filter((m) => m.type === 'way' && (m.role === role || (role === 'outer' && m.role === '')))
    .map((m) => wayPoints(m))
    .filter((p) => p.length >= 2);
  const key = (p: Pt): string => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  const rings: Pt[][] = [];
  const open: Pt[][] = [];
  for (const p of pieces) {
    const ring = closedRing(p);
    if (ring) rings.push(ring);
    else open.push([...p]);
  }
  while (open.length) {
    const cur = open.pop()!;
    let grew = true;
    while (grew && key(cur[0]!) !== key(cur[cur.length - 1]!)) {
      grew = false;
      for (let i = 0; i < open.length; i++) {
        const o = open[i]!;
        const tail = key(cur[cur.length - 1]!);
        if (key(o[0]!) === tail) cur.push(...o.slice(1));
        else if (key(o[o.length - 1]!) === tail) cur.push(...[...o].reverse().slice(1));
        else continue;
        open.splice(i, 1);
        grew = true;
        break;
      }
    }
    const ring = closedRing(cur);
    if (ring) rings.push(ring);
  }
  return rings;
}

interface Area {
  id: number;
  tags: Tags;
  outer: Pt[];
  holes: Pt[][];
}

/** Closed ways and multipolygon relations -> polygons with holes. */
function areasOf(el: OsmElement): Area[] {
  const tags = el.tags ?? {};
  if (el.type === 'way') {
    const ring = closedRing(wayPoints(el));
    return ring ? [{ id: el.id, tags, outer: orient(ring, true), holes: [] }] : [];
  }
  if (el.type === 'relation' && el.members) {
    const outers = assembleRings(el.members, 'outer').map((r) => orient(r, true));
    const inners = assembleRings(el.members, 'inner').map((r) => orient(r, false));
    return outers.map((outer, i) => ({
      id: el.id * 16 + i,
      tags,
      outer,
      holes: inners.filter((h) => pointInRing(h[0]!, outer)),
    }));
  }
  return [];
}

// ---------------------------------------------------------------------------
// Mesh chunks
// ---------------------------------------------------------------------------

const builders = new Map<string, MeshBuilder>();
const landmark = new MeshBuilder('lmk_centre_point');
function chunk(layer: string, at: Pt): MeshBuilder {
  const i = Math.max(0, Math.floor((at[0] - EXT.minE) / BAKE.chunkSize));
  const j = Math.max(0, Math.floor((at[1] - EXT.minN) / BAKE.chunkSize));
  const name = `${layer}_${String(i).padStart(2, '0')}_${String(j).padStart(2, '0')}`;
  let b = builders.get(name);
  if (!b) {
    b = new MeshBuilder(name);
    builders.set(name, b);
  }
  return b;
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

interface Footprint extends Area {
  part: boolean;
  c: Pt;
  area: number;
  parent?: Footprint;
  partArea: number;
}

function buildingHeight(f: Footprint): { y0: number; y1: number } {
  const est = estimateHeight(f.tags);
  let y1 = est.height;
  if (est.source === 'default') {
    const landmark = f.tags.name ? BAKE.landmarks[f.tags.name] : undefined;
    if (landmark) y1 = landmark;
    else if (f.parent) y1 = buildingHeight(f.parent).y1;
    else y1 = BAKE.untaggedHeight.min + hash01(f.id, 1) * (BAKE.untaggedHeight.max - BAKE.untaggedHeight.min);
  }
  let y0 = est.minHeight < y1 ? est.minHeight : 0;
  const kind = f.part ? f.tags['building:part'] : f.tags.building;
  if (kind === 'roof' && est.source === 'default') y1 = BAKE.canopy;
  if (kind === 'roof' && y0 === 0) y0 = Math.max(y1 - 0.4, 0); // canopy: open underneath
  return { y0, y1 };
}

/** Distance from a point to a polyline (map coords). */
function toLine(p: Pt, pts: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i]!, pts[i + 1]!];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t));
  }
  return best;
}

/** FB-1211-16: buildings on the grand streets get their tall storeys (`BAKE.grand`). Ground-standing volumes only. */
function raiseGrand(prisms: Prism[], roads: readonly Road[]): number {
  const G = BAKE.grand;
  const lines = roads.filter((r) => G.streets.includes(r.tags.name ?? '')).map((r) => r.pts);
  let n = 0;
  for (const p of prisms) {
    if (p.y0 > 0.5 || !p.outer.some((q) => lines.some((l) => toLine(q, l) < G.reach))) continue;
    const est = estimateHeight(p.tags);
    if (est.source === 'height') continue;
    const levels = Number.parseFloat(p.tags['building:levels'] ?? '');
    const roof = Number.parseFloat(p.tags['roof:levels'] ?? '') || 0;
    const y1 = est.source === 'levels' && levels > 0 ? (levels + roof) * G.storey : G.untagged.min + hash01(p.id, 1) * (G.untagged.max - G.untagged.min);
    if (y1 > p.y1) {
      p.y1 = y1;
      n++;
    }
  }
  return n;
}

const covers = (q: Prism, x: number, y: number): boolean => pointInRing([x, y], q.outer) && !q.holes.some((h) => pointInRing([x, y], h));

/** Is a raised volume held up: by something under enough of it, or by growing out of the side of something? */
function heldUp(p: Prism, held: readonly Prism[]): boolean {
  const S = BAKE.support;
  const xs = p.outer.map((q) => q[0]);
  const ys = p.outer.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const near = held.filter((q) => q !== p && q.outer.some((v, i) => {
    const w = q.outer[(i + 1) % q.outer.length]!;
    return Math.max(v[0], w[0]) > x0 && Math.min(v[0], w[0]) < x1 && Math.max(v[1], w[1]) > y0 && Math.min(v[1], w[1]) < y1;
  }));
  const under = near.filter((q) => q.y0 < p.y0 && q.y1 >= p.y0 - S.gap);
  let n = 0;
  let on = 0;
  for (let x = x0 + S.step / 2; x < x1; x += S.step)
    for (let y = y0 + S.step / 2; y < y1; y += S.step) {
      if (!covers(p, x, y)) continue;
      n++;
      if (under.some((q) => covers(q, x, y))) on++;
    }
  if (n > 0 && on / n >= S.least) return true;
  const beside = near.filter((q) => q.y0 < p.y0 + 1 && q.y1 > p.y0 + 1);
  let m = 0;
  let against = 0;
  p.outer.forEach((v, i) => {
    const w = p.outer[(i + 1) % p.outer.length]!;
    const l = Math.hypot(w[0] - v[0], w[1] - v[1]);
    for (let d = 0.25; d < l; d += 0.5) {
      const [x, y] = [v[0] + ((w[0] - v[0]) * d) / l, v[1] + ((w[1] - v[1]) * d) / l];
      const [nx, ny] = [((w[1] - v[1]) / l) * S.touch, (-(w[0] - v[0]) / l) * S.touch];
      m++;
      if (beside.some((q) => covers(q, x + nx, y + ny) || covers(q, x - nx, y - ny))) against++;
    }
  });
  return m > 0 && against / m >= S.beside;
}

/**
 * The stage's hand-built landmarks (STAGE-DIALS): each way and every part standing inside it come out of the bake; what is
 * left is its outline, for the runtime model (nav.landmarks) and as one plain collision wall. A node is a post.
 */
function handBuilt(elements: OsmElement[], prisms: Prism[]): { nav: NonNullable<NavData['landmarks']>[number]; wall: CollisionWall }[] {
  const out: { nav: NonNullable<NavData['landmarks']>[number]; wall: CollisionWall }[] = [];
  // (A part of one that stands on a roof may have been set on the ground, `heldUp`: it goes by what the map says of it.)
  for (const l of STAGE.landmarks) {
    const el = elements.find((e) => e.type === l.type && e.id === l.osm);
    if (!el) throw new Error(`bake-map: landmark ${l.id} (${l.type} ${l.osm}) is not in the extract`);
    if (l.type === 'node') {
      const [x, z] = xz(project({ lat: el.lat!, lon: el.lon! }));
      const ring: number[] = [];
      for (let i = 0; i < 8; i++) ring.push(r2(x + Math.cos((i * Math.PI) / 4) * 1.4), r2(z + Math.sin((i * Math.PI) / 4) * 1.4));
      out.push({ nav: { id: l.id, x, z }, wall: { y0: 0, y1: l.h, ring, hand: l.id } });
      continue;
    }
    const a = areasOf(el)[0];
    if (!a) throw new Error(`bake-map: landmark ${l.id} has no outline`);
    const outer = simplifyRing(a.outer, BAKE.ringTolerance);
    let dropped = 0;
    for (let i = prisms.length - 1; i >= 0; i--) {
      const p = prisms[i]!;
      if (p.id !== l.osm && ((l.on && p.y0 < l.on - 0.5 && !p.tags['min_height']) || !pointInRing(centroid(p.outer), outer))) continue;
      prisms.splice(i, 1);
      dropped++;
    }
    const ring = simplifyRing(outer, BAKE.collisionTolerance).flatMap((q) => xz(q));
    const [x, z] = xz(centroid(outer));
    out.push({ nav: { id: l.id, x, z, ring }, wall: { y0: l.on ?? 0, y1: l.h, ring, hand: l.id } });
    console.log(`bake-map: landmark ${l.id}: ${dropped} volumes left to the hand-built model`);
  }
  return out;
}

/** GFX-MAP, step 164: one plot for each piece of land being built on, pieces near each other taken together. */
function buildingSites(elements: OsmElement[], nav: NavData, walls: readonly CollisionWall[], inPlay: (p: Pt) => boolean): NavSite[] {
  const S = BAKE.sites;
  const land = elements.filter((e) => e.tags?.landuse === 'construction' || e.tags?.landuse === 'brownfield').flatMap((e) => areasOf(e)).filter((a) => inPlay(centroid(a.outer)))
    .map((a) => ({ c: centroid(a.outer), ring: a.outer.map(([e, n]): [number, number] => [e, -n]) }));
  const groups: (typeof land)[] = [];
  for (const a of land) {
    const near = groups.find((g) => g.some((b) => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < S.join));
    if (near) near.push(a);
    else groups.push([a]);
  }
  const cutFile = `${PLAN_DIR}/cutData.json`;
  const cuts = existsSync(cutFile) ? (JSON.parse(readFileSync(cutFile, 'utf8')) as { path: [number, number][] }[]) : [];
  type Line = readonly (readonly [number, number])[];
  const ringOf = (w: CollisionWall): Line => Array.from({ length: w.ring.length / 2 + 1 }, (_, i) => [w.ring[(i * 2) % w.ring.length]!, w.ring[(i * 2 + 1) % w.ring.length]!] as const);
  const lines: { pts: Line; keep: number }[] = [
    ...nav.roads.edges.map((e) => ({ pts: e.points, keep: S.road })),
    ...nav.pavements.edges.map((e) => ({ pts: e.points, keep: S.walk })),
    ...cuts.map((c) => ({ pts: c.path, keep: S.walk })),
    ...walls.filter((w) => w.y0 < 2.5).map((w) => ({ pts: ringOf(w), keep: S.wall })),
  ];
  const spots = [...nav.props.map((p) => ({ x: p.x, z: p.z, keep: S.prop })), ...[...nav.places, ...nav.spawns].map((p) => ({ x: p.x, z: p.z, keep: S.place }))];
  const out: NavSite[] = [];
  for (const g of groups) {
    const all = g.flatMap((a) => a.ring);
    const [x0, x1] = [Math.min(...all.map((p) => p[0])) - 9, Math.max(...all.map((p) => p[0])) + 9];
    const [z0, z1] = [Math.min(...all.map((p) => p[1])) - 9, Math.max(...all.map((p) => p[1])) + 9];
    const segs = lines.flatMap((l) => l.pts.slice(1).map((b, i) => ({ a: l.pts[i]!, b, keep: l.keep })))
      .filter(({ a, b }) => Math.max(a[0], b[0]) > x0 && Math.min(a[0], b[0]) < x1 && Math.max(a[1], b[1]) > z0 && Math.min(a[1], b[1]) < z1);
    const solid = walls.filter((w) => w.y0 < 2.5).map((w) => ringOf(w).slice(1) as [number, number][]).filter((r) => r.some((p) => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1));
    const plot = sitePlot(g.map((a) => a.ring), (x, z) => {
      let d = 99;
      for (const { a, b, keep } of segs) {
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        d = Math.min(d, Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) - keep);
      }
      for (const s of spots) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.keep);
      return d > 0 && solid.some((r) => pointInRing([x, z], r)) ? -1 : d;
    });
    if (plot) out.push(plot);
  }
  return out;
}

function collectPrisms(elements: OsmElement[]): Prism[] {
  const footprints: Footprint[] = [];
  for (const el of elements) {
    const t = el.tags ?? {};
    const isPart = t['building:part'] !== undefined && t['building:part'] !== 'no';
    const isBuilding = t.building !== undefined && t.building !== 'no';
    if (!isPart && !isBuilding) continue;
    if (t.location === 'underground' || layerOf(t) < 0) continue;
    // Lift shafts and station halls mapped on floors below the street: not something to ride into.
    // Only loose parts: a whole building tagged -1 is one with a basement restaurant.
    const levels = (t.level ?? '').split(/[;,]/).filter((v) => v.trim() !== '').map(Number);
    if (isPart && !isBuilding && levels.length > 0 && levels.every((v) => v < 0)) continue;
    for (const a of areasOf(el)) {
      const outer = simplifyRing(a.outer, BAKE.ringTolerance);
      if (outer.length < 3) continue;
      const c = centroid(outer);
      if (!inExtent(c)) continue;
      const holes = a.holes.map((h) => simplifyRing(h, BAKE.ringTolerance)).filter((h) => h.length >= 3);
      // A way tagged both building and building:part is a self-contained building.
      footprints.push({ ...a, outer, holes, part: isPart && !isBuilding, c, area: Math.abs(signedArea(outer)), partArea: 0 });
    }
  }

  // Simple 3D Buildings: where parts exist they replace the outline.
  const outlines = footprints.filter((f) => !f.part);
  for (const p of footprints) {
    if (!p.part) continue;
    const parent = outlines.find((o) => pointInRing(p.c, o.outer));
    if (parent) {
      p.parent = parent;
      parent.partArea += p.area;
    }
  }

  const prisms: Prism[] = [];
  for (const f of footprints) {
    // Outline mostly covered by its parts -> the parts stand in for it.
    if (!f.part && f.partArea > f.area * 0.6) continue;
    const { y0, y1 } = buildingHeight(f);
    if (y1 - y0 < 0.2) continue;
    prisms.push({ id: f.id, outer: f.outer, holes: f.holes, y0, y1, tags: f.tags });
  }
  // Stable order regardless of Overpass element order.
  prisms.sort((a, b) => a.id - b.id);
  // Nothing floats: the mapped podium or columns under a raised volume may not be in the extract.
  const held = prisms.filter((p) => p.y0 <= 1);
  let loose = prisms.filter((p) => p.y0 > 1);
  for (let more = true; more; ) {
    const next = loose.filter((p) => heldUp(p, held));
    more = next.length > 0;
    held.push(...next);
    loose = loose.filter((p) => !next.includes(p));
  }
  for (const p of loose) p.y0 = 0;
  console.log(`bake-map: ${loose.length} floating volumes set on the ground, ${clearShops(prisms)} raised clear of the shops under them`);
  return prisms;
}

// ---------------------------------------------------------------------------
// Highways
// ---------------------------------------------------------------------------

interface Way {
  id: number;
  tags: Tags;
  nodes: number[];
  pts: Pt[];
}

interface Road extends Way {
  class: string;
  width: number;
  oneway: boolean;
}

function roadWidth(t: Tags, cls: string): number {
  const tagged = Number.parseFloat(t.width ?? '');
  const lanes = Number.parseFloat(t.lanes ?? '');
  let w: number;
  if (Number.isFinite(tagged) && tagged > 0) w = tagged;
  else if (Number.isFinite(lanes) && lanes > 0) w = lanes * BAKE.laneWidth;
  else {
    w = BAKE.roadWidth[cls] ?? BAKE.roadWidth.unclassified!;
    if (t.dual_carriageway === 'yes') w *= BAKE.dualCarriagewayFactor;
  }
  return Math.min(Math.max(w, BAKE.minRoadWidth), BAKE.maxRoadWidth);
}

/** Flights of steps, which nobody rides or walks by the graph; in a garden they are part of its paths (step 161). */
const stepsIn = (elements: readonly OsmElement[]): { pts: Pt[]; kind: string; tags: Tags }[] =>
  elements.filter((el) => el.type === 'way' && el.tags?.highway === 'steps' && layerOf(el.tags) >= 0 && el.tags.tunnel !== 'yes' && el.tags.indoor !== 'yes' && el.tags.level === undefined)
    .map((el) => ({ pts: wayPoints(el), kind: 'steps', tags: el.tags! })).filter((w) => w.pts.length > 1);

function collectHighways(elements: OsmElement[]): { roads: Road[]; foot: (Way & { kind: PavementKind })[]; plazaAreas: Area[] } {
  const roads: Road[] = [];
  const foot: (Way & { kind: PavementKind })[] = [];
  const plazaAreas: Area[] = [];
  for (const el of elements) {
    const t = el.tags ?? {};
    const hw = t.highway;
    if (el.type !== 'way' || !hw || !el.nodes) continue;
    // A named mews under a building is mapped as a tunnel but is at street level.
    const covered = hw === 'service' && t.covered === 'yes' && t.name !== undefined;
    if ((!covered && (t.tunnel === 'yes' || layerOf(t) < 0)) || t.indoor === 'yes' || t.level !== undefined || t.location === 'underground') continue;
    const pts = wayPoints(el);
    if (pts.length < 2 || pts.length !== el.nodes.length) continue;
    const way: Way = { id: el.id, tags: t, nodes: el.nodes, pts };

    // Streets that were recently pedestrianised in OSM (e.g. Oxford Street) stay rideable roads in the game.
    const was = t['was:highway'];
    const cls = VEHICLE_CLASSES.has(hw) ? hw : hw === 'pedestrian' && was && VEHICLE_CLASSES.has(was) ? was : null;
    if (cls) {
      if (t.area === 'yes') continue;
      const rev = t.oneway === '-1';
      roads.push({
        ...way,
        nodes: rev ? [...el.nodes].reverse() : el.nodes,
        pts: rev ? [...pts].reverse() : pts,
        class: cls,
        width: roadWidth(t, cls),
        oneway: t.oneway === 'yes' || t.oneway === '-1' || t.junction === 'roundabout',
      });
      continue;
    }
    if (!FOOT_CLASSES.has(hw)) continue;
    if (t.access === 'private' || t.access === 'no') continue;
    if (t.area === 'yes') {
      if (hw === 'pedestrian') plazaAreas.push(...areasOf(el));
      continue;
    }
    const kind: PavementKind = hw === 'pedestrian' ? 'pedestrian' : t.footway === 'crossing' ? 'crossing' : 'footway';
    foot.push({ ...way, kind });
  }
  roads.sort((a, b) => a.id - b.id);
  foot.sort((a, b) => a.id - b.id);
  return { roads, foot, plazaAreas };
}

/** Offset a polyline sideways (positive = left of travel). Mitres are clamped so sharp bends do not spike. */
function offsetLine(pts: readonly Pt[], d: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const a = pts[Math.max(i - 1, 0)]!;
    const b = pts[Math.min(i + 1, pts.length - 1)]!;
    // At the ends one of the two "segments" is degenerate; reuse the other's normal.
    let n1 = unitNormal(a, p);
    let n2 = unitNormal(p, b);
    if (n1[0] === 0 && n1[1] === 0) n1 = n2;
    if (n2[0] === 0 && n2[1] === 0) n2 = n1;
    let nx = n1[0] + n2[0];
    let ny = n1[1] + n2[1];
    const len = Math.hypot(nx, ny);
    if (len < 1e-6) {
      // Hairpin: just use the incoming normal.
      nx = n1[0];
      ny = n1[1];
    } else {
      nx /= len;
      ny /= len;
      // Mitre so the distance holds on both adjoining segments, clamped at 2x for sharp bends.
      const k = 1 / Math.max(nx * n1[0] + ny * n1[1], 0.5);
      nx *= k;
      ny *= k;
    }
    out.push([p[0] + nx * d, p[1] + ny * d]);
  }
  return out;
}
function unitNormal(a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  return len < 1e-9 ? [0, 0] : [-dy / len, dx / len];
}

/** Split ways into graph edges at shared nodes, dropping anything outside the baked extent. */
function buildGraph<W extends Way, E extends { a: number; b: number; points: XZ[] }>(
  ways: readonly W[],
  make: (w: W, a: number, b: number, points: XZ[]) => E,
): NavGraph<E> {
  const uses = new Map<number, number>();
  for (const w of ways) {
    w.nodes.forEach((n, i) => uses.set(n, (uses.get(n) ?? 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)));
  }
  const nodes: XZ[] = [];
  const index = new Map<number, number>();
  const nodeIndex = (id: number, p: Pt): number => {
    let i = index.get(id);
    if (i === undefined) {
      i = nodes.push(xz(p)) - 1;
      index.set(id, i);
    }
    return i;
  };
  const edges: E[] = [];
  for (const w of ways) {
    let run: number[] = [];
    const flush = (): void => {
      if (run.length >= 2) {
        const first = run[0]!;
        const last = run[run.length - 1]!;
        edges.push(make(w, nodeIndex(w.nodes[first]!, w.pts[first]!), nodeIndex(w.nodes[last]!, w.pts[last]!), run.map((i) => xz(w.pts[i]!))));
      }
      run = [];
    };
    for (let i = 0; i < w.pts.length; i++) {
      if (!inExtent(w.pts[i]!)) {
        flush();
        continue;
      }
      run.push(i);
      if (run.length >= 2 && (uses.get(w.nodes[i]!) ?? 0) > 1) {
        flush();
        run = [i];
      }
    }
    flush();
  }
  return { nodes, edges };
}

// ---------------------------------------------------------------------------
// Ground
// ---------------------------------------------------------------------------

const WHITE: V3 = [1, 1, 1];

/** How high the ground is: the same all over, or by place (a dropped kerb). */
type High = number | ((p: Pt) => number);
const up = (p: Pt, y: High): V3 => world(p, typeof y === 'number' ? y : y(p));

function emitFlat(layer: string, region: Paths, y: High, tile: string, cell: Paths, at: Pt): number {
  let tris = 0;
  const b = chunk(layer, at);
  const size = CITY_DETAIL.groundTile[tile]!;
  // Whole-tile offset per chunk: keeps UVs small enough for 16 bits and continuous across chunks.
  const oe = Math.round(at[0] / size);
  const on = Math.round(at[1] / size);
  const uv = (p: Pt) => [p[0] / size - oe, p[1] / size - on] as const;
  for (const poly of toExPolygons(intersect(region, cell))) {
    triangulate(poly, (a, c, d) => {
      b.addTri(up(a, y), up(c, y), up(d, y), WHITE, WHITE, WHITE, { layer: tileLayer(tile), uv: [uv(a), uv(c), uv(d)], flat: true });
      tris++;
    });
  }
  return tris;
}

/** The kerbstones' tops in one cell: the kerb's tile laid along the edge of the road (`kerbUv`). */
function emitKerb(region: Paths, edges: readonly KerbEdge[], y: High, cell: Paths, at: Pt): number {
  let tris = 0;
  const b = chunk('gnd', at);
  for (const poly of toExPolygons(intersect(region, cell))) {
    const xs = poly.outer.map((p) => p[0]);
    const ys = poly.outer.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
    const near = edges.filter((e) => Math.max(e.a[0], e.b[0]) > x0 && Math.min(e.a[0], e.b[0]) < x1 && Math.max(e.a[1], e.b[1]) > y0 && Math.min(e.a[1], e.b[1]) < y1);
    triangulate(poly, (a, c, d) => {
      const uv = kerbUv([a, c, d], near, CITY_DETAIL.groundTile.gnd_kerb!);
      b.addTri(up(a, y), up(c, y), up(d, y), WHITE, WHITE, WHITE, { layer: tileLayer('gnd_kerb'), uv: [uv[0]!, uv[1]!, uv[2]!], flat: true });
      tris++;
    });
  }
  return tris;
}

/** Cut-out railing panels along the edge of every fair-sized garden, leaving gates where a footway crosses. */
function emitRailings(elements: readonly OsmElement[]): number {
  const R = LONDON.railing;
  const paths = collectHighways([...elements]).foot.map((f) => f.pts);
  /** Does a footway cut across the edge (direction u) here? One running alongside is not a gate. */
  const nearPath = (q: Pt, u: Pt): boolean =>
    paths.some((pts) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        if (Math.abs(dx * u[1] - dy * u[0]) < 0.5 * Math.hypot(dx, dy)) continue;
        const k = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(q[0] - a[0] - dx * k, q[1] - a[1] - dy * k) < R.gate) return true;
      }
      return false;
    });
  let count = 0;
  const seen = new Set<string>();
  for (const el of elements) {
    const t = el.tags ?? {};
    if (!t.leisure || !(t.leisure === 'park' || t.leisure === 'garden') || layerOf(t) < 0) continue;
    for (const a of areasOf(el)) {
      if (Math.abs(signedArea(a.outer)) < R.minArea || !inExtent(centroid(a.outer))) continue;
      const ring = simplifyRing(a.outer, 0.3);
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length]!;
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const n = Math.max(1, Math.round(len / R.panel));
        const dir: Pt = [(q[0] - p[0]) / (len || 1), (q[1] - p[1]) / (len || 1)];
        for (let k = 0; k < n; k++) {
          const u: Pt = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
          const v: Pt = [p[0] + ((q[0] - p[0]) * (k + 1)) / n, p[1] + ((q[1] - p[1]) * (k + 1)) / n];
          const mid: Pt = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
          const key = `${mid[0].toFixed(0)},${mid[1].toFixed(0)}`;
          if (seen.has(key) || nearPath(mid, dir)) continue;
          seen.add(key);
          const y0 = BAKE.kerbHeight;
          const c: V3 = [1, 1, 1];
          chunk('cut', mid).addQuad(world(u, y0), world(v, y0), world(v, y0 + R.height), world(u, y0 + R.height), c, c, c, c, { layer: tileLayer('railing'), uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
          count++;
        }
      });
    }
  }
  return count;
}

function nearestOnRoads(graph: NavGraph<RoadEdge>, p: XZ): { x: number; z: number; heading: number; road: string } | null {
  let best: { x: number; z: number; heading: number; road: string } | null = null;
  let bestD = Infinity;
  for (const e of graph.edges) {
    if (e.class === 'service') continue;
    for (let i = 0; i + 1 < e.points.length; i++) {
      const a = e.points[i]!;
      const b = e.points[i + 1]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = dx * dx + dz * dz;
      if (len < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len));
      const x = a[0] + t * dx;
      const z = a[1] + t * dz;
      const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < bestD) {
        bestD = d;
        // Compass bearing: 0 = north (-Z), PI/2 = east (+X).
        best = { x: r2(x), z: r2(z), heading: Math.round(Math.atan2(dx, -dz) * 1000) / 1000, road: e.name };
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const missing = OSM_EXTRACTS.find((e) => !existsSync(e.file));
  if (missing) {
    console.error(`bake-map: ${missing.file} not found. Run "npm run fetch-map" first.`);
    process.exitCode = 1;
    return;
  }
  const t0 = performance.now();
  const elements = joinExtracts(OSM_EXTRACTS.map((e) => (JSON.parse(readFileSync(e.file, 'utf8')) as { elements: OsmElement[] }).elements));
  for (const el of elements) if (el.type === 'way' && STAGE.tags[el.id]) el.tags = { ...el.tags, ...STAGE.tags[el.id] };
  console.log(`bake-map: ${elements.length} OSM elements`);

  // --- buildings ---
  const prisms = collectPrisms(elements);
  const hand = handBuilt(elements, prisms);
  const heights = prisms.map((p) => p.y1).sort((a, b) => a - b);
  console.log(
    `bake-map: ${prisms.length} building volumes, heights ${heights[0]!.toFixed(1)}–${heights[heights.length - 1]!.toFixed(1)} m (median ${heights[heights.length >> 1]!.toFixed(1)} m)`,
  );

  // --- highways ---
  const { roads, foot, plazaAreas } = collectHighways(elements);
  const grand = raiseGrand(prisms, roads);
  console.log(`bake-map: ${lowerHuts(prisms)} kiosks, sheds and huts of one low storey`);
  console.log(`bake-map: ${grand} buildings on the grand streets raised to their tall storeys`);
  const streets: Street[] = [
    ...roads.filter((r) => r.class !== 'service').map((r) => ({ pts: r.pts, halfWidth: r.width / 2, name: r.tags.name ?? '' })),
    ...foot.filter((f) => f.kind === 'pedestrian').map((f) => ({ pts: f.pts, halfWidth: BAKE.pedestrianWidth / 2, name: f.tags.name ?? '' })),
  ];
  const ctx = new CityContext(prisms, streets);
  ctx.archways = planArchways(prisms, roads, foot.filter((f) => f.tags.tunnel === 'building_passage' && f.kind !== 'crossing').map((f) => f.pts), contains);
  console.log(`bake-map: ${ctx.archways.size} buildings ridden through`);
  // A dry run lists every shopfront; the venues pick theirs, and the real run draws them.
  const dry = new Map<string, MeshBuilder>();
  const dryRun = emitBuildings(prisms, ctx, () => {
    let b = dry.get('dry');
    if (!b) dry.set('dry', (b = new MeshBuilder('dry')));
    return b;
  });
  const pois: ShopPoi[] = [];
  for (const el of elements) {
    if (!el.tags?.shop) continue;
    const at = el.type === 'node' && el.lat !== undefined && el.lon !== undefined ? project({ lat: el.lat, lon: el.lon }) : areasOf(el)[0] ? centroid(areasOf(el)[0]!.outer) : null;
    if (at) pois.push({ at, tags: el.tags });
  }
  const core = insetRect(playable, BAKE.boundsInset + 6);
  const plan = planVenues(dryRun.units, pois, (d) => d[0] > core.minX && d[0] < core.maxX && -d[1] > core.minZ && -d[1] < core.maxZ && !ctx.occupied(d, 0.5));
  ctx.fronts = plan.fronts;
  // Again with the venues in place: a shop over several walls has one name and one awning.
  const listed = emitBuildings(prisms, ctx, () => new MeshBuilder('dry'));
  ctx.boards = new Map(oneShop(listed.shops, GFX.fronts.parade.names).map((o, i) => [listed.units[i]!.key, o]));
  ctx.wrap(listed.shops, [
    ...roads.map((r) => ({ pts: r.pts, halfWidth: r.width / 2, name: '' })),
    ...foot.filter((f) => f.kind === 'pedestrian').map((f) => ({ pts: f.pts, halfWidth: BAKE.pedestrianWidth / 2, name: '' })),
  ]);
  // Step 279: and with those that go on round a corner, where one ends in line with the rest of its shop.
  const all = emitBuildings(prisms, ctx, () => new MeshBuilder('dry'));
  ctx.boards = new Map(oneShop(all.shops, GFX.fronts.parade.names).map((o, i) => [all.units[i]?.key ?? wingKey(all.shops[i]!), o]));
  const detail = emitBuildings(prisms, ctx, (p) => chunk('bld', p));
  console.log(`bake-map: ${plan.venues.length} venues: ${plan.venues.map((v) => v.kind).join(' ')}`);
  console.log(
    `bake-map: ${detail.shopUnits} shop units, ${detail.parapets} parapets, ${detail.sloped} sloped roofs, ${detail.chimneys} chimneys, ${detail.hiddenWalls} hidden party walls, ${detail.plates} street plates`,
  );
  const centrePoint = prisms.find((p) => p.tags.name === LONDON.centrePoint.name);
  if (centrePoint) emitCentrePoint(centrePoint, landmark);
  const far = emitFarBlocks(EXT, (p) => {
    const name = `far_${Math.floor(p[0] / 256) + 20}_${Math.floor(p[1] / 256) + 20}`;
    let b = builders.get(name);
    if (!b) builders.set(name, (b = new MeshBuilder(name)));
    return b;
  });
  console.log(`bake-map: ${far} far blocks`);
  const extentPath = rectPath(EXT.minE, EXT.minN, EXT.maxE, EXT.maxN);

  const byWidth = new Map<number, Pt[][]>();
  for (const r of roads) {
    const w = Math.round(r.width * 2) / 2;
    if (!byWidth.has(w)) byWidth.set(w, []);
    byWidth.get(w)!.push(simplifyLine(r.pts, 0.1));
  }
  let roadRegion: Paths = [];
  for (const w of [...byWidth.keys()].sort((a, b) => a - b)) {
    roadRegion = union(roadRegion, offsetPolylines(byWidth.get(w)!, w / 2, BAKE.arcTolerance));
  }
  // GFX-MAP, step 100: from one width to the next in a slant, not a step. (The widths as they are drawn: to the half metre.)
  const slants = tapers(roads.map((r) => ({ pts: simplifyLine(r.pts, 0.1), width: Math.round(r.width * 2) / 2 })), BAKE.taper, (p) => ctx.occupied(p, BAKE.taper.wall));
  roadRegion = union(roadRegion, unionRings(slants));
  console.log(`bake-map: ${slants.length} pieces of road where a street narrows`);
  const houses = prisms.filter((p) => p.y0 < 2.5).map((p) => p.outer);
  roadRegion = besideWalls(roadRegion, shortOfWalls(roads.map((r) => ({ pts: simplifyLine(r.pts, 0.1), class: r.class })), (p) => ctx.occupied(p, 0) && ![...ctx.archways.values()].some((a) => a.inside(p)), BAKE.footway), houses, BAKE.footway);
  roadRegion = intersect(roadRegion, extentPath);
  const kerb = BAKE.kerbHeight;
  // --- nav ---
  const roadGraph = buildGraph<Road, RoadEdge>(roads, (w, a, b, points) => ({
    a,
    b,
    points,
    name: w.tags.name ?? '',
    class: w.class,
    width: r2(w.width),
    oneway: w.oneway,
    ...(w.class === 'service' ? { alley: true } : {}),
  }));

  // Generated sidewalks for roads that do not have separately mapped footways.
  let nextId = -1;
  const sidewalks: (Way & { kind: PavementKind })[] = [];
  for (const r of roads) {
    if (r.class === 'service' && r.tags.sidewalk === undefined) continue;
    const both = r.tags.sidewalk ?? r.tags['sidewalk:both'];
    if (isNo(both)) continue;
    // In this frame a positive offset is to the left of the way's direction.
    const sides: [number, string | undefined, boolean][] = [
      [1, r.tags['sidewalk:left'], both === undefined || both === 'both' || both === 'yes' || both === 'left'],
      [-1, r.tags['sidewalk:right'], both === undefined || both === 'both' || both === 'yes' || both === 'right'],
    ];
    for (const [sign, sideTag, byDefault] of sides) {
      if (isNo(sideTag) || !(byDefault || sideTag === 'yes')) continue;
      const pts = offsetLine(simplifyLine(r.pts, 0.3), sign * (r.width / 2 + BAKE.sidewalkGap));
      sidewalks.push({ id: nextId, tags: {}, nodes: pts.map(() => nextId--), pts, kind: 'sidewalk' });
    }
  }
  const pavementGraph = buildGraph<Way & { kind: PavementKind }, PavementEdge>([...foot, ...sidewalks], (w, a, b, points) => ({ a, b, points, kind: w.kind }));

  const bounds = insetRect(playable, BAKE.boundsInset);
  const extent = { minX: EXT.minE, maxX: EXT.maxE, minZ: -EXT.maxN, maxZ: -EXT.minN };
  const roundRect = (r: typeof bounds): typeof bounds => ({ minX: r2(r.minX), maxX: r2(r.maxX), minZ: r2(r.minZ), maxZ: r2(r.maxZ) });

  const places = PLACES.map((p) => {
    const l = lonLatToLocal(p.lon, p.lat);
    return { name: p.name, kind: p.kind, x: r2(l.x), z: r2(l.z) };
  });
  const seenParks = new Set<string>();
  for (const el of elements) {
    const t = el.tags ?? {};
    if (!t.name || !t.leisure || !GREEN_LEISURE.has(t.leisure) || seenParks.has(t.name) || places.some((p) => p.name === t.name)) continue;
    const a = areasOf(el)[0];
    if (!a || !inExtent(centroid(a.outer))) continue;
    seenParks.add(t.name);
    places.push({ name: t.name, kind: t.leisure, x: xz(centroid(a.outer))[0], z: xz(centroid(a.outer))[1] });
  }

  const spawns: NavData['spawns'] = [];
  for (const p of PLACES) {
    if (!p.spawn) continue;
    const l = lonLatToLocal(p.lon, p.lat);
    const hit = nearestOnRoads(roadGraph, [l.x, l.z]);
    if (hit) spawns.push({ name: p.name, ...hit });
  }

  const props: NavProp[] = [];
  for (const el of elements) {
    if (el.type !== 'node' || el.lat === undefined || el.lon === undefined || !el.tags) continue;
    const type = PROP_TYPES[`highway=${el.tags.highway}`] ?? PROP_TYPES[`amenity=${el.tags.amenity}`] ?? PROP_TYPES[`natural=${el.tags.natural}`];
    const p = project({ lat: el.lat, lon: el.lon });
    if (!type || !inExtent(p)) continue;
    props.push({ type, x: xz(p)[0], z: xz(p)[1] });
  }

  // --- London layer: furniture, crossings, kerb markings ---
  const londonRoads: LondonRoad[] = roads.map((r) => ({ pts: simplifyLine(r.pts, 0.1), width: r.width, cls: r.class, name: r.tags.name ?? '', tags: r.tags }));
  const roadIndex = new RoadIndex(londonRoads);
  const inPlay = (p: Pt): boolean => inExtent(p);
  const plazaLines = foot.filter((f) => f.kind === 'pedestrian').map((f) => simplifyLine(f.pts, 0.2));
  const of = (type: string): Pt[] => props.filter((p) => p.type === type).map((p): Pt => [p.x, -p.z]);
  const pushProp = (type: string, p: Pt): void => void props.push({ type, x: xz(p)[0], z: xz(p)[1] });
  for (const l of placeLamps(roadIndex, plazaLines, ctx, of('lamp'), inPlay)) pushProp(l.type, l.p);
  for (const l of placeBollards(roadIndex, plazaLines, ctx, inPlay)) pushProp(l.type, l.p);
  const isZebra = (t: Tags): boolean => t.crossing === 'zebra' || t.crossing_ref === 'zebra' || /zebra/.test(t['crossing:markings'] ?? '');
  const zebraPoints: Pt[] = [];
  for (const el of elements) {
    if (!el.tags || !isZebra(el.tags)) continue;
    if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) zebraPoints.push(project({ lat: el.lat, lon: el.lon }));
    else if (el.type === 'way') zebraPoints.push(centroid(wayPoints(el)));
  }
  const crossingMids = foot.filter((f) => f.kind === 'crossing' && !isZebra(f.tags) && f.tags.crossing !== 'traffic_signals').map((f) => f.pts[f.pts.length >> 1]!);
  const zebras = findZebras(roadIndex, zebraPoints, crossingMids, of('signal'), inPlay);
  for (const z of zebras) {
    for (const s of [1, -1]) {
      const off = s * (z.width / 2 + 0.5);
      pushProp('belisha', [z.at[0] - z.t[1] * off + z.t[0] * s * 1.9, z.at[1] + z.t[0] * off + z.t[1] * s * 1.9]);
    }
  }
  for (const el of elements) {
    if (el.type !== 'node' || el.tags?.railway !== 'subway_entrance' || el.lat === undefined || el.lon === undefined) continue;
    const p = project({ lat: el.lat, lon: el.lon });
    if (!inExtent(p) || !places.some((q) => LONDON.stationPlaces.includes(q.name) && Math.hypot(q.x - p[0], -q.z - p[1]) < LONDON.stationReach)) continue;
    // Entrances can sit inside a building or on the kerb line: step to the nearest clear pavement.
    const spot = [0, 1.5, 3, 4.5, 6, 8, 10].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((k): Pt => [p[0] + r * Math.cos((k * Math.PI) / 4), p[1] + r * Math.sin((k * Math.PI) / 4)])).find((q) => !ctx.occupied(q, 2) && !roadIndex.onOther(q, -1, 0.5));
    if (spot) pushProp('station', spot);
  }
  for (const b of placeABoards(roadIndex, CITY_DETAIL.shoppingStreets, ctx, inPlay)) pushProp(b.type, b.p);
  // Signals step off the road; everything else on props keeps its mapped spot.
  const stops: NonNullable<ReturnType<typeof placeSignal>['stop']>[] = [];
  const signalFacing = new Map<NavProp, number>();
  for (const p of props) {
    if (p.type !== 'signal') continue;
    const spot = placeSignal(roadIndex, [p.x, -p.z]);
    [p.x, p.z] = xz(spot.p);
    signalFacing.set(p, r2(Math.atan2(spot.facing[0], spot.facing[1])));
    if (spot.stop) stops.push(spot.stop);
  }
  const islands = placeIslands(roadIndex, stops, ctx, inPlay);
  const islandFacing = new Map<NavProp, number>();
  for (const is of islands)
    for (const e of [-1, 1]) {
      const at: Pt = [is.at[0] + is.t[0] * e * (LONDON.island.length / 2 - 0.5), is.at[1] + is.t[1] * e * (LONDON.island.length / 2 - 0.5)];
      pushProp('keepleft', at);
      islandFacing.set(props[props.length - 1]!, r2(Math.atan2(is.t[0] * e, is.t[1] * e)));
    }
  for (const name of LONDON.fingerPosts) {
    const pl = places.find((q) => q.name === name);
    if (!pl) continue;
    const spot = [4, 7, 10, 14, 18].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((k): Pt => [pl.x + r * Math.cos((k * Math.PI) / 4), -pl.z + r * Math.sin((k * Math.PI) / 4)])).find((q) => !ctx.occupied(q, 1.2) && !roadIndex.onOther(q, -1, 0.8));
    if (spot) pushProp('fingerpost', spot);
  }
  // A news-stand every so often along the shopping streets.
  for (const b of placeABoards(roadIndex, ['Oxford Street', 'Regent Street', 'Charing Cross Road', 'Shaftesbury Avenue'], ctx, inPlay)) {
    if (props.some((q) => (q.type === 'newsstand' && Math.hypot(q.x - b.p[0], q.z + b.p[1]) < LONDON.newsstandSpacing) || (q.type !== 'tree' && Math.hypot(q.x - b.p[0], q.z + b.p[1]) < 3))) continue;
    pushProp('newsstand', b.p);
  }
  // GFX-MAP, step 97: the rest too, where its mapped spot is in the road as we draw it.
  const drawn: KerbEdge[] = toExPolygons(roadRegion).flatMap((poly) => [poly.outer, ...poly.holes].flatMap((ring) => ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length]! }))));
  const cleared = offRoad(props, drawn, (p, body) => !inPlay(p) || ctx.occupied(p, body), (p) => ctx.occupied(p, 0));
  props.splice(0, props.length, ...cleared.kept);
  console.log(`bake-map: ${cleared.moved} things moved out of the road and the houses, ${cleared.gone.length} left out: ${cleared.gone.map((p) => p.type).join(' ')}`);
  // GFX-MAP, step 84: the ground comes after everything that stands on it, so that a corner is only rounded where it is free.
  const walks = [...foot.filter((f) => f.kind === 'footway'), ...sidewalks].map((f) => f.pts);
  const freeCorner = (piece: ExPolygon, radius: number): boolean => {
    const c = centroid(piece.outer);
    const room = cornerRoom(radius);
    if (piece.outer.some((q) => ctx.occupied(q, room.wall))) return false;
    if (props.some((p) => Math.hypot(p.x - c[0], -p.z - c[1]) < 9 && nearPiece([p.x, -p.z], piece.outer, BAKE.corner.post))) return false;
    return !walks.some((pts) => pts.some((a, i) => {
      const b = pts[i + 1];
      if (!b) return false;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
      if (Math.min(a[0], b[0]) > c[0] + 8 || Math.max(a[0], b[0]) < c[0] - 8 || Math.min(a[1], b[1]) > c[1] + 8 || Math.max(a[1], b[1]) < c[1] - 8) return false;
      for (let k = 0; k <= n; k++) {
        const q: Pt = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (room.walk ? nearPiece(q, piece.outer, room.walk) : inRing(q, piece.outer)) return true;
      }
      return false;
    }));
  };
  const rounded = roundAll(roadRegion, BAKE.corner, freeCorner);
  const small = BAKE.corner.smaller[BAKE.corner.smaller.length - 1]!;
  const sharp = roundCorners(union(roadRegion, rounded), { ...BAKE.corner, radius: small, least: BAKE.corner.least * (small / BAKE.corner.radius) ** 2 }, () => true);
  console.log(`bake-map: ${toExPolygons(rounded).length} corners rounded, ${sharp.length} left sharp`);
  // What the rounding leaves over in the middle of the road (twenty pinholes, each a stub of kerb) is road too.
  roadRegion = withoutScraps(intersect(softKerb(smoothKerb(union(roadRegion, rounded), BAKE.smooth), BAKE.soft), extentPath), 1);
  // GFX-MAP, step 82: the kerbstones' tops, a strip along the edge of every road, cut out of whatever lies there.
  const rideable = insetRect(playable, BAKE.boundsInset - BAKE.kerbReach);
  const stonePath = rectPath(rideable.minX, -rideable.maxZ, rideable.maxX, -rideable.minZ);
  let stoneRegion = offsetRegion(roadRegion, BAKE.kerbStone, BAKE.corner.arc);
  // Its outer line may stray by a few centimetres: all that lies beyond is cut by the same one, and it saves triangles.
  stoneRegion = difference(intersect(cleaned(stoneRegion, BAKE.kerbStray), stonePath), roadRegion);

  // --- other ground layers; each is cut by the ones above it so nothing overlaps ---
  const waterRings: Pt[][] = [];
  const greenRings: Pt[][] = [];
  for (const el of elements) {
    const t = el.tags ?? {};
    const green = (t.leisure && GREEN_LEISURE.has(t.leisure)) || (t.landuse && GREEN_LANDUSE.has(t.landuse)) || t.natural === 'wood' || t.natural === 'grassland';
    const water = t.natural === 'water';
    if (!green && !water) continue;
    if (layerOf(t) < 0 || t.indoor === 'yes' || t.level !== undefined) continue;
    for (const a of areasOf(el)) (water ? waterRings : greenRings).push(a.outer);
  }
  const waterRegion = difference(intersect(unionRings(waterRings), extentPath), roadRegion);
  stoneRegion = difference(stoneRegion, waterRegion);
  const gardens = difference(difference(difference(intersect(unionRings(greenRings), extentPath), roadRegion), waterRegion), stoneRegion);
  // GFX-MAP, step 161: with their paths left out, slabs lie there as on any pavement.
  const greenRegion = offWalls(difference(gardens, gardenPaths(gardens, [...foot, ...stepsIn(elements)], props.filter((p) => p.type === 'tree').map((p): Pt => [p.x, -p.z]))), unionRings(prisms.filter((p) => p.y0 < 1).map((p) => p.outer)));

  const pedLines = foot.filter((f) => f.kind === 'pedestrian').map((f) => simplifyLine(f.pts, 0.1));
  let plazaRegion = union(offsetPolylines(pedLines, BAKE.pedestrianWidth / 2, BAKE.arcTolerance), unionRings(plazaAreas.map((a) => a.outer)));
  plazaRegion = difference(difference(difference(difference(intersect(plazaRegion, extentPath), roadRegion), waterRegion), gardens), stoneRegion);

  const nonPavement = union(union(union(roadRegion, stoneRegion), waterRegion), union(greenRegion, plazaRegion));

  // Sett-paved lanes are part of the road surface: same shape and height, different tile.
  const isSett = (t: Tags): boolean => CITY_DETAIL.settSurfaces.includes(t.surface ?? '') || CITY_DETAIL.settStreets.includes(t.name ?? '');
  const lines = (of: Road[]): { pts: Pt[]; w: number }[] => of.map((r) => ({ pts: r.pts, w: Math.round(r.width * 2) / 2 }));
  const settRegion = settsOf(lines(roads.filter((r) => isSett(r.tags))), lines(roads.filter((r) => !isSett(r.tags))), roadRegion, BAKE.setts);
  const asphaltRegion = difference(roadRegion, settRegion);

  const kerbLow: V3 = [0.6, 0.6, 0.6];
  const kerbEdges: KerbEdge[] = toExPolygons(roadRegion).flatMap((poly) => [poly.outer, ...poly.holes].flatMap((ring) => ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length]! }))));
  // GFX-MAP, step 83: blister paving where people step off the kerb.
  const soft: KerbEdge[] = toExPolygons(union(gardens, waterRegion)).flatMap((poly) => [poly.outer, ...poly.holes].flatMap((ring) => ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length]! }))));
  const across = [
    ...foot.filter((f) => f.kind === 'crossing').map((f) => ({ pts: f.pts, red: isZebra(f.tags) || f.tags.crossing === 'traffic_signals' })),
    ...zebras.map((z) => ({ pts: [side(z.at, z.t, z.width / 2 + 0.3), side(z.at, z.t, -z.width / 2 - 0.3)], red: true })),
  ];
  const paved = (p: Pt): boolean => inPlay(p) && !ctx.occupied(p, 0.02) && !insideEdges(kerbEdges, p) && !insideEdges(soft, p);
  const laid = planTactile(across, kerbEdges, paved, TACTILE, BAKE.kerbStone)
    .map((s) => ({ x: r2(s.at[0]), z: r2(-s.at[1]), h: Math.round(Math.atan2(s.t[0], s.t[1]) * 1000) / 1000, w: s.w, red: s.red }));
  // GFX-MAP, step 94: and the kerb comes down to the road there; what stands on the slope goes down with it.
  const tactile = planDrops(laid, kerbEdges, props, paved);
  const drops = tactile.filter((t) => t.drop).map((t) => {
    const pieces = dropPieces(t).map((ring): Pt[] => ring.map(([x, z]) => [x, -z] as const));
    return { t, pieces, high: (p: Pt): number => heightOn(t, p[0], -p[1], kerb) };
  });
  for (const p of props)
    for (const d of drops) {
      if (Math.abs(p.x - d.t.x) + Math.abs(p.z - d.t.z) > 6 || (p.y ?? kerb) !== kerb) continue;
      const y = d.high([p.x, -p.z]);
      if (y < kerb - 0.004) p.y = Math.round(y * 1000) / 1000;
    }
  // GFX-MAP, step 98: manholes, gullies and covers; the hand-built street has its own.
  const inStretch = (p: Pt): boolean => {
    const [dx, dn] = [ALONG[0] - O[0], O[1] - ALONG[1]];
    const l = Math.hypot(dx, dn);
    const s = ((p[0] - O[0]) * dx + (p[1] + O[1]) * dn) / l;
    return s > 0 && s < l && Math.abs((p[0] - O[0]) * dn - (p[1] + O[1]) * dx) / l < 12;
  };
  const iron = planIron({
    rings: toExPolygons(roadRegion).flatMap((poly) => [poly.outer, ...poly.holes]),
    edges: kerbEdges,
    roads: londonRoads,
    clear: (p, half) => !ctx.occupied(p, half + 0.25) && !insideEdges(soft, p),
    skip: (p) => !inPlay(p) || inStretch(p),
    props,
    tactile,
  });
  console.log(`bake-map: ironwork: ${IRON.kinds.map((_, k) => iron.filter((i) => i[3] === k).length).join(' ')}`);
  const dropArea = unionRings(drops.flatMap((d) => d.pieces));
  console.log(`bake-map: ${tactile.length} sheets of blister paving, ${tactile.filter((s) => s.red).length} of them red, ${drops.length} with a dropped kerb`);
  let groundTris = 0;
  for (let e = EXT.minE; e < EXT.maxE; e += BAKE.chunkSize) {
    for (let n = EXT.minN; n < EXT.maxN; n += BAKE.chunkSize) {
      const e1 = Math.min(e + BAKE.chunkSize, EXT.maxE);
      const n1 = Math.min(n + BAKE.chunkSize, EXT.maxN);
      const cell = rectPath(e, n, e1, n1);
      const at: Pt = [(e + e1) / 2, (n + n1) / 2];
      groundTris += emitFlat('gnd', asphaltRegion, 0, 'gnd_asphalt', cell, at);
      groundTris += emitFlat('gnd', settRegion, 0, 'gnd_setts', cell, at);
      // The dropped kerbs are left out here and laid on their slopes below.
      const level = difference(cell, dropArea);
      groundTris += emitFlat('gnd', waterRegion, kerb, 'gnd_water', level, at);
      groundTris += emitFlat('gnd', greenRegion, kerb, 'gnd_grass', level, at);
      groundTris += emitFlat('gnd', plazaRegion, kerb, 'gnd_plaza', level, at);
      groundTris += emitFlat('gnd', difference(level, nonPavement), kerb, 'gnd_paving', [...level], at);
      groundTris += emitKerb(stoneRegion, kerbEdges, kerb, level, at);
    }
  }

  // The dropped kerbs: each piece a plane, in whatever lies there.
  const within = (region: Paths): Paths => intersect(region, dropArea);
  const [wet, lawn, square, stones, slabs] = [within(waterRegion), within(greenRegion), within(plazaRegion), within(stoneRegion), difference(dropArea, nonPavement)];
  for (const d of drops)
    for (const ring of d.pieces) {
      const piece = unionRings([ring]);
      const at: Pt = [d.t.x, -d.t.z];
      for (const [region, tile] of [[wet, 'gnd_water'], [lawn, 'gnd_grass'], [square, 'gnd_plaza'], [slabs, 'gnd_paving']] as const) groundTris += emitFlat('gnd', region, d.high, tile, piece, at);
      groundTris += emitKerb(stones, kerbEdges, d.high, piece, at);
    }

  // Kerb faces: along every road boundary, facing into the carriageway.
  let kerbQuads = 0;
  for (const poly of toExPolygons(roadRegion)) {
    for (const ring of [poly.outer, ...poly.holes]) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i]!;
        const b = ring[(i + 1) % ring.length]!;
        if (onExtentEdge(a) && onExtentEdge(b)) continue;
        // Road interior is on the left of a->b, so walk the edge backwards to face it.
        const into = chunk('gnd', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
        const [lx, ln] = [a[0] - b[0], a[1] - b[1]];
        const len = Math.hypot(lx, ln);
        // Where a dropped kerb begins and ends along it, and where its slopes meet its low part.
        const here = drops.filter((d) => {
          const k = Math.max(0, Math.min(1, ((d.t.x - b[0]) * lx + (-d.t.z - b[1]) * ln) / (len * len || 1)));
          return Math.hypot(b[0] + lx * k - d.t.x, b[1] + ln * k + d.t.z) < 3;
        });
        const cuts = [0, 1];
        for (const d of here)
          for (const s of [-1, 1])
            for (const w of [d.t.w / 2, d.t.w / 2 + TACTILE.drop.flare]) {
              const q: Pt = [d.t.x + Math.sin(d.t.h) * w * s, -d.t.z + Math.cos(d.t.h) * w * s];
              const k = ((q[0] - b[0]) * lx + (q[1] - b[1]) * ln) / (len * len || 1);
              if (k > 0.001 && k < 0.999) cuts.push(k);
            }
        cuts.sort((p, q) => p - q);
        const high = (p: Pt): number => here.reduce<number>((y, d) => Math.min(y, d.high(p)), kerb);
        const size = CITY_DETAIL.groundTile.gnd_kerb!;
        for (let c = 0; c + 1 < cuts.length; c++) {
          const [p, q] = [cuts[c]!, cuts[c + 1]!].map((k): Pt => [b[0] + lx * k, b[1] + ln * k]) as [Pt, Pt];
          const [u, v] = [(cuts[c]! * len) / size, (cuts[c + 1]! * len) / size];
          const [yp, yq] = [high(p), high(q)];
          into.addQuad(world(p, 0), world(q, 0), world(q, yq), world(p, yp), kerbLow, kerbLow, WHITE, WHITE, { layer: tileLayer('gnd_kerb'), uv: [[u, 0], [v, 0], [v, (0.2 * yq) / kerb], [u, (0.2 * yp) / kerb]] });
          kerbQuads++;
        }
      }
    }
  }
  console.log(`bake-map: ${roads.length} road ways, ${foot.length} foot ways, ${groundTris} ground triangles, ${kerbQuads} kerb faces`);

  // Railings round the garden squares, with gates where a path crosses.
  const railed = emitRailings(elements);
  const marks = emitMarkings(roadIndex, islands, stops, zebras, toExPolygons(offsetRegion(roadRegion, -LONDON.yellow.inset, BAKE.corner.arc)).flatMap((q) => [q.outer, ...q.holes]).map((ring) => simplifyRing(ring, LONDON.kerbLine.stray)), (p) => chunk('mrk', p), inPlay);
  console.log(`bake-map: ${marks.zebras} zebra crossings, ${marks.yellow.toFixed(0)} m of double yellows, ${marks.cycle.toFixed(0)} m of cycle lane`);
  console.log(`bake-map: ${stops.length} stop lines, ${islands.length} islands, ${railed} railing panels`);
  // Everything faces its nearest road. Lamps on the big roads are the tall white kind.
  for (const p of props) {
    if (p.type !== 'lamp') continue;
    const near = roadIndex.nearest([p.x, -p.z]);
    if (near && ['primary', 'secondary', 'tertiary'].includes(londonRoads[near.road]!.cls)) p.s = 1;
  }
  for (const p of props) {
    const near = roadIndex.nearest([p.x, -p.z]);
    const facing = signalFacing.get(p) ?? islandFacing.get(p);
    if (facing !== undefined) p.h = facing;
    else if (near && near.d > 0.05) p.h = r2(Math.atan2(near.q[0] - p.x, near.q[1] + p.z));
  }
  props.sort((a, b) => a.type.localeCompare(b.type) || a.x - b.x || a.z - b.z);

  const nav: NavData = {
    version: 1,
    attribution: ATTRIBUTION,
    licence: LICENCE,
    axis: '+X east, +Y up, -Z north; metres; origin at bbox centre',
    bbox: { ...MAP.bbox },
    origin: { ...MAP.origin },
    bounds: roundRect(bounds),
    extent: roundRect(extent),
    kerbHeight: kerb,
    roads: roadGraph,
    pavements: pavementGraph,
    places,
    spawns,
    props,
    venues: plan.venues,
    tactile,
    iron,
    // GFX-MAP, step 162.
    beds: elements.filter((el) => el.tags?.landuse === 'flowerbed').flatMap((el) => areasOf(el)).filter((a) => inPlay(centroid(a.outer)))
      .map((a) => simplifyRing(a.outer, 0.12).map(([e, n]): [number, number] => [r2(e), r2(-n)])),
    shops: detail.shops,
    flags: detail.flags,
    landmarks: hand.map((h) => h.nav),
  };

  // --- collision ---
  const walls: CollisionWall[] = [];
  for (const p of prisms) {
    if (p.y0 > 2.5) continue; // raised parts do not block a bike
    const loop = (ring: readonly Pt[], y0: number, y1: number): void => {
      const s = simplifyRing(ring, BAKE.collisionTolerance);
      if (s.length >= 3) walls.push({ y0: r2(y0), y1: r2(y1), ring: s.flatMap((q) => xz(q)) });
    };
    const arch = ctx.archways.get(p.id);
    // A building with an archway stands on what is left of its footprint, and is whole again above head height.
    const clear = arch ? Math.min(p.y1, p.y0 + BAKE.arch.clear) : p.y0;
    if (arch) for (const poly of arch.standing) for (const ring of [poly.outer, ...poly.holes]) loop(ring, p.y0, clear);
    if (clear < p.y1) for (const ring of [p.outer, ...p.holes]) loop(ring, clear, p.y1);
  }
  const thick = (l: readonly Pt[]): number => {
    let [area, round] = [0, 0];
    l.forEach((p, i) => {
      const q = l[(i + 1) % l.length]!;
      area += p[0] * q[1] - q[0] * p[1];
      round += Math.hypot(q[0] - p[0], q[1] - p[1]);
    });
    return Math.abs(area) / round;
  };
  nav.raised = prisms.filter((p) => p.y0 > 2.5 && thick(p.outer) >= BAKE.support.thick).map((p) => ({ y0: r2(p.y0), y1: r2(p.y1), ring: simplifyRing(p.outer, BAKE.collisionTolerance).flatMap((q) => xz(q)) })).filter((w) => w.ring.length >= 6);
  // The hand-built landmarks: one plain wall each, which the town builds no fronts on.
  for (const h of hand) walls.push(h.wall);
  nav.sites = buildingSites(elements, nav, walls, inPlay);
  for (const s of nav.sites) {
    const corner = (a: number, b: number): [number, number] => [r2(s.x + s.u[0] * a - s.u[1] * b), r2(s.z + s.u[1] * a + s.u[0] * b)];
    walls.push({ y0: 0, y1: BAKE.sites.hoarding + kerb, hand: 'site', ring: [corner(-s.w / 2, -s.d / 2), corner(s.w / 2, -s.d / 2), corner(s.w / 2, s.d / 2), corner(-s.w / 2, s.d / 2)].flat() });
    console.log(`bake-map: building site ${s.w} by ${s.d} m at ${s.x}, ${s.z}`);
  }
  // GFX-MAP, step 170: what there is to play on in the gardens.
  nav.play = elements.flatMap((el): NavPlay[] => {
    const t = el.tags ?? {};
    const kind = t.leisure === 'playground' ? 'playground' : t.leisure !== 'pitch' ? null : t.sport === 'basketball' ? 'court' : t.sport === 'table_tennis' ? 'table' : null;
    if (!kind) return [];
    return areasOf(el).filter((a) => inPlay(centroid(a.outer))).map((a) => ({ kind, ring: simplifyRing(a.outer, 0.05).map(([e, n]): [number, number] => [r2(e), r2(-n)]) }));
  });
  for (const a of nav.play) for (const t of layPlay(a, nav)) for (const ring of playWalls(t)) walls.push({ y0: 0, y1: PLAY.things[t.what].high + kerb, hand: 'play', ring });
  // GFX-MAP, step 171.
  const [sx, sz] = STATUE.at;
  if (inPlay([sx, -sz])) {
    const [c, s] = [Math.cos(STATUE.h), Math.sin(STATUE.h)];
    walls.push({ y0: 0, y1: 4 + kerb, hand: 'statue', ring: [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [r2(sx + ((a! * c - b! * s) * STATUE.solid) / 2), r2(sz + ((a! * s + b! * c) * STATUE.solid) / 2)]) });
  }
  const collision: CollisionData = {
    version: 1,
    attribution: ATTRIBUTION,
    licence: LICENCE,
    bounds: roundRect(bounds),
    boundsWallHeight: BAKE.boundsWallHeight,
    kerbHeight: kerb,
    walls,
  };

  // --- write ---
  const meshes: GlbMesh[] = [landmark.build(), ...[...builders.keys()].sort().map((k) => builders.get(k)!.build())];
  const moved = separate(meshes.filter((m) => m.name.startsWith('bld_')), 0.02, 0.15, 0.045);
  console.log(`bake-map: ${moved} faces set apart`);
  const glb = writeGlb(meshes, { attribution: ATTRIBUTION, licence: LICENCE });
  mkdirSync(MAP_OUT_DIR, { recursive: true });
  writeFileSync(CITY_GLB_PATH, glb);
  const atlas = bakeAtlas();
  mkdirSync(TEX_OUT_DIR, { recursive: true });
  writeFileSync(ATLAS_ALBEDO_PATH, atlas.albedo);
  writeFileSync(ATLAS_GLOW_PATH, atlas.glow);
  writeFileSync(COLLISION_PATH, JSON.stringify(collision));
  writeFileSync(NAV_PATH, JSON.stringify(nav));

  const tris = meshes.reduce((s, m) => s + m.indices.length / 3, 0);
  const kb = (n: number): string => `${(n / 1024).toFixed(0)} kB`;
  console.log(`bake-map: ${CITY_GLB_PATH} — ${meshes.length} meshes, ${tris} triangles, ${kb(glb.byteLength)}`);
  console.log(`bake-map: ${ATLAS_ALBEDO_PATH} — ${atlas.width}x${atlas.height}, ${kb(atlas.albedo.byteLength)} + glow ${kb(atlas.glow.byteLength)}`);
  console.log(`bake-map: ${COLLISION_PATH} — ${walls.length} wall loops, ${kb(JSON.stringify(collision).length)}`);
  console.log(
    `bake-map: ${NAV_PATH} — ${roadGraph.edges.length} road edges, ${pavementGraph.edges.length} pavement edges (${sidewalks.length} generated sidewalk lines), ` +
      `${spawns.length} spawns, ${props.length} props, ${kb(JSON.stringify(nav).length)}`,
  );
  for (const s of spawns) console.log(`bake-map:   spawn "${s.name}" on "${s.road}" at (${s.x}, ${s.z})`);
  console.log(`bake-map: done in ${((performance.now() - t0) / 1000).toFixed(1)} s. ${ATTRIBUTION}`);
}

main();

/**
 * Turns building volumes into textured, ledged, lightly shaded geometry.
 * Works in map coords [e, n]; rings are counter-clockwise (holes clockwise), so a wall's outside is always on
 * the right of its direction of travel. Collision does not use any of this: it is built from the plain volumes.
 */
import { GROUND, KERB, NAME, paintedBays, storeysOver } from '../../src/map/frontGrid';
import { BAKE, CITY_DETAIL as D, LONDON } from '../../src/config';
import { type Pt, centroid, hash01, signedArea, simplifyRing } from '../../src/map/geom2d';
import type { Tags } from '../../src/map/heights';
import { CANVASES, STRIPED, canvasOf, dyed } from '../../src/map/canvases';
import { GRAND_FASCIAS, FASCIAS_PER_TILE, type Family, PLATES_PER_TILE, POSTER_VARIANTS, PLATE_STREETS, tileLayer } from '../../src/map/tiles';
import { PLAIN_U, type ShopTypeId, boardOf, shopName, shopType, streetType, taggedType } from '../../src/map/shops';
import { ShopUnits, nameOn, tileOf } from '../../src/map/shopUnits';
import { signOf } from '../../src/map/signs';
import type { NavFlag, NavShop } from '../../src/map/types';
import type { VenueFront } from '../../src/map/venues';
import { PALETTE } from '../../src/palette';
import type { Archway } from './passages';
import { sharedArea, triangulate } from './clip';
import { attics, turret } from './attics';
import { roofOf, roofThings } from './roofs';
import { type MeshBuilder, type V2, type V3, srgbHex } from './glb';

export interface Prism {
  id: number;
  outer: Pt[];
  holes: Pt[][];
  y0: number;
  y1: number;
  tags: Tags;
}

/** A street a wall can face. */
export interface Street {
  pts: readonly Pt[];
  halfWidth: number;
  name: string;
}

const world = (p: Pt, y: number): V3 => [p[0], y, -p[1]];
const add = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k];
const lerp = (a: Pt, c: Pt, t: number): Pt => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
const dist = (a: Pt, c: Pt): number => Math.hypot(c[0] - a[0], c[1] - a[1]);
const nearest = (a: Pt, c: Pt, q: Pt): Pt => {
  const [dx, dy] = [c[0] - a[0], c[1] - a[1]];
  return lerp(a, c, Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))));
};
const scale = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
/** Outward (right-hand) unit normal of a->c. */
function outward(a: Pt, c: Pt): Pt {
  const len = dist(a, c) || 1;
  return [(c[1] - a[1]) / len, -(c[0] - a[0]) / len];
}
const pick = <T>(list: readonly T[], h: number): T => list[Math.min(list.length - 1, Math.floor(h * list.length))]!;

// ---------------------------------------------------------------------------
// Spatial lookups
// ---------------------------------------------------------------------------

const CELL = 24;
class Grid<T> {
  private readonly cells = new Map<string, T[]>();
  insert(item: T, minA: number, minB: number, maxA: number, maxB: number): void {
    for (let i = Math.floor(minA / CELL); i <= Math.floor(maxA / CELL); i++)
      for (let j = Math.floor(minB / CELL); j <= Math.floor(maxB / CELL); j++) {
        const key = `${i},${j}`;
        const list = this.cells.get(key);
        if (list) list.push(item);
        else this.cells.set(key, [item]);
      }
  }
  at(p: Pt): readonly T[] {
    return this.cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? [];
  }
}

export function inRing(p: Pt, ring: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
export const contains = (p: Prism, q: Pt): boolean => inRing(q, p.outer) && !p.holes.some((h) => inRing(q, h));

/** What a shopfront round a corner goes by in `boards`. */
export const wingKey = (s: NavShop): string => `wing ${s.slice(0, 4).join()}`;

export class CityContext {
  /** Shopfronts claimed by venues: tiles to use instead, by unit key. */
  fronts: ReadonlyMap<string, VenueFront> = new Map();

  /** Step 264: which shopfronts say their shop's name, and the awning it has, by unit key (`oneShop`). */
  boards: ReadonlyMap<string, { named: boolean; canvas: NavShop[6] }> = new Map();

  /** Step 274: the shops there are, and everything that is ridden on, for those that go on round a corner. */
  private round: { shops: ShopUnits; roads: Grid<{ a: Pt; c: Pt; r: number }> } | null = null;
  wrap(shops: readonly NavShop[], roads: readonly Street[]): void {
    const g = new Grid<{ a: Pt; c: Pt; r: number }>();
    for (const s of roads)
      for (let i = 0; i + 1 < s.pts.length; i++) {
        const [a, c, r] = [s.pts[i]!, s.pts[i + 1]!, s.halfWidth];
        g.insert({ a, c, r }, Math.min(a[0], c[0]) - r, Math.min(a[1], c[1]) - r, Math.max(a[0], c[0]) + r, Math.max(a[1], c[1]) + r);
      }
    this.round = { shops: new ShopUnits(shops), roads: g };
  }

  /** The shop from round the corner that a wall a -> c without one shows, found as the town finds it (`Town.read`). */
  wing(a: Pt, c: Pt, n: Pt): { type: ShopTypeId; name: string } | null {
    if (!this.round) return null;
    const mid = lerp(a, c, 0.5);
    let road = Array.from({ length: D.wrap.open * 2 }, (_, k) => (k + 1) / 2).every((d) => !this.occupied(add(mid, n, d), 0));
    for (let d = D.wrap.from; d <= D.wrap.to && !road; d += D.wrap.step) {
      const q = add(mid, n, d);
      road = this.round.roads.at(q).some((s) => dist(q, nearest(s.a, s.c, q)) < s.r);
    }
    if (!road) return null;
    const [p, q] = [[a[0], -a[1]], [c[0], -c[1]]] as const;
    if (this.round.shops.along(p, q).length) return null;
    const { glass, boards } = this.round.shops.on(p, q, true);
    const [type] = glass.keys();
    const [name] = boards.keys();
    return type && name && type !== 'theatre' ? { type, name } : null;
  }

  /** Buildings that are ridden through, by id. */
  archways: ReadonlyMap<number, Archway> = new Map();

  private readonly prisms = new Grid<Prism>();
  private readonly segs = new Grid<{ a: Pt; c: Pt; s: Street }>();

  constructor(prisms: readonly Prism[], streets: readonly Street[]) {
    for (const p of prisms) {
      this.byId.set(p.id, p);
      const es = p.outer.map((q) => q[0]);
      const ns = p.outer.map((q) => q[1]);
      this.prisms.insert(p, Math.min(...es), Math.min(...ns), Math.max(...es), Math.max(...ns));
    }
    for (const s of streets)
      for (let i = 0; i + 1 < s.pts.length; i++) {
        const a = s.pts[i]!;
        const c = s.pts[i + 1]!;
        const r = s.halfWidth + D.streetReach;
        this.segs.insert({ a, c, s }, Math.min(a[0], c[0]) - r, Math.min(a[1], c[1]) - r, Math.max(a[0], c[0]) + r, Math.max(a[1], c[1]) + r);
      }
  }


  /** Height up to which other buildings cover the point. */
  cover(q: Pt, self: Prism): number {
    let top = 0;
    for (const p of this.prisms.at(q)) if (p.id !== self.id && p.y0 < 1.5 && p.y1 > top && contains(p, q)) top = p.y1;
    return top;
  }

  /** Is the point inside another building at least `y1` high, and not in a way through it? */
  solid(q: Pt, self: Prism, y1: number): boolean {
    return this.prisms.at(q).some((p) => p.id !== self.id && p.y0 < 0.5 && p.y1 >= y1 && contains(p, q) && !this.archways.get(p.id)?.inside(q));
  }

  /**
   * Step for a horizontal face (roof or underside): the first one no overlapping senior building uses at about the same
   * level, so two faces never share a plane.
   */
  rank(id: number, level: 'y0' | 'y1'): number {
    const memo = this.ranks[level];
    const known = memo.get(id);
    if (known !== undefined) return known;
    const self = this.byId.get(id);
    if (!self) return 0;
    const area = Math.abs(signedArea(self.outer));
    const near = new Set<Prism>();
    const es = self.outer.map((q) => q[0]);
    const ns = self.outer.map((q) => q[1]);
    for (let e = Math.min(...es); e <= Math.max(...es) + CELL; e += CELL) for (let n = Math.min(...ns); n <= Math.max(...ns) + CELL; n += CELL) for (const p of this.prisms.at([Math.min(e, Math.max(...es)), Math.min(n, Math.max(...ns))])) near.add(p);
    const used = new Set<number>();
    for (const p of near) {
      if (p.id === id || Math.abs(p[level] - self[level]) > 0.3) continue;
      const a = Math.abs(signedArea(p.outer));
      const senior = a > area || (a === area && p.id < id);
      if (senior && sharedArea(self.outer, p.outer) > 0.05) used.add(this.rank(p.id, level));
    }
    let k = 0;
    while (used.has(k)) k++;
    memo.set(id, k);
    return k;
  }
  private readonly ranks = { y0: new Map<number, number>(), y1: new Map<number, number>() };
  private readonly byId = new Map<number, Prism>();

  /** The tallest other ground-standing building over a point that takes precedence over `self` (bigger, or first by id). */
  senior(q: Pt, self: Prism): Prism | null {
    const area = Math.abs(signedArea(self.outer));
    let best: Prism | null = null;
    for (const p of this.prisms.at(q)) {
      if (p.id === self.id || p.y0 > Math.max(1.5, self.y0 + 0.3) || (best && p.y1 <= best.y1) || !contains(p, q)) continue;
      const a = Math.abs(signedArea(p.outer));
      if (a > area + 1 || (Math.abs(a - area) <= 1 && p.id < self.id)) best = p;
    }
    return best;
  }

  /** Is the point inside, or within `margin` of, any ground-standing building? */
  occupied(q: Pt, margin: number): boolean {
    return [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([dx, dy]) => {
      const r: Pt = [q[0] + dx!, q[1] + dy!];
      return this.prisms.at(r).some((p) => p.y0 < 3 && contains(p, r));
    });
  }

  /** The nearest street in front of a wall, if it is close enough to be its frontage. */
  street(q: Pt, n: Pt): Street | null {
    let best: Street | null = null;
    let bestD = Infinity;
    for (const { a, c, s } of this.segs.at(q)) {
      const dx = c[0] - a[0];
      const dy = c[1] - a[1];
      const l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2));
      const vx = a[0] + dx * t - q[0];
      const vy = a[1] + dy * t - q[1];
      const d = Math.hypot(vx, vy);
      const gap = d - s.halfWidth;
      if (gap > D.streetReach || gap >= bestD) continue;
      if (d > 0.5 && vx * n[0] + vy * n[1] < 0.45 * d) continue;
      best = s;
      bestD = gap;
    }
    return best;
  }
}

// ---------------------------------------------------------------------------
// Style
// ---------------------------------------------------------------------------

const MATERIAL: Record<string, readonly Family[]> = {
  brick: ['stock', 'stock', 'stock', 'red', 'red', 'sooty'],
  bricks: ['stock', 'red'],
  plaster: ['stucco'],
  stone: ['portland'],
  sandstone: ['portland'],
  limestone: ['portland'],
  glass: ['glass'],
  concrete: ['concrete'],
  tiles: ['sooty'],
  timber_framing: ['tudor'],
  wood: ['sooty'],
};
/** Building types by district (§2.1). Weighted lists; a brick or stone tag narrows them. */
/** `regent`: the grand Portland stone street (FB-1211-16); otherwise treated as `oxford`. */
type District = 'oxford' | 'regent' | 'circus' | 'soho' | 'other';
const TYPOLOGY: Record<District, readonly Family[]> = {
  oxford: ['portland', 'portland', 'portland', 'portland', 'stucco', 'stucco', 'palace', 'red', 'concrete'],
  regent: ['portland', 'portland', 'portland', 'portland', 'palace'],
  circus: ['circus'],
  soho: ['stock', 'stock', 'stock', 'stock', 'stock', 'painted', 'painted', 'painted', 'sooty', 'red', 'stucco', 'warehouse'],
  other: ['stock', 'stock', 'stock', 'stucco', 'stucco', 'portland', 'portland', 'sooty', 'red', 'concrete', 'painted'],
};
const GRAND_STREETS = new Set(['Regent Street', 'Oxford Street', 'New Oxford Street', 'Shaftesbury Avenue', 'Charing Cross Road', 'Tottenham Court Road']);
const RED_COLOURS = new Set(['red', 'orange', 'maroon', '#FF7F50']);

function districtOf(p: Prism, walls: readonly Wall[]): District {
  const c = centroid(p.outer);
  const k = D.district.circus;
  const main = walls.some((w) => w.street && (w.street.name === 'Oxford Street' || w.street.name === 'Regent Street'));
  if (main && Math.hypot(c[0] - k.x, -c[1] - k.z) < k.radius) return 'circus';
  if (walls.some((w) => w.street && w.street.name === 'Regent Street')) return 'regent';
  if (walls.some((w) => w.street && GRAND_STREETS.has(w.street.name))) return 'oxford';
  // Soho proper: between Regent Street and Charing Cross Road, south of Oxford Street.
  return c[0] > -400 && c[0] < 400 && c[1] < 235 ? 'soho' : 'other';
}

/** Hanging sign (by index in the painter) for the kinds of shop that have one. */
const HANG_FOR: Partial<Record<ShopTypeId, number>> = { records: 1, cafe: 2, books: 3, chinese: 4, bar: 5, shoes: 6, barber: 7 };

const SHOP_AMENITY = new Set(['restaurant', 'cafe', 'pub', 'bar', 'fast_food', 'bank', 'nightclub', 'theatre', 'cinema']);
const NO_SHOP = new Set(['church', 'school', 'apartments', 'house', 'service', 'train_station', 'transportation', 'hospital', 'cathedral']);
const HOMES = new Set(['apartments', 'house']);

interface Style {
  family: Family;
  tint: V3;
  storeys: number;
  groundH: number;
  upper: number;
  trim: string;
  shopTag: boolean;
  noShop: boolean;
  /** Step 278: homes have no shop of their own, but the one next door may go on round to them. */
  home: boolean;
}

function chooseFamily(p: Prism, district: District): Family {
  const t = p.tags;
  const h = p.y1 - p.y0;
  if (p.id === D.district.tudorId) return 'tudor';
  const kind = t.building ?? t['building:part'] ?? '';
  const tagged = MATERIAL[t['building:material'] ?? ''];
  if (district === 'circus' && h < 45) return 'circus';
  // The whole street is stone, whatever the map says the walls behind are made of.
  if (district === 'regent' && h < 45) return pick(TYPOLOGY.regent, hash01(p.id, 2));
  if (tagged) {
    if (tagged[0] === 'stock') {
      if (RED_COLOURS.has(t['building:colour'] ?? '')) return 'red';
      // "Brick" on a map covers painted fronts and workshops too.
      return pick(district === 'soho' ? (['stock', 'stock', 'stock', 'painted', 'painted', 'warehouse', 'sooty'] as const) : tagged, hash01(p.id, 2));
    }
    return pick(tagged, hash01(p.id, 2));
  }
  if (h >= 40 || (h >= 26 && (kind === 'office' || kind === 'commercial'))) return hash01(p.id, 2) < 0.45 ? 'glass' : 'concrete';
  // Step 503: a post is of stone, whatever the street is built of.
  if (kind === 'church' || (!t.building && Math.abs(signedArea(p.outer)) < D.post)) return 'portland';
  return pick(TYPOLOGY[district], hash01(p.id, 2));
}

function styleOf(p: Prism, district: District): Style {
  const t = p.tags;
  const family = chooseFamily(p, district);
  const h = p.y1 - p.y0;
  const levels = Number.parseFloat(t['building:levels'] ?? '');
  const minLevel = Number.parseFloat(t['building:min_level'] ?? '') || 0;
  const roofLevels = Number.parseFloat(t['roof:levels'] ?? '') || 0;
  let storeys = Number.isFinite(levels) && levels > 0 ? Math.round(levels + roofLevels - minLevel) : Math.round(h / D.storeyHeight);
  // Bad data guard: never let a storey be absurdly tall or squashed.
  storeys = Math.max(1, Math.min(Math.max(storeys, Math.ceil(h / 5.5)), Math.ceil(h / 2.2)));
  const raised = p.y0 > 0.5;
  const even = h / storeys;
  const groundH = raised ? 0 : storeys === 1 ? Math.min(h, D.groundFloor.max) : Math.min(Math.max(even * D.groundFloor.factor, D.groundFloor.min), D.groundFloor.max, h * 0.7);

  const k = 0.82 + hash01(p.id, 3) * 0.18;
  let tint: V3 = [k, k * (0.97 + hash01(p.id, 31) * 0.03), k * (0.93 + hash01(p.id, 32) * 0.07)];
  if (family === 'stucco') tint = srgbHex(pick(PALETTE.renders, hash01(p.id, 33)), k);
  if (family === 'painted') tint = srgbHex(pick(PALETTE.paints, hash01(p.id, 33)), k);
  if (family === 'glass') {
    const g = hash01(p.id, 34);
    tint = [k * (0.85 + g * 0.1), k * 0.97, k];
  }
  return {
    family,
    tint,
    storeys,
    groundH,
    upper: raised ? storeys : storeys - 1,
    trim: family === 'glass' || (family === 'concrete' && hash01(p.id, 35) < 0.4) ? 'trim_dark' : 'trim_stone',
    shopTag: t.shop !== undefined || SHOP_AMENITY.has(t.amenity ?? '') || t.building === 'retail',
    noShop: NO_SHOP.has(t.building ?? '') || t.leisure !== undefined,
    home: HOMES.has(t.building ?? '') && t.leisure === undefined,
  };
}

// ---------------------------------------------------------------------------
// Emission
// ---------------------------------------------------------------------------

interface Wall {
  a: Pt;
  c: Pt;
  n: Pt;
  len: number;
  /** Other buildings cover it fully / up to this height. */
  hidden: boolean;
  /** Inside the building next door, with no gap between: never seen. */
  sunk: boolean;
  /** Another building draws this very face. */
  duplicate: boolean;
  /** The wall carries on past this end as another run. */
  moreA: boolean;
  moreC: boolean;
  cover: number;
  /** Open at ground level: a road goes under it. */
  arch: boolean;
  street: Street | null;
  /** Inner-corner flags at each end. */
  cornerA: boolean;
  cornerC: boolean;
}

/** One drawn shopfront. */
export interface ShopUnit {
  key: string;
  building: number;
  /** Middle of the front on the pavement line, and its outward normal (bake coords). */
  mid: Pt;
  n: Pt;
  len: number;
  street: string;
  /** On a palace (one department store or theatre all along): the street rebuild reads its name, not a venue's. */
  grand: boolean;
}

export interface DetailStats {
  units: ShopUnit[];
  shops: NavShop[];
  /** Those that go on round a corner (step 274): put after all the others. */
  wings: NavShop[];
  /** Where a flag hangs out (step 379). */
  flags: NavFlag[];
  shopUnits: number;
  chimneys: number;
  sloped: number;
  parapets: number;
  hiddenWalls: number;
  plates: number;
}

const r2 = (v: number): number => Math.round(v * 100) / 100 + 0;

type RoofShape = 'flat' | 'gable' | 'hip' | 'skillion' | 'pyramid' | 'mansard';

export function emitBuildings(prisms: readonly Prism[], ctx: CityContext, chunkAt: (p: Pt) => MeshBuilder): DetailStats {
  const stats: DetailStats = { units: [], shops: [], wings: [], flags: [], shopUnits: 0, chimneys: 0, sloped: 0, parapets: 0, hiddenWalls: 0, plates: 0 };
  for (const p of prisms) if (p.tags.name !== LONDON.centrePoint.name) emitBuilding(asHut(p, ctx), ctx, chunkAt(centroid(p.outer)), stats);
  stats.shops.push(...stats.wings);
  return stats;
}

/** Palaces and theatres carry one invented name along the whole front; -1 for everyone else. */
function grandFascia(p: Prism, s: Style, district: District): number {
  if (p.tags.amenity === 'theatre' || p.tags.amenity === 'cinema') return 2 + (hash01(p.id, 63) < 0.5 ? 0 : 1);
  if (s.family === 'palace' || ((district === 'oxford' || district === 'regent') && s.family === 'portland' && Math.abs(signedArea(p.outer)) > D.district.palaceMinArea)) return hash01(p.id, 64) < 0.5 ? 0 : 1;
  return -1;
}
/** Tiny freestanding buildings with no height data are garden huts and kiosks, not three-storey towers. */
function asHut(p: Prism, ctx: CityContext): Prism {
  const t = p.tags;
  if (t.height || t['building:levels'] || t['building:part'] || p.y0 > 0.5 || p.holes.length > 0 || Math.abs(signedArea(p.outer)) > D.hut.maxArea) return p;
  const open = p.outer.every((a, i) => {
    const c = p.outer[(i + 1) % p.outer.length]!;
    return ctx.cover(add(lerp(a, c, 0.5), outward(a, c), 0.5), p) < 1;
  });
  const c = centroid(p.outer);
  const sq = D.district.squarePavilion;
  // The hut in Soho Square is an invented timbered garden pavilion.
  const pavilion = Math.hypot(c[0] - sq.x, -c[1] - sq.z) < sq.radius;
  return open ? { ...p, y1: pavilion ? 6.4 : D.hut.height, tags: { ...t, 'roof:shape': 'pyramidal', 'building:levels': pavilion ? '2' : '1', building: 'service', ...(pavilion ? { 'building:material': 'timber_framing' } : {}) } } : p;
}

/** Does this building really show a wall at q, facing the same way? Only then may another one leave its own out. */
function showsFace(p: Prism, q: Pt, n: Pt, ctx: CityContext): boolean {
  for (const ring of [p.outer, ...p.holes])
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const c = ring[(i + 1) % ring.length]!;
      const m = outward(a, c);
      if (m[0] * n[0] + m[1] * n[1] < 0.995) continue;
      const l2 = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2;
      const t = ((q[0] - a[0]) * (c[0] - a[0]) + (q[1] - a[1]) * (c[1] - a[1])) / (l2 || 1);
      if (t < 0 || t > 1 || l2 < 0.01) continue;
      const at = lerp(a, c, t);
      if (dist(at, q) < D.faceMatch && ctx.cover(add(at, m, D.coverProbe), p) < 1) return true;
    }
  return false;
}

/** Ring edges as walls, cut wherever the neighbouring cover changes (a terrace end, a projecting corner). */
function wallsOf(p: Prism, ring: readonly Pt[], ctx: CityContext): Wall[] {
  const turn = (u: Pt, v: Pt, w: Pt): number => (v[0] - u[0]) * (w[1] - v[1]) - (v[1] - u[1]) * (w[0] - v[0]);
  return ring.flatMap((a, i) => {
    const c = ring[(i + 1) % ring.length]!;
    const before = ring[(i + ring.length - 1) % ring.length]!;
    const after = ring[(i + 2) % ring.length]!;
    const n = outward(a, c);
    const len = dist(a, c);
    const steps = Math.max(1, Math.ceil(len / D.coverStep));
    const runs: { from: number; to: number; kind: number; cover: number }[] = [];
    for (let k = 0; k < steps; k++) {
      const at = lerp(a, c, (k + 0.5) / steps);
      let cover = ctx.cover(add(at, n, D.coverProbe), p);
      // Two mapped volumes sharing a face: the senior one draws it, the other only what sticks up above.
      // It must do so along the whole step, and not itself be stopped by a neighbour there, or a corner would open up.
      const stands = [0.02, 0.5, 0.98].map((f) => {
        const q = lerp(a, c, (k + f) / steps);
        const other = ctx.senior(add(q, n, -D.coverProbe), p);
        return other && showsFace(other, q, n, ctx) ? other.y1 : 0;
      });
      const twin = Math.min(...stands);
      const duplicate = twin >= p.y1 - 0.15;
      cover = Math.max(cover, twin);
      // (Step 87: these were drawn as a plain sheet, and stood in the shops of the building they are in.)
      const sunk = (): boolean => [0.02, 0.5, 0.98].every((f) => {
        const q = lerp(a, c, (k + f) / steps);
        return ctx.solid(add(q, n, D.sunkProbe), p, p.y1 - 0.15) && ctx.solid(add(q, n, D.coverProbe), p, p.y1 - 0.15);
      });
      const kind = duplicate ? 3 : cover >= p.y1 - 0.15 ? (sunk() ? 4 : 2) : cover > 1.5 ? 1 : 0;
      const last = runs[runs.length - 1];
      // A different lower neighbour also starts a new run, so no gap opens above the lowest of them.
      if (last && last.kind === kind && (kind !== 1 || Math.abs(last.cover - cover) < 0.15)) {
        last.to = (k + 1) / steps;
        last.cover = Math.min(last.cover, cover);
      } else runs.push({ from: k / steps, to: (k + 1) / steps, kind, cover });
    }
    const arch = p.y0 < 2.5 ? ctx.archways.get(p.id) : undefined;
    return runs.map((r): Wall => {
      const wa = lerp(a, c, r.from);
      const wc = lerp(a, c, r.to);
      const street = r.kind === 0 && r.cover < 1 && p.y0 < 0.5 ? ctx.street(lerp(wa, wc, 0.5), n) : null;
      return {
        a: wa,
        c: wc,
        n,
        len: len * (r.to - r.from),
        hidden: r.kind >= 2,
        duplicate: r.kind === 3,
        sunk: r.kind === 4,
        moreA: r.from > 0,
        moreC: r.to < 1,
        cover: r.cover,
        arch: false,
        street,
        cornerA: r.from === 0 && turn(before, a, c) < -0.5,
        cornerC: r.to === 1 && turn(a, c, after) < -0.5,
      };
    }).flatMap((w) => (arch ? splitAtArch(w, arch) : [w]));
  });
}

/** Cut a wall where the way through begins and ends, marking the pieces above the opening. */
function splitAtArch(w: Wall, arch: Archway): Wall[] {
  const at = (t: number): Pt => lerp(w.a, w.c, t);
  const steps = Math.max(2, Math.ceil(w.len / 0.2));
  const cuts: number[] = [0];
  let was = arch.inside(at(0.5 / steps));
  for (let k = 1; k < steps; k++) {
    const now = arch.inside(at((k + 0.5) / steps));
    if (now !== was) {
      let lo = (k - 0.5) / steps;
      let hi = (k + 0.5) / steps;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (arch.inside(at(mid)) === was) lo = mid;
        else hi = mid;
      }
      cuts.push((lo + hi) / 2);
    }
    was = now;
  }
  cuts.push(1);
  const out: Wall[] = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [f, t] = [cuts[k]!, cuts[k + 1]!];
    if ((t - f) * w.len < 0.02) continue;
    out.push({ ...w, a: at(f), c: at(t), len: (t - f) * w.len, moreA: w.moreA || f > 0, moreC: w.moreC || t < 1, cornerA: w.cornerA && f === 0, cornerC: w.cornerC && t === 1, arch: arch.inside(at((f + t) / 2)) });
  }
  return out;
}

/** Ends of a set-back piece, run on a little behind its neighbours along the same wall so no seam shows. */
function tucked(w: Wall, back: number): [Pt, Pt] {
  const dir: Pt = [-w.n[1], w.n[0]];
  return [add(add(w.a, w.n, back), dir, w.moreA ? -D.tuck : 0), add(add(w.c, w.n, back), dir, w.moreC ? D.tuck : 0)];
}

function emitBuilding(p: Prism, ctx: CityContext, b: MeshBuilder, stats: DetailStats): void {
  const rings = [p.outer, ...p.holes].map((r) => wallsOf(p, r, ctx));
  const outerWalls = rings[0]!;
  const district = districtOf(p, outerWalls);
  const s = styleOf(p, district);
  const formal = s.family === 'circus' || s.family === 'palace';
  const grandName = grandFascia(p, s, district);
  const h = p.y1 - p.y0;
  const hash = hash01(p.id, 9);
  const archway = p.y0 < 2.5 ? ctx.archways.get(p.id) : undefined;
  /** Height of the opening: a whole ground floor where there is one. */
  const archH = archway ? Math.min(s.groundH > 0 ? s.groundH : 3.4, h - 0.5) : 0;
  const canopy = h < 1.2;
  const grounded = p.y0 < 0.5;

  const shape = canopy ? 'flat' : roofShape(p, s);
  const roofH = slopeHeight(p, shape);
  const eaves = p.y1 - roofH;
  const windowed = new Set([`${s.family}_a`, `${s.family}_b`, `${s.family}_ground`, 'dormer']);
  const tex = (name: string, uv: readonly V2[], flat = false) => ({ layer: tileLayer(name), uv, hash, flat, windows: windowed.has(name) });
  const shade = (k: number): V3 => scale(s.tint, k);

  /** Vertical textured quad; AO is per corner: bottom-a, bottom-c, top-c, top-a. */
  const panel = (a: Pt, c: Pt, y0: number, y1: number, name: string, u0: number, u1: number, v0: number, v1: number, ao: readonly [number, number, number, number], tint = s.tint): void => {
    if (y1 - y0 < 0.02) return;
    b.addQuad(world(a, y0), world(c, y0), world(c, y1), world(a, y1), scale(tint, ao[0]), scale(tint, ao[1]), scale(tint, ao[2]), scale(tint, ao[3]), tex(name, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]));
  };
  const mapped = taggedType(p.tags);
  /** Which shop unit k of wall i belongs to. Wide shops take two or three units and say their name once. */
  const shopAt = (w: Wall, i: number, k: number): { type: ShopTypeId; board: string; row: number; plain: boolean } => {
    let from = 0;
    let group = 0;
    for (;;) {
      const size = 1 + Math.floor(hash01(p.id, 600 + i * 31 + group) * (district === 'oxford' || district === 'regent' || district === 'circus' ? 2.6 : 1.5));
      if (k < from + size) break;
      from += size;
      group++;
    }
    const street = w.street?.name ?? '';
    // A mapped shop has the first group to itself; a long block has neighbours.
    const type = mapped && group === 0 ? mapped : streetType(street, hash01(p.id, 700 + i * 53 + group * 7));
    const name = shopName(type, street, hash01(p.id, 750 + i * 29 + group), Math.floor(hash01(p.id, 800 + i * 17) * shopType(type).names.length) + group);
    const b = boardOf(type, name);
    return { type, board: b.tile, row: b.row, plain: k !== from };
  };
  /**
   * A shopfront, flat: posts, a head, a door, and the window over its riser. It had depth, bars and goods in the window, a sixth of the
   * map's triangles, till the fronts near the rider were built anew (`src/slice/front.ts`): what is left of it is far away (step 101).
   */
  const shopfront = (u: Wall, id: ShopTypeId, y0: number, y1: number): void => {
    const F = D.shopfront;
    const ty = shopType(id);
    const tile = `sf_${id}`;
    const len = u.len;
    const dir: Pt = [(u.c[0] - u.a[0]) / len, (u.c[1] - u.a[1]) / len];
    const P = (along: number): Pt => [u.a[0] + dir[0] * along, u.a[1] + dir[1] * along];
    const full: readonly [number, number, number, number] = [1, 1, 1, 1];
    const low: readonly [number, number, number, number] = [D.ao.base, D.ao.base, 0.95, 0.95];
    const e = 1 / 128;
    const ROOM = [e, 1 - e, 0.5 + e, 1 - e] as const;
    const DOOR = [e, 44 / 128 - e, e, 0.5 - e] as const;
    const PANEL = [94 / 128 + e, 1 - e, 30 / 128 + e, 0.5 - e] as const;
    const WOOD = [94 / 128 + e, 1 - e, e, 30 / 128 - e] as const;
    const quad = (s0: number, s1: number, lo: number, hi: number, uv: readonly [number, number, number, number], ao = full): void => panel(P(s0), P(s1), lo, hi, tile, uv[0], uv[1], uv[2], uv[3], ao, [1, 1, 1]);
    const pw = Math.min(F.pilaster, len * 0.08);
    const dw = Math.min(F.door, len * 0.34);
    const inner = len - pw * 2;
    const at = ty.door === 'left' ? pw : ty.door === 'right' ? len - pw - dw : (len - dw) / 2;
    const doorTop = Math.min(y1 - 0.25, y0 + 2.35);
    const r = Math.min(ty.riser, (y1 - y0) * 0.4);
    const top = y1 - 0.12;
    for (const s of [0, len - pw]) quad(s, s + pw, y0, y1, WOOD, low);
    quad(pw, len - pw, top, y1, WOOD, [0.5, 0.5, 0.45, 0.45]);
    quad(at, at + dw, y0, doorTop, DOOR, low);
    quad(at, at + dw, doorTop, top, ROOM, [0.8, 0.8, 0.6, 0.6]);
    for (const [s0, s1] of [[pw, at], [at + dw, len - pw]] as [number, number][]) {
      if (s1 - s0 <= 0.35) continue;
      quad(s0, s1, y0, y0 + r, r > 0.25 ? PANEL : WOOD, low);
      // The room takes its share of the picture, so a narrow pane is not a squashed shop.
      const u0 = ROOM[0] + (ROOM[1] - ROOM[0]) * Math.max(0, (s0 - pw) / inner);
      const u1 = ROOM[0] + (ROOM[1] - ROOM[0]) * Math.min(1, (s1 - pw) / inner);
      quad(s0, s1, y0 + r, top, [u0, u1, ROOM[2], ROOM[3]], [0.95, 0.95, 0.85, 0.85]);
    }
  };

  /** The shopfronts of a shop that goes on round its corner, on a -> c; `proud`: how far (m) out from it. */
  const goesOn = (w: Wall, a: Pt, c: Pt, shop: { type: ShopTypeId; name: string }, tile: { tile: string; row: number }, y0: number, under: number, y1: number, proud = 0): void => {
    const units = Math.max(1, Math.round(dist(a, c) / D.wrap.bay));
    for (let k = 0; k < units; k++) {
      const [ua, uc] = [lerp(a, c, k / units), lerp(a, c, (k + 1) / units)];
      const unit: Wall = { ...w, a: add(ua, w.n, proud), c: add(uc, w.n, proud), len: dist(a, c) / units };
      shopfront(unit, shop.type, y0, under);
      const eps = 0.5 / 128;
      const at: NavShop = [r2(ua[0]), r2(-ua[1]), r2(uc[0]), r2(-uc[1]), shop.type, shop.name, 0, 1];
      const said = ctx.boards.get(wingKey(at));
      if (said) at[6] = said.canvas;
      ledge(unit, under, y1, D.fascia.depth, tile.tile, (said ? !said.named : k) ? PLAIN_U : 1, [1 - (tile.row + 1) / FASCIAS_PER_TILE + eps, 1 - tile.row / FASCIAS_PER_TILE - eps], k === 0, k === units - 1, [1, 1, 1]);
      if (at[6]) awning(unit.a, unit.c, w.n, under, at[6]);
      stats.wings.push(at);
    }
  };

  /** Walls that show a shop. */
  const shown = new Set<Wall>();

  /**
   * Step 279: near to, a wall in short lengths at a slight angle is one (the collision's), and one partly behind next door is as long as it is.
   * Here each length was too short by itself: what can be seen of the whole has the shop from round the corner, a little proud of the bends.
   */
  const together = (ring: readonly Pt[], walls: readonly Wall[]): void => {
    if ((s.noShop && !s.home) || canopy || archway || p.y0 >= 0.5 || s.groundH <= 0) return;
    const even = simplifyRing(ring, BAKE.collisionTolerance);
    even.forEach((a, i) => {
      const c = even[(i + 1) % even.length]!;
      const len = dist(a, c);
      if (len < D.wrap.least || len > D.wrap.long) return;
      const n = outward(a, c);
      const along = (q: Pt): number => ((q[0] - a[0]) * (c[0] - a[0]) + (q[1] - a[1]) * (c[1] - a[1])) / len;
      const out = (q: Pt): number => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1];
      const on = walls.filter((w) => [w.a, w.c].every((q) => Math.abs(out(q)) <= BAKE.collisionTolerance + 0.01 && along(q) > -0.05 && along(q) < len + 0.05)).sort((u, v) => along(u.a) - along(v.a));
      if (on.length < 2 || on.some((w) => shown.has(w))) return;
      let best: Wall[] = [];
      let run: Wall[] = [];
      const long = (l: readonly Wall[]): number => l.reduce((sum, w) => sum + w.len, 0);
      for (const w of on) {
        run = w.hidden || w.arch || w.cover > 1.5 ? [] : [...run, w];
        if (long(run) > long(best)) best = run;
      }
      if (long(best) < D.wrap.seen) return;
      const [from, to] = [lerp(a, c, Math.max(0, along(best[0]!.a)) / len), lerp(a, c, Math.min(len, along(best.at(-1)!.c)) / len)];
      const shop = ctx.wing(a, c, n);
      const tile = shop && tileOf(shop.name);
      if (!shop || !tile) return;
      const top = p.y0 + s.groundH;
      goesOn({ ...best[0]!, n }, from, to, shop, tile, p.y0, Math.max(top - (GROUND - NAME), p.y0 + 2.2), top, Math.max(0, ...best.flatMap((w) => [out(w.a), out(w.c)])) + 0.03);
    });
  };

  /** Step 274: a wall without a shop, with the one from round the corner on as much of it as the town will put it on. */
  const wrapped = (w: Wall, y0: number, y1: number, front: boolean): boolean => {
    if ((s.noShop && !s.home) || y0 >= 0.5 || w.len < D.wrap.least) return false;
    const parts = w.len > D.wrap.long ? Math.max(2, Math.round(w.len / D.wrap.part)) : 1;
    const cut = Array.from({ length: parts }, (_, k) => {
      const [a, c] = [lerp(w.a, w.c, k / parts), lerp(w.a, w.c, (k + 1) / parts)];
      return { a, c, shop: ctx.wing(a, c, w.n) };
    });
    if (!cut.some((q) => q.shop)) return false;
    const under = Math.max(y1 - (GROUND - NAME), y0 + 2.2);
    for (const { a, c, shop } of cut) {
      const tile = shop && tileOf(shop.name);
      if (!shop || !tile) {
        const doors = Math.max(1, Math.round(dist(a, c) / D.bayWidth));
        panel(a, c, y0, y1, front ? `${s.family}_ground` : blank, 0, front ? doors / 2 : dist(a, c) / D.blankTile, 0, front ? 1 : s.groundH / D.blankTile, [D.ao.base, D.ao.base, D.ao.groundTop, D.ao.groundTop]);
        continue;
      }
      goesOn(w, a, c, shop, tile, y0, under, y1);
    }
    shown.add(w);
    return true;
  };

  // The way through: side walls where it cuts into the building, and a soffit.
  const tunnel = (): void => {
    if (!archway || archH < 1) return;
    const y = p.y0 + archH;
    const name = `${s.family}_blank`;
    for (const poly of archway.standing)
      for (const ring of [poly.outer, ...poly.holes])
        ring.forEach((a, i) => {
          const c = ring[(i + 1) % ring.length]!;
          const m = add(lerp(a, c, 0.5), outward(a, c), 0.08);
          if (dist(a, c) < 0.03 || !contains(p, m)) return;
          panel(a, c, p.y0, y, name, 0, dist(a, c) / D.blankTile, 0, archH / D.blankTile, [D.ao.base, D.ao.base, D.ao.recess, D.ao.recess]);
        });
    // Step 45: lit by what comes in at both ends, in the building's own trim: it was the near black of a ledge's underside, a hole in the sky from below.
    const under = scale(s.tint, D.ao.archSoffit);
    const o = p.outer[0]!;
    const uvOf = (q: Pt): V2 => [(q[0] - o[0]) / 4, (q[1] - o[1]) / 4];
    for (const poly of archway.ceiling)
      triangulate(poly, (a, c, d) => b.addTri(world(a, y), world(d, y), world(c, y), under, under, under, tex(s.trim, [uvOf(a), uvOf(d), uvOf(c)])));
  };
  tunnel();
  /** A box running along a wall, sticking out by `depth`. Ends are closed only where nothing continues it. */
  const ledge = (w: Wall, y0: number, y1: number, depth: number, name: string, u1: number, v: V2, capA: boolean, capC: boolean, tint: V3, mitreA = 0, mitreC = 0): void => {
    const dir: Pt = [-w.n[1], w.n[0]]; // a -> c
    const a2 = add(add(w.a, w.n, depth), dir, -mitreA * depth);
    const c2 = add(add(w.c, w.n, depth), dir, mitreC * depth);
    panel(a2, c2, y0, y1, name, 0, u1, v[0], v[1], [0.9, 0.9, D.ao.ledgeTop, D.ao.ledgeTop], tint);
    const under = scale(tint, D.ao.soffit);
    b.addQuad(world(w.a, y0), world(w.c, y0), world(c2, y0), world(a2, y0), under, under, under, under, tex('trim_dark', [[0, 0], [u1, 0], [u1, 0.1], [0, 0.1]]));
    const top = scale(tint, D.ao.ledgeTop);
    b.addQuad(world(a2, y1), world(c2, y1), world(w.c, y1), world(w.a, y1), top, top, top, top, tex(s.trim, [[0, 0], [u1, 0], [u1, 0.1], [0, 0.1]]));
    const side: readonly [number, number, number, number] = [0.75, 0.75, 0.9, 0.9];
    if (capA) panel(w.a, a2, y0, y1, s.trim, 0, 0.1, 0, 0.2, side, tint);
    if (capC) panel(c2, w.c, y0, y1, s.trim, 0, 0.1, 0, 0.2, side, tint);
  };

  const isTheatre = p.tags.amenity === 'theatre' || p.tags.amenity === 'cinema';
  const parapet = shape === 'flat' && !canopy && h > 4 && (formal || hash01(p.id, 6) < D.parapet.chance) ? D.parapet.min + hash01(p.id, 7) * (D.parapet.max - D.parapet.min) : 0;
  if (parapet > 0) stats.parapets++;
  // Step 250: as it is divided close to. (One with a way through it keeps the height of its arch, which is in the collision.)
  if (grounded && !archway && s.storeys >= 2 && h * 0.7 >= KERB + GROUND) {
    s.groundH = KERB + GROUND;
    s.upper = storeysOver(s.family, eaves + parapet);
  }
  const hasCornice = !canopy && s.storeys >= 2 && s.family !== 'glass' && (formal || hash01(p.id, 10) < D.cornice.chance);
  const corniceScale = formal ? 1.7 : 1;
  const hasString = grounded && s.storeys >= 2 && s.family !== 'glass' && hash01(p.id, 11) < D.stringCourse.chance;
  const facade = `${s.family}_${hash01(p.id, 8) < 0.5 ? 'a' : 'b'}`;
  const blank = `${s.family}_blank`;
  const u0s = Math.floor(hash01(p.id, 12) * 2) / 2;
  const trimTint: V3 = s.trim === 'trim_dark' ? [0.9, 0.9, 0.9] : s.family === 'stucco' ? [1, 1, 1] : [0.95, 0.95, 0.95];

  rings.forEach((walls, r) => {
    const n = walls.length;
    const isFront = (w: Wall): boolean => w.street !== null && w.len > 2.2;
    walls.forEach((w, i) => {
      if (canopy && w.arch) return;
      if (canopy) {
        panel(w.a, w.c, p.y0, p.y1, 'trim_dark', 0, w.len / D.blankTile, 0, 0.2, [1, 1, 1, 1]);
        return;
      }
      if (w.hidden) stats.hiddenWalls++;
      const bottom = p.y0 + (w.arch ? archH : 0);
      const front = isFront(w);

      // The senior of two shared faces already draws this one. A second wall in the same plane is what makes buildings flicker.
      if (w.duplicate || w.sunk) return;
      // Behind a taller neighbour: a plain sheet, in case a narrow gap shows it.
      if (w.hidden) {
        // Step 280: but not where it touches, which nobody can see between.
        const near = Math.max(2, Math.ceil(w.len / D.touching.every));
        if (Array.from({ length: near + 1 }, (_, k) => lerp(w.a, w.c, 0.01 + (0.98 * k) / near)).every((q) => ctx.solid(add(q, w.n, D.touching.near), p, eaves))) return;
        const [ha, hc] = tucked(w, -(D.setback.min + hash01(p.id, 51) * D.setback.spread));
        panel(ha, hc, bottom, eaves, blank, 0, w.len / D.blankTile, 0, (eaves - bottom) / D.blankTile, [0.7, 0.7, 0.85, 0.85]);
        return;
      }

      // Party walls and stubs: plain surface, no windows.
      if (w.cover > 1.5 || w.len < D.minWindowWall || (w.arch && archH < s.groundH - 0.01)) {
        const base = grounded && !w.arch && w.cover < 0.5 ? D.ao.base : 0.85;
        const ca = w.cornerA ? D.ao.corner : 1;
        const cc = w.cornerC ? D.ao.corner : 1;
        const mid = Math.min(bottom + Math.max(s.groundH, 1), eaves);
        const uu = w.len / D.blankTile;
        if (w.cover < 0.5 && mid < eaves - 1) {
          panel(w.a, w.c, bottom, mid, blank, 0, uu, 0, (mid - bottom) / D.blankTile, [base * ca, base * cc, cc, ca]);
          panel(w.a, w.c, mid, eaves + parapet, blank, 0, uu, (mid - bottom) / D.blankTile, (eaves + parapet - bottom) / D.blankTile, [ca, cc, cc, ca]);
        } else {
          const y0 = Math.max(bottom, w.cover > 1.5 ? w.cover : bottom);
          // Set back a hair: the lower building's parapet may rise in this very plane.
          const back = w.cover > 1.5 ? -(D.setback.min + hash01(p.id, 51) * D.setback.spread) : 0;
          const [pa, pc] = back < 0 ? tucked(w, back) : [w.a, w.c];
          // Step 96: high over the roofs next door it has windows as its other walls do, from a clear step above them.
          const g = p.y0 + s.groundH;
          const storey = s.upper >= 1 ? (eaves - g) / s.upper : Infinity;
          const free = p.tags.building === 'church' || w.cover <= 1.5 || w.len < D.clearWall.least ? 0 : Math.min(s.upper, Math.floor((eaves - y0 - D.clearWall.over) / storey));
          if (free >= D.clearWall.storeys) {
            const from = eaves - free * storey;
            const v0 = Math.floor(hash01(p.id, 13) * 2) / 2;
            const bays = Math.max(1, Math.round(w.len / D.bayWidth));
            panel(pa, pc, y0, from, blank, 0, uu, 0, (from - y0) / D.blankTile, [base * ca, base * cc, cc, ca]);
            panel(pa, pc, from, eaves, facade, 0, bays / 2, v0 + (s.upper - free) / 2, v0 + s.upper / 2, [ca, cc, cc, ca]);
            // Step 299: and the cornice of its front, and a stone course where the windows begin: it was a flat board on the skyline.
            const on: Wall = { ...w, a: pa, c: pc };
            const top = eaves + Math.min(parapet * 0.35, 0.3);
            if (hasCornice) ledge(on, top - D.cornice.height * corniceScale, top, D.cornice.depth * corniceScale, s.trim, w.len / 2, [0.5, 0.7], true, true, trimTint);
            if (hasString || formal) ledge(on, from - D.stringCourse.height, from, D.stringCourse.depth, s.trim, w.len / 2, [0.2, 0.3], false, false, trimTint);
            if (parapet > 0) panel(pa, pc, eaves, eaves + parapet, blank, 0, uu, 0, parapet / D.blankTile, [ca, cc, cc, ca]);
          } else panel(pa, pc, y0, eaves + parapet, blank, 0, uu, 0, (eaves - y0) / D.blankTile, [base * ca, base * cc, cc, ca]);
        }
        if (parapet > 0) panel(w.c, w.a, eaves, eaves + parapet, blank, 0, uu, 0, parapet / D.blankTile, [D.ao.roofEdge, D.ao.roofEdge, 1, 1]);
        // Old poster panels on exposed gables.
        const base2 = Math.max(bottom + 3.2, w.cover + 0.5);
        if (w.len > D.poster.width + 1 && eaves - base2 > D.poster.height + 0.6 && hash01(p.id, 70 + i) < D.poster.chance) {
          const t0 = (w.len - D.poster.width) / 2 / w.len;
          const pa = add(lerp(w.a, w.c, t0), w.n, 0.05);
          const pc = add(lerp(w.a, w.c, 1 - t0), w.n, 0.05);
          panel(pa, pc, base2, base2 + D.poster.height, `poster_${Math.floor(hash01(p.id, 71 + i) * POSTER_VARIANTS)}`, 0, 1, 0, 1, [0.9, 0.9, 1, 1], [1, 1, 1]);
        }
        return;
      }

      const bays = paintedBays(s.family, w.len);
      const doors = Math.max(1, Math.round(w.len / D.bayWidth));
      // Columns: whole bays, at most maxWallColumn wide, with extra cuts near inner corners for the AO falloff.
      const cuts: number[] = [0];
      const perColumn = Math.max(1, Math.floor((front ? D.maxWallColumn : D.maxBackColumn) / (w.len / bays)));
      for (let k = perColumn; k < bays; k += perColumn) cuts.push(k / bays);
      cuts.push(1);
      const reach = D.ao.cornerReach / w.len;
      if (front && w.cornerA && cuts[1]! > reach * 1.6) cuts.splice(1, 0, reach);
      if (front && w.cornerC && 1 - cuts[cuts.length - 2]! > reach * 1.6) cuts.splice(cuts.length - 1, 0, 1 - reach);
      const cornerAo = (t: number): number => (t === 0 && w.cornerA) || (t === 1 && w.cornerC) ? D.ao.corner : 1;
      const column = (f: (a: Pt, c: Pt, t0: number, t1: number, ka: number, kc: number) => void): void => {
        for (let k = 0; k + 1 < cuts.length; k++) f(lerp(w.a, w.c, cuts[k]!), lerp(w.a, w.c, cuts[k + 1]!), cuts[k]!, cuts[k + 1]!, cornerAo(cuts[k]!), cornerAo(cuts[k + 1]!));
      };

      const prev = walls[(i + n - 1) % n]!;
      const next = walls[(i + 1) % n]!;
      const joins = (o: Wall): boolean => !o.hidden && o.cover <= 1.5 && o.len >= D.minWindowWall && isFront(o);
      const joinA = joins(prev);
      const joinC = joins(next);
      // Mitre factor so ledges meet at corners (tan of half the turn), clamped for sharp corners.
      const mitre = (u: Wall, v: Wall): number => {
        const cos = u.n[0] * v.n[0] + u.n[1] * v.n[1];
        const sin = u.n[1] * v.n[0] - u.n[0] * v.n[1];
        return Math.max(-1.2, Math.min(1.2, -sin / Math.max(1 + cos, 0.2)));
      };
      const mA = joinA ? mitre(prev, w) : 0;
      const mC = joinC ? mitre(w, next) : 0;

      // --- ground floor ---
      const g = p.y0 + s.groundH;
      if (s.groundH > 0 && !w.arch) {
        const shopping = w.street !== null && D.shoppingStreets.includes(w.street.name);
        const chance = s.noShop ? 0 : s.shopTag ? 1 : shopping ? D.shopStreetChance : D.shopSideChance;
        const isShop = front && w.len > 3 && hash01(p.id, 40) < chance;
        if (isShop) {
          shown.add(w);
          const units = Math.max(1, Math.round(w.len / (D.bayWidth * 2)));
          const fTop = g;
          const fBottom = Math.max(g - (GROUND - NAME), bottom + 2.2);
          for (let k = 0; k < units; k++) {
            const a = lerp(w.a, w.c, k / units);
            const c = lerp(w.a, w.c, (k + 1) / units);
            const ka = k === 0 ? cornerAo(0) : 1;
            const kc = k === units - 1 ? cornerAo(1) : 1;
            const mid: Pt = lerp(a, c, 0.5);
            const key = `${mid[0].toFixed(2)},${mid[1].toFixed(2)}`;
            const venue = ctx.fronts.get(key);
            if (bottom < 0.5) stats.units.push({ key, building: p.id, mid, n: w.n, len: w.len / units, street: w.street?.name ?? '', grand: grandName >= 0 });
            const unit: Wall = { ...w, a, c, len: w.len / units };
            const eps = 0.5 / 128;
            // A palace is one shop all the way along (or a theatre), and says so where any other shop would (step 272).
            const grand = !venue && grandName >= 0;
            const whole: ShopTypeId = /THEATRE|PICTURE/.test(GRAND_FASCIAS[grandName % FASCIAS_PER_TILE] ?? '') ? 'theatre' : 'department';
            const said = ctx.boards.get(key);
            const named = !grand || (said?.named ?? true);
            const front = venue ? { type: venue.type, board: venue.fascia, row: venue.row, plain: false } : grand ? { type: whole, board: boardOf(whole, 0).tile, row: boardOf(whole, 0).row, plain: true } : shopAt(w, i, k);
            if (front.type === null) panel(a, c, bottom, fBottom, 'front_arcade', 0, 1, 0, 1, [D.ao.base * ka, D.ao.base * kc, D.ao.recess * kc, D.ao.recess * ka], [1, 1, 1]);
            else shopfront(unit, front.type, bottom, fBottom);
            const row = grand && named ? grandName % FASCIAS_PER_TILE : front.row;
            ledge(unit, fBottom, fTop, D.fascia.depth, grand && named ? 'fascia_grand' : front.board, (said && !grand ? !said.named : front.plain && !(grand && named)) ? PLAIN_U : 1, [1 - (row + 1) / FASCIAS_PER_TILE + eps, 1 - row / FASCIAS_PER_TILE - eps], k === 0 && !joinA, k === units - 1 && !joinC, [1, 1, 1], k === 0 ? mA : 0, k === units - 1 ? mC : 0);
            const shaded = front.type !== null && hash01(p.id, 300 + i * 43 + k) < (shopType(front.type).awning ?? 0);
            const name = grand ? nameOn('fascia_grand', grandName % FASCIAS_PER_TILE) : nameOn(front.board, row);
            // Which awning, from 1; 0 is none.
            const canvas = said?.canvas ?? (shaded ? canvasOf(name ?? '', signOf(name ?? '', shopType(front.type!).board, 0, false).board) : 0);
            if (bottom < 0.5) stats.shops.push([r2(a[0]), r2(-a[1]), r2(c[0]), r2(-c[1]), front.type, name, canvas]);
            if (canvas) awning(a, c, w.n, fBottom, canvas);
            // A hanging sign only where it says what the shop is.
            const sign = venue || front.type === null ? undefined : HANG_FOR[front.type];
            if (sign !== undefined && district === 'soho' && hash01(p.id, 500 + i * 47 + k) < D.hangingSign.chance * 2.5) hangingSign(lerp(a, c, 0.08), w.n, sign);
            stats.shopUnits++;
          }
        } else if (!wrapped(w, bottom, g, front)) {
          column((a, c, t0, t1, ka, kc) => {
            const name = front ? `${s.family}_ground` : blank;
            const uScale = front ? doors / 2 : w.len / D.blankTile;
            const v = front ? 1 : s.groundH / D.blankTile;
            panel(a, c, bottom, g, name, t0 * uScale, t1 * uScale, 0, v, [D.ao.base * ka, D.ao.base * kc, D.ao.groundTop * kc, D.ao.groundTop * ka]);
          });
          if (front && hasString) ledge(w, g - D.stringCourse.height, g, D.stringCourse.depth, s.trim, w.len / 2, [0.2, 0.3], !joinA, !joinC, trimTint, mA, mC);
        }
      }

      // --- theatre canopy, flagpoles, posters ---
      if (front && isTheatre && w.len > 6) {
        const y = bottom + Math.max(s.groundH - 0.2, 3.1);
        const bays2 = Math.max(1, Math.round(w.len / 5));
        ledge(w, y, y + D.canopy.height, D.canopy.depth, 'canopy', bays2, [0, 1], !joinA, !joinC, [1, 1, 1]);
      }
      if (front && (district === 'oxford' || district === 'regent') && w.len > 9 && h > 14 && hash01(p.id, 60 + i) < D.flagpole.chance) {
        // Step 379: only where; the flag itself is `src/slice/houseFlags.ts`.
        const at = lerp(w.a, w.c, 0.5);
        stats.flags.push([r2(at[0]), r2(eaves - 3), r2(-at[1]), r2(w.n[0]), r2(-w.n[1])]);
      }

      // --- street name plates: on building corners, above the shop fascias ---
      const plate = w.street === null ? -1 : PLATE_STREETS.indexOf(w.street.name);
      if (front && plate >= 0 && w.len > 3.5 && h > 7) {
        const corner = (o: Wall, shared: boolean): boolean => shared && o.street !== null && o.street.name !== w.street!.name && o.n[0] * w.n[0] + o.n[1] * w.n[1] < 0.8;
        const atA = corner(prev, w.a === prev.c || dist(w.a, prev.c) < 0.01);
        const atC = corner(next, dist(w.c, next.a) < 0.01);
        for (const end of [atA ? 0 : -1, atC ? 1 : -1]) {
          if (end < 0) continue;
          const P = LONDON.plate;
          const t0 = end === 0 ? 0.35 / w.len : 1 - (0.35 + P.width) / w.len;
          const pa = add(lerp(w.a, w.c, t0), w.n, 0.06);
          const pc = add(lerp(w.a, w.c, t0 + P.width / w.len), w.n, 0.06);
          const y = Math.max(P.y, g + 0.15);
          const row = plate % PLATES_PER_TILE;
          panel(pa, pc, y, y + P.height, `plate_${Math.floor(plate / PLATES_PER_TILE)}`, 0.004, 0.996, 1 - (row + 1) / PLATES_PER_TILE + 0.004, 1 - row / PLATES_PER_TILE - 0.004, [1, 1, 1, 1], [1, 1, 1]);
          stats.plates++;
        }
      }

      if (!front && w.street === null && eaves - g > 4 && w.len > 4 && hash01(p.id, 80 + i) < D.aircon.chance) {
        const n2 = 1 + Math.floor(hash01(p.id, 81 + i) * 3);
        for (let k = 0; k < n2; k++) {
          const t0 = 0.15 + 0.7 * hash01(p.id, 82 + i * 5 + k);
          const z = g + 0.6 + Math.floor(hash01(p.id, 90 + i * 5 + k) * Math.max(1, s.upper)) * ((eaves - g) / Math.max(1, s.upper));
          const half = D.aircon.size / 2 / w.len;
          const unit: Wall = { ...w, a: lerp(w.a, w.c, t0 - half), c: lerp(w.a, w.c, t0 + half), len: D.aircon.size };
          ledge(unit, z, z + D.aircon.size, 0.35, 'aircon', 1, [0, 1], true, true, [0.85, 0.85, 0.85]);
        }
      }

      // --- upper storeys ---
      const ledged = front && hasCornice;
      const cTop = eaves + Math.min(parapet * 0.35, 0.3);
      if (s.upper >= 1) {
        const split = front && s.upper >= 3 ? g + ((eaves - g) * (s.upper - 1)) / s.upper : null;
        const topAo = ledged ? D.ao.underLedge : 0.95;
        const v0 = Math.floor(hash01(p.id, 13) * 2) / 2;
        const vAt = (y: number): number => v0 + ((y - g) / (eaves - g)) * (s.upper / 2);
        column((a, c, t0, t1, ka, kc) => {
          const u0 = u0s + (t0 * bays) / 2;
          const u1 = u0s + (t1 * bays) / 2;
          if (split !== null) {
            panel(a, c, g, split, facade, u0, u1, v0, vAt(split), [0.86 * ka, 0.86 * kc, kc, ka]);
            panel(a, c, split, eaves, facade, u0, u1, vAt(split), vAt(eaves), [ka, kc, topAo * kc, topAo * ka]);
          } else panel(a, c, g, eaves, facade, u0, u1, v0, vAt(eaves), [0.86 * ka, 0.86 * kc, topAo * kc, topAo * ka]);
        });
      } else if (eaves - g > 0.05) panel(w.a, w.c, g, eaves, blank, 0, w.len / D.blankTile, 0, (eaves - g) / D.blankTile, [1, 1, D.ao.underLedge, D.ao.underLedge]);

      // --- top edge ---
      if (ledged) ledge(w, cTop - D.cornice.height * corniceScale, cTop, D.cornice.depth * corniceScale, s.trim, w.len / 2, [0.5, 0.7], !joinA, !joinC, trimTint, mA, mC);
      if (parapet > 0) {
        const top = eaves + parapet;
        const uu = w.len / D.blankTile;
        if (formal) panel(w.a, w.c, eaves, top, 'balustrade', 0, Math.max(1, Math.round(w.len / 2.6)), 0, 1, [0.92, 0.92, 1, 1], trimTint);
        else panel(w.a, w.c, eaves, top, blank, 0, uu, 0, parapet / D.blankTile, [0.92, 0.92, 1, 1]);
        panel(w.c, w.a, eaves, top, blank, 0, uu, 0, parapet / D.blankTile, [D.ao.roofEdge, D.ao.roofEdge, 1, 1]);
      } else if (ledged && cTop > eaves) panel(w.a, w.c, eaves, cTop, s.trim, 0, w.len / 2, 0, 0.1, [1, 1, 1, 1], trimTint);
    });
    if (!r) together(p.outer, walls);
  });

  // --- roof ---
  const roof = roofOf(p.id, s.family === 'glass');
  const roofTile = roof.tile;
  const roofTint: V3 = [roof.k, roof.k, roof.k];
  const o = p.outer[0]!;
  // Laid along its longest wall.
  const long = outerWalls.reduce((x, y) => (y.len > x.len ? y : x)).n;
  const ruv = (q: Pt): V2 => [((q[1] - o[1]) * long[0] - (q[0] - o[0]) * long[1]) / roof.metres, ((q[0] - o[0]) * long[0] + (q[1] - o[1]) * long[1]) / roof.metres];
  const flatRoof = (poly: { outer: Pt[]; holes: Pt[][] }, y: number): void =>
    triangulate(poly, (a, c, d) => b.addTri(world(a, y), world(c, y), world(d, y), roofTint, roofTint, roofTint, tex(roofTile, [ruv(a), ruv(c), ruv(d)], true)));
  // Footprints that overlap at the same height would fight: each junior roof sits a step above the last.
  if (shape === 'flat') flatRoof(p, eaves + ctx.rank(p.id, 'y1') * D.roofLift);
  else {
    stats.sloped++;
    emitSlopedRoof(p, shape, eaves, s, hash, b, blank, flatRoof);
  }
  if (p.y0 > 0.5) {
    const dark = shade(D.ao.soffit);
    const under = p.y0 - ctx.rank(p.id, 'y0') * D.roofLift;
    triangulate(p, (a, c, d) => b.addTri(world(a, under), world(d, under), world(c, under), dark, dark, dark, tex('trim_dark', [ruv(a), ruv(d), ruv(c)], true)));
  }

  // --- what stands on a flat roof ---
  if (shape === 'flat' && grounded && ctx.rank(p.id, 'y1') === 0 && h > 7) {
    const u: Pt = [-long[1], long[0]];
    const over = s.family === 'glass' || s.family === 'concrete' || eaves < D.attic.high ? [] : attics(outerWalls.filter((w) => w.street && !w.hidden && !w.sunk && w.cover < 1), p.outer, p.id, p.holes, (q) => !ctx.solid(q, p, eaves + 1));
    for (const q of over) {
      const at = (i: number, k: number): Pt => add(add(q.c, q.u, i * q.hu), q.n, k * q.hv);
      const y = eaves + q.h;
      const [wide, deep] = [(2 * q.hu) / D.blankTile, (2 * q.hv) / D.blankTile];
      const light = [0.85, 0.85, 1, 1] as const;
      panel(at(-1, 1), at(1, 1), eaves, y, 'dormer', 0, Math.max(2, Math.round((2 * q.hu) / D.attic.bay)), 0, 1, light, [1, 1, 1]);
      panel(at(1, 1), at(1, -1), eaves, y, blank, 0, deep, 0, q.h / D.blankTile, light);
      panel(at(1, -1), at(-1, -1), eaves, y, blank, 0, wide, 0, q.h / D.blankTile, light);
      panel(at(-1, -1), at(-1, 1), eaves, y, blank, 0, deep, 0, q.h / D.blankTile, light);
      // A hipped roof of slate.
      const k = 1 - q.hv / q.hu;
      const [r0, r1] = [world(at(-k, 0), y + D.attic.roof), world(at(k, 0), y + D.attic.roof)];
      const c = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([i, j]) => world(at(i, j), y));
      const t: V3 = [0.9, 0.9, 0.9];
      const [m, e] = [(2 * q.hu) / 3, (2 * q.hv) / 3];
      b.addQuad(c[0]!, c[1]!, r1, r0, t, t, t, t, tex('roof_slate', [[0, 0], [m, 0], [m - e / 2, 0.8], [e / 2, 0.8]]));
      b.addQuad(c[2]!, c[3]!, r0, r1, t, t, t, t, tex('roof_slate', [[0, 0], [m, 0], [m - e / 2, 0.8], [e / 2, 0.8]]));
      b.addTri(c[1]!, c[2]!, r1, t, t, t, tex('roof_slate', [[0, 0], [e, 0], [e / 2, 0.8]]));
      b.addTri(c[3]!, c[0]!, r0, t, t, t, tex('roof_slate', [[0, 0], [e, 0], [e / 2, 0.8]]));
    }
    const onStreet = outerWalls.filter((w) => w.street && !w.hidden && !w.sunk && w.cover < 1);
    const T = D.turret;
    const domed = s.family !== 'glass' && s.family !== 'concrete' && eaves >= T.high && hash01(p.id, 74) < T.chance[onStreet.some((w) => T.streets.includes(w.street!.name)) ? 0 : 1]!;
    const dome = domed ? turret(onStreet, p.outer, p.holes, (q) => !ctx.solid(q, p, eaves + 1)) : null;
    if (dome) {
      const ring = (r: number): Pt[] => Array.from({ length: T.sides }, (_, i) => [dome[0] + Math.cos(((i + 0.5) / T.sides) * Math.PI * 2) * r, dome[1] + Math.sin(((i + 0.5) / T.sides) * Math.PI * 2) * r]);
      // Its wall, a window to a side; then lead, swelling out over it, in to the shoulder and up to a point.
      const y = eaves + T.drum;
      const lead: V3 = hash01(p.id, 75) < 0.5 ? [0.62, 0.86, 0.76] : [0.9, 0.9, 0.95];
      const rows = [[T.r * 1.1, 0], [T.r * 0.82, 0.55], [0, 1]] as const;
      const wall = ring(T.r);
      for (let i = 0; i < T.sides; i++) {
        const j = (i + 1) % T.sides;
        panel(wall[i]!, wall[j]!, eaves, y, 'dormer', 40 + i, 41 + i, 0, 1, [0.8, 0.8, 1, 1], [1, 1, 1]);
        for (let k = 0; k + 1 < rows.length; k++) {
          const [lo, hi] = [ring(rows[k]![0]), ring(rows[k + 1]![0])];
          const [y0, y1] = [y + rows[k]![1] * T.dome, y + rows[k + 1]![1] * T.dome];
          const uv = tex('roof_lead', [[0, k / 2], [0.4, k / 2], [0.4, (k + 1) / 2], [0, (k + 1) / 2]]);
          if (k + 2 < rows.length) b.addQuad(world(lo[i]!, y0), world(lo[j]!, y0), world(hi[j]!, y1), world(hi[i]!, y1), lead, lead, lead, lead, uv);
          else b.addTri(world(lo[i]!, y0), world(lo[j]!, y0), world(dome, y1), lead, lead, lead, { ...uv, uv: [[0, 0.5], [0.4, 0.5], [0.2, 1]] });
        }
      }
    }
    for (const q of roofThings(p.outer, p.id, u, long, p.holes)) {
      if (dome && dist(dome, q.c) < T.r + Math.hypot(q.hu, q.hv)) continue;
      if (over.some((o) => dist(o.c, q.c) < Math.hypot(o.hu, o.hv) + Math.hypot(q.hu, q.hv))) continue;
      const tint: V3 = [q.k, q.k, q.k];
      const at = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([i, k]): Pt => add(add(q.c, u, i * q.hu), long, k * q.hv));
      const y = eaves + q.h;
      const ring = signedArea(at) > 0 ? at : at.reverse();
      for (let k = 0; k < 4; k++) panel(ring[k]!, ring[(k + 1) % 4]!, eaves, y, q.side, 0, Math.max(0.3, dist(ring[k]!, ring[(k + 1) % 4]!) / 2.5), 0, q.h / 2.4, [0.7, 0.7, 1, 1], tint);
      b.addQuad(world(ring[0]!, y), world(ring[1]!, y), world(ring[2]!, y), world(ring[3]!, y), tint, tint, tint, tint, tex(q.top, [[0, 0], [1, 0], [1, 1], [0, 1]], true));
    }
  }
  // --- dormers along mansard fronts ---
  if (shape === 'mansard') {
    let lights = 0;
    for (const w of outerWalls) {
      if (!w.street || w.len < 3.2) continue;
      const n2 = Math.max(1, Math.round(w.len / D.bayWidth / 1.5));
      for (let k = 0; k < n2; k++) {
        const m = add(lerp(w.a, w.c, (k + 0.5) / n2), w.n, -0.22);
        const u: Pt = [-w.n[1], w.n[0]];
        const hw = D.dormer.width / 2;
        const a = add(m, u, -hw);
        const c = add(m, u, hw);
        const y0 = eaves + 0.35;
        const y1 = y0 + D.dormer.height;
        const back = -D.mansard.inset;
        // (A tile's own place along, so that each is lit or not by itself.)
        const nth = lights++ % 100;
        panel(a, c, y0, y1, 'dormer', nth, nth + 1, 0, 1, [0.9, 0.9, 1, 1], [1, 1, 1]);
        panel(add(a, w.n, back), a, y0, y1, 'roof_lead', 0, 0.3, 0, 0.4, [0.75, 0.75, 0.9, 0.9], [1, 1, 1]);
        panel(c, add(c, w.n, back), y0, y1, 'roof_lead', 0, 0.3, 0, 0.4, [0.75, 0.75, 0.9, 0.9], [1, 1, 1]);
        const t2: V3 = [0.85, 0.85, 0.85];
        b.addQuad(world(a, y1), world(c, y1), world(add(c, w.n, back), y1), world(add(a, w.n, back), y1), t2, t2, t2, t2, tex('roof_lead', [[0, 0], [0.4, 0], [0.4, 0.4], [0, 0.4]], true));
      }
    }
  }

  // --- chimneys ---
  const brick = s.family === 'stock' || s.family === 'red' || s.family === 'sooty' || s.family === 'stucco' || s.family === 'painted' || s.family === 'tudor';
  const area = Math.abs(signedArea(p.outer));
  if (brick && grounded && s.storeys >= 3 && s.storeys <= 6 && area > 35 && area < 900 && hash01(p.id, 14) < D.chimney.chance) {
    const candidates = outerWalls.filter((w) => w.len > 4 && w.street === null).sort((x, y) => y.len - x.len || x.a[0] - y.a[0]);
    const count = candidates.length > 1 && hash01(p.id, 15) < 0.5 ? 2 : 1;
    for (const w of candidates.slice(0, count)) {
      const dir: Pt = [-w.n[1], w.n[0]];
      const frontAtA = outerWalls.some((f) => f.street && Math.min(dist(f.a, w.a), dist(f.c, w.a)) < 2);
      const c0 = add(lerp(w.a, w.c, frontAtA ? 0.28 : 0.72), w.n, -(D.chimney.depth / 2 + 0.1));
      const base = shape === 'flat' ? eaves : p.y1 - Math.min(roofH, 1.4);
      const top = p.y1 + D.chimney.height * (0.8 + hash01(p.id, 16) * 0.5);
      const box = (cx: Pt, hw: number, hd: number, y0: number, y1: number, name: string, tint: V3): void => {
        const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]): Pt => add(add(cx, dir, i * hw), w.n, -j * hd));
        for (let k = 0; k < 4; k++) {
          const a = q[k]!;
          const c = q[(k + 1) % 4]!;
          panel(a, c, y0, y1, name, 0, dist(a, c) / D.blankTile, 0, (y1 - y0) / D.blankTile, [D.ao.roofEdge, D.ao.roofEdge, 1, 1], tint);
        }
        b.addQuad(world(q[0]!, y1), world(q[1]!, y1), world(q[2]!, y1), world(q[3]!, y1), tint, tint, tint, tint, tex(name, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]));
      };
      const stack = s.family === 'stucco' || s.family === 'painted' || s.family === 'tudor' ? 'stock_blank' : blank;
      box(c0, D.chimney.width / 2, D.chimney.depth / 2, base, top, stack, [0.85, 0.85, 0.85]);
      for (const k of count === 1 ? [-0.28, 0.28] : [0]) box(add(c0, dir, k * D.chimney.width), count === 1 ? 0.16 : 0.34, 0.16, top, top + D.chimney.pot, 'chimney_pot', [0.8, 0.75, 0.72]);
      stats.chimneys++;
    }
  }

  /** Double-sided painted board on a bracket, square to the wall. */
  function hangingSign(at: Pt, n: Pt, variant: number): void {
    const H = D.hangingSign;
    const a = add(at, n, H.out);
    const c = add(at, n, H.out + H.size);
    const col = variant % 2;
    const row = Math.floor((variant % 4) / 2);
    const name = `hang_${Math.floor(variant / 4)}`;
    const u0 = col * 0.5 + 0.01;
    const v0 = 0.5 - row * 0.5 + 0.01;
    panel(a, c, H.y, H.y + H.size, name, u0, u0 + 0.48, v0, v0 + 0.48, [0.9, 0.9, 1, 1], [1, 1, 1]);
    panel(c, a, H.y, H.y + H.size, name, u0, u0 + 0.48, v0, v0 + 0.48, [0.9, 0.9, 1, 1], [1, 1, 1]);
    panel(at, add(at, n, H.out + H.size), H.y + H.size, H.y + H.size + 0.06, 'trim_dark', 0, 0.2, 0, 0.05, [1, 1, 1, 1], [0.5, 0.5, 0.5]);
    panel(add(at, n, H.out + H.size), at, H.y + H.size, H.y + H.size + 0.06, 'trim_dark', 0, 0.2, 0, 0.05, [1, 1, 1, 1], [0.5, 0.5, 0.5]);
  }
  function awning(a: Pt, c: Pt, n: Pt, y: number, canvas: number): void {
    const a1 = add(lerp(a, c, 0.04), n, 0.02);
    const c1 = add(lerp(a, c, 0.96), n, 0.02);
    const a2 = add(a1, n, D.awning.depth);
    const c2 = add(c1, n, D.awning.depth);
    const y2 = y - D.awning.drop;
    const u = dist(a, c) / 3;
    const plain = canvas > STRIPED;
    const name = plain ? 'awning_0' : `awning_${canvas - 1}`;
    const on: V3 = plain ? dyed(CANVASES[canvas - 1]!.cloth) : [1, 1, 1];
    const off = 0.42;
    if (plain) {
      // Step 376: of one colour: one point of the pale stripe, so that nothing of the other comes in from afar.
      const at = tex(name, [[0.094, 0.1], [0.094, 0.1], [0.094, 0.1], [0.094, 0.1]]);
      const back = scale(on, 0.85);
      const under = scale(on, off);
      const hem = y2 - D.awning.valance;
      b.addQuad(world(a2, y2), world(c2, y2), world(c1, y), world(a1, y), on, on, back, back, at);
      b.addQuad(world(a1, y), world(c1, y), world(c2, y2), world(a2, y2), under, under, under, under, at);
      b.addQuad(world(a2, hem), world(c2, hem), world(c2, y2), world(a2, y2), back, back, on, on, at);
      b.addQuad(world(c2, hem), world(a2, hem), world(a2, y2), world(c2, y2), under, under, under, under, at);
      return;
    }
    b.addQuad(world(a2, y2), world(c2, y2), world(c1, y), world(a1, y), on, on, [0.85, 0.85, 0.85], [0.85, 0.85, 0.85], tex(name, [[0, 0], [u, 0], [u, 0.4], [0, 0.4]]));
    b.addQuad(world(a1, y), world(c1, y), world(c2, y2), world(a2, y2), [off, off, off], [off, off, off], [off, off, off], [off, off, off], tex(name, [[0, 0.4], [u, 0.4], [u, 0], [0, 0]]));
    panel(a2, c2, y2 - D.awning.valance, y2, name, 0, u, 0, 0.1, [0.9, 0.9, 1, 1], on);
    panel(c2, a2, y2 - D.awning.valance, y2, name, 0, u, 0, 0.1, [off, off, off, off], on);
  }
}

// ---------------------------------------------------------------------------
// Roof shapes
// ---------------------------------------------------------------------------

const isConvex = (r: readonly Pt[]): boolean =>
  r.every((a, i) => {
    const c = r[(i + 1) % r.length]!;
    const d = r[(i + 2) % r.length]!;
    return (c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0]) > 0;
  });

function roofShape(p: Prism, s: Style): RoofShape {
  const r = p.outer;
  const h = p.y1 - p.y0;
  const simple = p.holes.length === 0 && isConvex(r);
  if (!simple || (p.y1 < 5 && p.tags['roof:shape'] === undefined)) return 'flat';
  const quad = r.length === 4;
  const tagged = p.tags['roof:shape'];
  const canMansard = r.length <= 8 && inset(r, D.mansard.inset) !== null && h > 7;
  switch (tagged) {
    case 'gabled':
    case 'saltbox':
      return quad ? 'gable' : 'flat';
    case 'hipped':
      return quad ? 'hip' : 'pyramid';
    case 'skillion':
      return quad ? 'skillion' : 'flat';
    case 'pyramidal':
    case 'dome':
    case 'onion':
      return 'pyramid';
    case 'gambrel':
    case 'mansard':
    case 'quadruple_saltbox':
      return canMansard ? 'mansard' : quad ? 'gable' : 'flat';
    case undefined:
      break;
    default:
      return 'flat';
  }
  if (s.family === 'glass' || s.family === 'concrete' || s.family === 'portland' || s.storeys > D.slopeMaxStoreys || s.storeys < 3 || p.y0 > 0.5) return 'flat';
  const area = Math.abs(signedArea(r));
  const pickH = hash01(p.id, 17);
  if (canMansard && s.storeys >= 4 && area < 700 && pickH < D.inferredMansard) return 'mansard';
  if (quad && area > 35 && area < D.gableMaxArea && pickH > 1 - D.inferredGable) return hash01(p.id, 18) < 0.7 ? 'gable' : 'hip';
  return 'flat';
}

function slopeHeight(p: Prism, shape: RoofShape): number {
  if (shape === 'flat') return 0;
  if (shape === 'mansard') return D.mansard.height;
  const r = p.outer;
  const sides = r.map((a, i) => dist(a, r[(i + 1) % r.length]!));
  const span = Math.min(...sides.slice(0, 4));
  const pitched = (span / 2) * D.gable.pitch * (shape === 'pyramid' ? 1.3 : 1);
  return Math.min(pitched, D.gable.maxHeight * (shape === 'pyramid' ? 1.6 : 1), (p.y1 - p.y0) * 0.4);
}

/** Convex ring moved inwards by d, or null if it collapses. */
function inset(r: readonly Pt[], d: number): Pt[] | null {
  const n = r.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n]!;
    const v = r[i]!;
    const c = r[(i + 1) % n]!;
    const n1 = outward(a, v);
    const n2 = outward(v, c);
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    if (k < 0.35) return null; // needle corner
    out.push([v[0] - ((n1[0] + n2[0]) * d) / k, v[1] - ((n1[1] + n2[1]) * d) / k]);
  }
  for (let i = 0; i < n; i++) {
    const a = r[i]!;
    const c = r[(i + 1) % n]!;
    const a2 = out[i]!;
    const c2 = out[(i + 1) % n]!;
    // Every edge must keep its direction and a useful length.
    if ((c[0] - a[0]) * (c2[0] - a2[0]) + (c[1] - a[1]) * (c2[1] - a2[1]) <= 0 || dist(a2, c2) < 0.6) return null;
  }
  return out;
}

function emitSlopedRoof(
  p: Prism,
  shape: RoofShape,
  eaves: number,
  s: Style,
  hash: number,
  b: MeshBuilder,
  blank: string,
  flatRoof: (poly: { outer: Pt[]; holes: Pt[][] }, y: number) => void,
): void {
  const r = p.outer;
  const n = r.length;
  const top = p.y1;
  const cover = hash01(p.id, 19) < 0.78 ? 'roof_slate' : 'roof_clay';
  const low: V3 = [0.8, 0.8, 0.8];
  const high: V3 = [1, 1, 1];
  const layer = tileLayer(cover);
  const T = 3;

  /** Slope quad/triangle above the eave a->c; upper points are above c, then a. */
  const slope = (a: Pt, c: Pt, upper: readonly { p: Pt; y: number }[]): void => {
    const len = dist(a, c) || 1;
    const dir: Pt = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const along = (q: Pt): number => ((q[0] - a[0]) * dir[0] + (q[1] - a[1]) * dir[1]) / T;
    const up = (q: Pt, y: number): number => Math.hypot((q[0] - a[0]) * dir[1] - (q[1] - a[1]) * dir[0], y - eaves) / T;
    const u0 = upper[0]!;
    if (upper.length === 1) {
      b.addTri(world(a, eaves), world(c, eaves), world(u0.p, u0.y), low, low, high, { layer, hash, uv: [[0, 0], [len / T, 0], [along(u0.p), up(u0.p, u0.y)]] });
      return;
    }
    const u1 = upper[1]!;
    b.addQuad(world(a, eaves), world(c, eaves), world(u0.p, u0.y), world(u1.p, u1.y), low, low, high, high, {
      layer,
      hash,
      uv: [[0, 0], [len / T, 0], [along(u0.p), up(u0.p, u0.y)], [along(u1.p), up(u1.p, u1.y)]],
    });
  };
  /** Wall-textured triangle closing a gable end. */
  const gableEnd = (a: Pt, c: Pt, apex: Pt, y: number): void => {
    const len = dist(a, c) / D.blankTile;
    const tint = scale(s.tint, 0.95);
    b.addTri(world(a, eaves), world(c, eaves), world(apex, y), tint, tint, s.tint, { layer: tileLayer(blank), hash, uv: [[0, 0], [len, 0], [len / 2, (y - eaves) / D.blankTile]] });
  };

  if (shape === 'mansard') {
    const inner = inset(r, D.mansard.inset)!;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      slope(r[i]!, r[j]!, [{ p: inner[j]!, y: top }, { p: inner[i]!, y: top }]);
    }
    flatRoof({ outer: inner, holes: [] }, top);
    return;
  }
  if (shape === 'pyramid') {
    const c = centroid(r);
    for (let i = 0; i < n; i++) slope(r[i]!, r[(i + 1) % n]!, [{ p: c, y: top }]);
    return;
  }
  // Quads: order the corners so q0->q1 is a long side.
  const q = dist(r[0]!, r[1]!) + dist(r[2]!, r[3]!) >= dist(r[1]!, r[2]!) + dist(r[3]!, r[0]!) ? [...r] : [r[1]!, r[2]!, r[3]!, r[0]!];
  const [q0, q1, q2, q3] = q as [Pt, Pt, Pt, Pt];
  if (shape === 'skillion') {
    slope(q0, q1, [{ p: q2, y: top }, { p: q3, y: top }]);
    gableEnd(q1, q2, q2, top);
    gableEnd(q3, q0, q3, top);
    const tint = s.tint;
    const len = dist(q2, q3) / D.blankTile;
    b.addQuad(world(q2, eaves), world(q3, eaves), world(q3, top), world(q2, top), tint, tint, tint, tint, {
      layer: tileLayer(blank),
      hash,
      uv: [[0, 0], [len, 0], [len, (top - eaves) / D.blankTile], [0, (top - eaves) / D.blankTile]],
    });
    return;
  }
  const back = shape === 'hip' ? Math.min(0.42, dist(q1, q2) / 2 / Math.max(dist(q0, q1), 0.1)) : 0;
  const e1 = lerp(q1, q2, 0.5);
  const e0 = lerp(q3, q0, 0.5);
  const r0 = lerp(e0, e1, back);
  const r1 = lerp(e1, e0, back);
  slope(q0, q1, [{ p: r1, y: top }, { p: r0, y: top }]);
  slope(q2, q3, [{ p: r0, y: top }, { p: r1, y: top }]);
  if (shape === 'hip') {
    slope(q1, q2, [{ p: r1, y: top }]);
    slope(q3, q0, [{ p: r0, y: top }]);
  } else {
    gableEnd(q1, q2, r1, top);
    gableEnd(q3, q0, r0, top);
  }
}

// ---------------------------------------------------------------------------
// Centre Point
// ---------------------------------------------------------------------------

/**
 * Low-poly stand-in for the tower: slab on splayed legs over a recessed glass lobby, a precast honeycomb
 * from top to bottom, and a dark crown with its name. Goes in its own mesh so it can show through the haze.
 */
export function emitCentrePoint(p: Prism, b: MeshBuilder): void {
  const C = LONDON.centrePoint;
  const ring = hull(p.outer);
  const c = centroid(ring);
  const shrink = (k: number): Pt[] => ring.map((q) => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]);
  const core = shrink(C.core);
  const top = p.y1;
  const crown = top - C.crown;
  const hash = 0.31;
  const loop = (r: readonly Pt[], y0: number, y1: number, name: string, uPer: number, v1: number, lo: V3, hi: V3, windows = false, whole = false): void => {
    r.forEach((a, i) => {
      const d = r[(i + 1) % r.length]!;
      const len = dist(a, d);
      const u = whole ? 1 : Math.max(0.5, Math.round((len / uPer) * 2) / 2);
      b.addQuad(world(a, y0), world(d, y0), world(d, y1), world(a, y1), lo, lo, hi, hi, { layer: tileLayer(name), hash, windows, uv: [[0, 0], [u, 0], [u, v1], [0, v1]] });
    });
  };
  const white: V3 = [1, 1, 1];
  loop(core, 0, C.podium, 'glass_ground', 5.4, 1, [0.5, 0.5, 0.5], [0.7, 0.7, 0.7], true);
  // Two bands so the warp on 100 m quads stays calm.
  const storeys = Math.round((crown - C.podium) / 3.2);
  const bands = 6;
  for (let k = 0; k < bands; k++) {
    const y0 = C.podium + ((crown - C.podium) * k) / bands;
    const y1 = C.podium + ((crown - C.podium) * (k + 1)) / bands;
    const v0 = (storeys * k) / bands / 2;
    const v1 = (storeys * (k + 1)) / bands / 2;
    ring.forEach((a, i) => {
      const d = ring[(i + 1) % ring.length]!;
      const u = Math.max(0.5, Math.round((dist(a, d) / 5) * 2) / 2);
      const lo: V3 = k === 0 ? [0.75, 0.75, 0.75] : white;
      b.addQuad(world(a, y0), world(d, y0), world(d, y1), world(a, y1), lo, lo, white, white, { layer: tileLayer('concrete_b'), hash, windows: true, uv: [[0, v0], [u, v0], [u, v1], [0, v1]] });
    });
  }
  loop(shrink(0.97), crown, top, 'sign_tower', 1, 1, white, white, false, true);
  const dark: V3 = [0.35, 0.35, 0.35];
  const roof: V3 = [0.8, 0.8, 0.8];
  const flat = (r: readonly Pt[], y: number, up: boolean, color: V3): void =>
    triangulate({ outer: [...r], holes: [] }, (q, s, t) =>
      up
        ? b.addTri(world(q, y), world(s, y), world(t, y), color, color, color, { layer: tileLayer('roof_gravel'), uv: [[0, 0], [1, 0], [1, 1]], flat: true })
        : b.addTri(world(q, y), world(t, y), world(s, y), color, color, color, { layer: tileLayer('trim_dark'), uv: [[0, 0], [1, 0], [1, 1]], flat: true }),
    );
  flat(ring, crown, true, roof);
  flat(shrink(0.97), top, true, roof);
  flat(ring, C.podium, false, dark);
  // Splayed legs: wide at the top, narrow at the pavement.
  ring.forEach((a, i) => {
    const d = ring[(i + 1) % ring.length]!;
    const len = dist(a, d);
    const count = Math.max(1, Math.round(len / 7));
    const n = outward(a, d);
    const dir: Pt = [-n[1], n[0]];
    for (let k = 0; k < count; k++) {
      const m = add(lerp(a, d, (k + 0.5) / count), n, -0.6);
      const corner = (w: number, depth: number): Pt[] => [add(add(m, dir, -w), n, depth), add(add(m, dir, w), n, depth), add(add(m, dir, w), n, -depth), add(add(m, dir, -w), n, -depth)];
      const lo = corner(0.45, 0.4);
      const hi = corner(1.5, 0.55);
      for (let e = 0; e < 4; e++) {
        const f = (e + 1) % 4;
        b.addQuad(world(lo[e]!, 0), world(lo[f]!, 0), world(hi[f]!, C.podium), world(hi[e]!, C.podium), [0.7, 0.7, 0.7], [0.7, 0.7, 0.7], [0.6, 0.6, 0.6], [0.6, 0.6, 0.6], { layer: tileLayer('concrete_blank'), uv: [[0, 0], [0.3, 0], [0.3, 1.5], [0, 1.5]] });
      }
    }
  });
}

/** Counter-clockwise convex hull, with slivers dropped. */
function hull(points: readonly Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly Pt[]): Pt[] => {
    const out: Pt[] = [];
    for (const q of list) {
      while (out.length >= 2 && (out[out.length - 1]![0] - out[out.length - 2]![0]) * (q[1] - out[out.length - 2]![1]) - (out[out.length - 1]![1] - out[out.length - 2]![1]) * (q[0] - out[out.length - 2]![0]) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  const ring = [...half(p), ...half([...p].reverse())];
  return ring.filter((q, i) => dist(q, ring[(i + 1) % ring.length]!) > 2.2 || ring.length <= 4);
}

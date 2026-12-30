import { foretold, foretoldInParts, type Rest } from '../core/foretold';
import { giveBack } from '../core/giveBack';
import type { Cut } from './cutOut';
import { HEAPS, toSeg } from '../map/backStreets';
import { wiresOver } from '../map/overStreet';
import { cleanerSpots, cleanersAt, cleanerwear } from './cleaners';
import { lettingsOn } from '../map/lettings';
import { StreetNames } from '../map/streetNames';
import { PLATES, paintPlates } from './streetPlate';
import { face } from './props';
import { buildLettings } from './lettings';
import { farFade } from './pieceForms';
import { browsersAt, browserwear } from './browsers';
import { crewOf, workwear } from './crew';
import { drinkersAt, drinkerwear } from './drinkers';
import { buskersAt } from './buskers';
import { sweeperSpots, sweepersAt, sweeperwear } from './sweepers';
import { buildHouseFlags } from './houseFlags';
import { buildScaffolds } from './scaffold';
import { buildCurtains } from './lightCurtain';
import { buildStrings } from './strings';
import * as THREE from 'three';
import { BROWSERS, BUSKERS, CLEANERS, DRINKERS, DROPS, DISSOLVE, GFX, SCAFFOLD, SWEEPERS, STREET_NAMES } from '../config';
import { TOUCH } from '../core/device';
import { lampLitAll } from '../render/lampMap';
import { quadrantChains } from '../gfx/arc';
import { quadrant } from '../gfx/quadrants';
import { boxDistance, formAt } from '../gfx/form';
import { farFace, PROUD } from './farFaces';
import { ceilings } from '../map/passageLights';
import { type Underside, undersidesOf } from '../map/undersides';
import { buildLoggias, rowsOf } from './loggia';
import { buildSoffits } from './soffit';
import { type Pier, piersOf } from './underpin';
import { type SteepleAt, steepleAt } from './steeple';
import { raiseLinings, covered, linedEnds, type Lining, stoodBefore } from './lining';
import { type Lone, atCorner, loneWalls, onLone } from './lone';
import { backsOnto, buriedIn, carriesOn, coveredBy, endHidden, endsAt, joined, lapped, pinched, raisedTop, roofBefore, roofStays, shutIn, stepAlone } from './party';
import { WALLS } from './stretch';
import { gfxState } from '../gfx/weight';
import { Rng } from '../core/rng';
import { dissolvable, dissolveTime, dissolveWhole, setDissolve } from '../render/dissolve';
import { ShopUnits } from '../map/shopUnits';
import { CANVASES, STRIPED } from '../map/canvases';
import { type ShopTypeId, shopType } from '../map/shops';
import { signOf } from '../map/signs';
import { isArcade } from '../map/venues';
import { TILES, tileLayer, UV_UNITS } from '../map/tiles';
import type { CollisionData, NavData, NavProp, NavShop, NavVenue } from '../map/types';
import { Awake, type Curve, type FrontDone, type FrontJob, hands, late } from './frontJob';
import { Kit, type Vent, wallFrame } from './kit';
import type { MergeTo } from './merge';
import { Keepers, type Standing } from './keepers';
import { type Boarded, namesWhere, parade, runAt, seenLengths } from './parade';
import { readShop } from './readShop';
import { STANDS, clearDoor } from '../map/tables';
import { hash01 } from '../map/geom2d';
import { SHOWS, oldCanopy, runOf } from './playhouse';
import { tableShare, tradeShare } from './dining';
import { coloursOf } from './foyer';
import { benches, terrace } from './terrace';
import { backAt, behindGlass, pastEnd, bareEnd, chimneySeats, goesOff, leftHanging, overIt, midDepth, clearOf, type AtCorner, cornerDepth, cornerJoin, faceReach, indoorReach, hallOf, returnReach, roomDepth, ROOM_END, roomLeft, roomPinch, roomShare, roomsMeet, wallWithin, sharedBehind, wallBehind, windowRoom, behindWindow, nearerTo, hallDepth, hallOver } from './rooms';
import { Sides, past, put } from './sides';
import { elected } from './elected';
import { GROUND, KERB } from '../map/frontGrid';
import { isPost, seenFrom, spansBehind, spansRaised } from './behind';
import { besideOver, inRing, overhead, spansOver } from './over';
import { isShut, leaving } from './shutter';
import { mateOf, splayOf, tallSplays } from './splay';
import { stacksOf, type P as Corner } from './stacks';
import { SignBook } from './signBook';
import type { WindowStyle } from './facade';
import { DEPTH as OFFICE_BAY, type Office, officeOf } from './office';
import { inYard } from './paintedYard';
import { buildYardLights } from './yardLights';
import { plateOf } from './plateGlass';
import { goodsFor, PW, type Past, type ShopSpec } from './shops';
import { paintSign } from './signPaint';
import { shopLights } from './spill';
import { RETURN } from './front';
import { grandOf, grandWindow } from './grand';
import { across, cutsOf, sheetOf, standsIn, Waiting } from './oldWalls';
import { type Building, building, landmark, panel } from './slice';
import { flowerBeds } from './beds';
import { buildLandmarks, buildSteeple } from './landmarks';
import { LateHall } from './lateHall';
import { playAreas } from './play';
import { statues } from './statue';
import { buildSites, siteCrew } from './site';
import { Freight } from './freight';
import { free, spend } from './slim';
import { buildPieces, type Piece, pickSignatures, showPieces, type Sig, signed, standIns, tickSignatures } from './signature';

/**
 * Every other street front, built in the same detail as the studied stretch as the camera comes near, and handed back to the
 * bake as it goes. What each front is (brick or stone, which shop, what it is called) is read off the bake itself, so the
 * names stay the ones the map already has.
 */
type XZ = readonly [number, number];
interface Front {
  id: number;
  a: XZ;
  b: XZ;
  h: number;
  length: number;
  seed: number;
  /** The same for every front of one building. */
  house: number;
  cell: string;
  inv: THREE.Matrix4;
  frame: THREE.Matrix4;
  /** A one-storey shop unit with nothing on it: rebuilt as the shop alone. */
  podium: boolean;
  /** No other front starts or ends within reach of this one's start / end. */
  free: [boolean, boolean];
  /** How far out the street was found (99: found by its shop tiles instead). */
  road: number;
  /** The back of a party wall: a twin facing the other way is the front (FB-1209); or one behind another (`buriedIn`), or inside a block (`Sides.blocked`). Never built. */
  party: boolean;
  spec?: Building | null;
  /** GFX-MAP: a wall that faces no street but is seen from one (`sides.ts`): rebuilt without a shop or a door. */
  side?: boolean;
  /** Step 136: a short wall at a corner, built as a slice of `mate` (`splay.ts`). It is a `side` too: no shop of its own. */
  splay?: boolean;
  /** Step 261: over the mouth of a passage: nothing of it below this (m over the pavement; `over.ts`). A `splay` too. */
  over?: number;
  /** Step 470: what is under `over` is the roof of a lower house (`behind.ts`), or nothing (step 501). */
  roofed?: boolean | 'air';
  mate?: Front;
  /** Step 305: a building of one low storey with no shop (`outhouse.ts`). A `side` and a `podium` too. */
  low?: true;
  /** GFX-MAP: how far through the building to its next wall (m), and the front on that face, which may want half (`rooms.ts`). */
  behind: number;
  far?: Front;
  /** What the bake says it is, before the room is fitted (`specOf`). */
  raw?: Building | null;
  /** Step 751: the wall it is a piece of. */
  whole?: readonly [XZ, XZ];
  /** GFX-MAP: the front whose room this one's meets round a corner, at its start / end (`roomsMeet`). */
  round?: [Front | null, Front | null];
  /** Its spec has had its landmark and its corners seen to. */
  fit?: boolean;
  /** A landmark (LDN-SIGNATURE). */
  sig?: Sig;
  /** GFX-CIRCUS: built by hand instead (in world space); the old face is taken over as for any front. */
  custom?: { curve: Curve | null };
  /** GFX-FRONTS: the part of its cell it is built into. */
  block?: Block;
}
/**
 * GFX-FRONTS: a part of a cell, `GFX.fronts.block` m square: its fronts in full (`group`) and in a lighter form (`lite`),
 * one of which is on show. The cell still comes and goes as one; only the form changes block by block.
 */
interface Block {
  kit: Kit | null;
  /**
   * GFX-MAP: its fronts are built by a worker (`frontJob.ts`): what is to be sent, whether it has been, and what came back.
   * `kit` is then only what must be made on this thread: a landmark's own parts.
   */
  away: boolean;
  parts: FrontJob['fronts'][number][];
  curves: Curve[];
  done: FrontDone | null;
  group: THREE.Group | null;
  lite: THREE.Group | null;
  /** Who is in its shops. */
  people: Standing[];
  /** Step 439: where its kitchens blow out. */
  vents: readonly Vent[];
  form: 'full' | 'lite';
  /** When the form last changed (town clock, s). */
  turned: number;
  /** The ground its fronts stand on: min x, min z, max x, max z. */
  box: [number, number, number, number];
}
/** An arcade's boards, as its far front has them (`scripts/lib/atlas.ts`). */
const ARCADE_LOOK = { paint: 0x3a2416, ink: 0xe6c172 } as const;

/** Has a shop's room behind its glass. */
const roomy = (b: Building, f: Front): boolean => !f.custom && !f.splay && b.shop.id !== 'side' && !(b.shop.goods === 'none' && b.shop.id === 'house');
interface Cell {
  key: string;
  fronts: Front[];
  state: 'idle' | 'building' | 'ready';
  next: number;
  /** How many of its blocks have been put together (one a frame: `assemble`). */
  built: number;
  /** Its blocks that a worker builds have been sent. */
  sent: boolean;
  blocks: Block[];
  hidden: Map<THREE.Mesh, number[]>;
  /** Old triangles this cell has taken over. */
  claimed: number[];
  /** Of those, the ones that lean on another cell's fronts too, by that cell: they come back if it goes. */
  deps: Map<string, number[]>;
  far: number;
  /** When it began to dissolve in (town clock, s). */
  born: number;
}

/** What `layOut` finds. */
interface Laid {
  fronts: Front[];
  frontGrid: Map<string, number[]>;
  cells: Map<string, Cell>;
  lone: Map<string, Lone[]>;
  curveEnds: XZ[];
}
/** Where a front's own frame is, off its ends: x along it, z out to the street; and back into it from the map, from the ground up. */
const framesOf = (a: XZ, b: XZ): Pick<Front, 'frame' | 'inv'> => ({ frame: wallFrame(a, b, 0.14).frame, inv: wallFrame(a, b, 0).frame.invert() });
const FRAMES: Rest<Laid> = { without: new Set(['frame', 'inv']), again: ({ fronts }) => fronts.forEach((f) => Object.assign(f, framesOf(f.a, f.b))) };

const CELL = 48;
/** MOBILE: the full form is never drawn, so never made. */
const ONLY_LITE = GFX.fronts.lite < 0;
const NEAR = GFX.fronts.near;
const FAR = GFX.fronts.far;
/** How far past the barriers street faces are rebuilt (FB-1209: Oxford Circus is 26 m from the west edge). */
const MARGIN = 30;
/** What building streets may take of a frame (ms): while there is a gap close to the camera, and otherwise (step 636: at 120 frames a second there are 8 to a frame). */
const BUDGET_MS = [5, 1.2] as const;
/** Nearer than this (m, to a cell's middle) an unbuilt cell is a gap. */
const GAP = GFX.fronts.gap;
/** How far from its front a slab reaches (m; `inSlab`). */
const SLAB = 4.6;
const numbers = (g: THREE.Group): THREE.BufferGeometry[] => g.children.map((o) => (o as THREE.Mesh).geometry);
/** Cells whose middle is further than this cast no shadow and get no contact shading. */
const SHADOWS = 68;
const SHADED = 62;

const family = (layer: number): string | null => {
  const t = TILES[layer];
  const m = t ? /^([a-z]+)_(a|b|blank|ground)$/.exec(t) : null;
  return m ? m[1]! : null;
};

/** Linings, how high each is, and what goes on from it. */
type Behind = readonly { l: Lining; top: number; by: readonly { l: Lining; top: number }[] }[];

/** The baked triangles, by where they are: what a front was, and what to hide while it is rebuilt. */
class Old {
  readonly meshes: THREE.Mesh[] = [];
  readonly orig: Uint32Array[] = [];
  private readonly off: Uint16Array[] = [];
  private readonly dirty = new Set<number>();
  readonly grid = new Map<string, number[]>();
  /** Per triangle: mesh, first index, centroid, layer, v, colour. */
  tri: { m: Uint32Array; i: Uint32Array; c: Float32Array; layer: Uint16Array; v: Float32Array; col: Float32Array; ys: Float32Array };

  constructor(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.geometry.getAttribute('aTile')) {
        this.meshes.push(o);
        // FB-1210-1: a copy of what a cell takes over dissolves out as the new fronts dissolve in.
        if (!Array.isArray(o.material)) dissolvable(o.material);
      }
    });
    let n = 0;
    for (const m of this.meshes) {
      const g = m.geometry as THREE.BufferGeometry;
      const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: g.getAttribute('position').count }, (_, i) => i);
      this.orig.push(idx);
      this.off.push(new Uint16Array(idx.length / 3));
      n += idx.length / 3;
    }
    this.tri = { m: new Uint32Array(n), i: new Uint32Array(n), c: new Float32Array(n * 3), layer: new Uint16Array(n), v: new Float32Array(n), col: new Float32Array(n * 3), ys: new Float32Array(n * 2) };
    const p = new THREE.Vector3();
    let t = 0;
    this.meshes.forEach((m, mi) => {
      const g = m.geometry as THREE.BufferGeometry;
      const pos = g.getAttribute('position');
      const tile = g.getAttribute('aTile');
      const uv = g.getAttribute('uv');
      const col = g.getAttribute('color');
      const idx = this.orig[mi]!;
      for (let k = 0; k < idx.length; k += 3, t++) {
        let cx = 0;
        let cy = 0;
        let cz = 0;
        let lo = Infinity;
        let hi = -Infinity;
        let v = 0;
        for (let q = 0; q < 3; q++) {
          p.fromBufferAttribute(pos, idx[k + q]!).applyMatrix4(m.matrixWorld);
          cx += p.x / 3;
          cy += p.y / 3;
          cz += p.z / 3;
          lo = Math.min(lo, p.y);
          hi = Math.max(hi, p.y);
          if (uv) v += uv.getY(idx[k + q]!) / 3;
        }
        this.tri.m[t] = mi;
        this.tri.i[t] = k;
        this.tri.c.set([cx, cy, cz], t * 3);
        this.tri.layer[t] = tile.getX(idx[k]!);
        this.tri.v[t] = v / 256;
        this.tri.ys[t * 2] = lo;
        this.tri.ys[t * 2 + 1] = hi;
        if (col) this.tri.col.set([col.getX(idx[k]!), col.getY(idx[k]!), col.getZ(idx[k]!)], t * 3);
        const key = `${Math.floor(cx / 8)},${Math.floor(cz / 8)}`;
        const list = this.grid.get(key);
        if (list) list.push(t);
        else this.grid.set(key, [t]);
      }
    });
  }

  /** Step 241: put these sheets (four corners each, from the bottom left as seen) into the meshes they lie on, as if they had been baked: no draw of their own. */
  lay(sheets: readonly { mesh: number; at: readonly THREE.Vector3[]; n: THREE.Vector3; tile: number; hash: number; u: number; v: number; color: readonly number[] }[]): void {
    const p = new THREE.Vector3();
    this.grow(sheets.map((s) => {
      const back = this.meshes[s.mesh]!.matrixWorld.clone().invert();
      const add: Record<string, (q: number) => number[]> = {
        position: (q) => p.copy(s.at[q]!).applyMatrix4(back).toArray(),
        normal: () => s.n.toArray(),
        uv: (q) => [q === 1 || q === 2 ? s.u * UV_UNITS : 0, q > 1 ? s.v * UV_UNITS : 0],
        aTile: () => [s.tile, s.hash, 0, 0],
        color: () => [...s.color, 1],
      };
      return { mesh: s.mesh, at: s.at, tile: s.tile, v: [s.v / 3, (s.v * 2) / 3] as const, color: s.color, value: (name: string, q: number) => add[name]?.(q) ?? [] };
    }));
  }

  /** Step 359: these sheets (one triangle of each) cut upright at so many metres from their first edge, for good. */
  cut(list: readonly { t: number; at: readonly number[] }[]): void {
    const gone = new Map<THREE.Mesh, number[]>();
    const dead = new Set<number>();
    const more: Parameters<Old['grow']>[0][number][] = [];
    for (const { t, at } of list) {
      const wall = this.upright(t);
      if (!wall) continue;
      const mi = this.tri.m[t]!;
      const g = this.meshes[mi]!.geometry as THREE.BufferGeometry;
      const pair = [t, this.mate(t)];
      for (const h of pair) dead.add(h);
      gone.set(this.meshes[mi]!, [...(gone.get(this.meshes[mi]!) ?? []), ...pair.map((h) => this.tri.i[h]!)]);
      const ends = [0, ...at.map((m) => m / wall.length), 1];
      for (let i = 0; i + 1 < ends.length; i++) {
        // Corners: up the first edge, down the second, as the sheet goes round.
        const of = [[0, 3, ends[i]!], [1, 2, ends[i]!], [1, 2, ends[i + 1]!], [0, 3, ends[i + 1]!]] as const;
        const value = (name: string, q: number): number[] => {
          const a = g.getAttribute(name);
          const [u, w, f] = of[q]!;
          return Array.from({ length: a.itemSize }, (_, c) => a.getComponent(wall.id[u], c) * (1 - f) + a.getComponent(wall.id[w], c) * f);
        };
        const v = [0, 1, 2, 3].map((q) => (g.getAttribute('uv') ? value('uv', q)[1]! / 256 : 0));
        const color = g.getAttribute('color') ? value('color', 0) : [0, 0, 0];
        more.push({ mesh: mi, at: of.map(([u, w, f]) => wall.at[u].clone().lerp(wall.at[w], f)), tile: this.tri.layer[t]!, v: [(v[0]! + v[1]! + v[2]!) / 3, (v[0]! + v[2]! + v[3]!) / 3], color, value });
      }
    }
    this.hide(gone, true);
    for (const [key, l] of this.grid) if (l.some((t) => dead.has(t))) this.grid.set(key, l.filter((t) => !dead.has(t)));
    this.grow(more);
  }

  /** The upright sheet a triangle is half of: its corners up the first edge and down the second, their places in the mesh, and how long it is. */
  upright(t: number): { at: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]; id: [number, number, number, number]; length: number } | null {
    const u = this.mate(t);
    if (u < 0) return null;
    const idx = this.orig[this.tri.m[t]!]!;
    const [one, two] = [this.corners(t), this.corners(u)];
    const all = [one, two].flatMap((l, h) => l.map((v, q) => ({ v, id: idx[this.tri.i[h ? u : t]! + q]! })));
    const c = (sheetOf(one, two) || one).map((v) => all.find((o) => o.v.distanceToSquared(v) < 1e-4)!);
    const flat = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
    if (flat(c[0]!.v, c[1]!.v) > 0.02) c.push(c.shift()!);
    if (flat(c[0]!.v, c[1]!.v) > 0.02 || flat(c[2]!.v, c[3]!.v) > 0.02) return null;
    return { at: c.map((o) => o.v) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], id: c.map((o) => o.id) as [number, number, number, number], length: flat(c[0]!.v, c[3]!.v) };
  }

  /** More sheets in the meshes, four corners each; `value`: what an attribute is at a corner; `v`: how far up its picture each half is. */
  private grow(sheets: readonly { mesh: number; at: readonly THREE.Vector3[]; tile: number; v: readonly [number, number]; color: readonly number[]; value: (name: string, q: number) => number[] }[]): void {
    const by = new Map<number, (typeof sheets)[number][]>();
    for (const s of sheets) by.set(s.mesh, [...(by.get(s.mesh) ?? []), s]);
    const more = { m: [] as number[], i: [] as number[], c: [] as number[], layer: [] as number[], v: [] as number[], col: [] as number[], ys: [] as number[] };
    for (const [mi, list] of by) {
      const mesh = this.meshes[mi]!;
      const g = mesh.geometry as THREE.BufferGeometry;
      const from = g.getAttribute('position').count;
      for (const [name, a] of Object.entries(g.attributes)) {
        const src = a as THREE.BufferAttribute;
        const arr = new (src.array.constructor as new (n: number) => Float32Array)((from + list.length * 4) * a.itemSize);
        const out = new THREE.BufferAttribute(arr, a.itemSize, a.normalized);
        out.gpuType = src.gpuType ?? out.gpuType;
        // (Raw values where they are packed as they are; one of the bake's own is laid out so.)
        if ((a as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) for (let i = 0; i < from; i++) for (let c = 0; c < a.itemSize; c++) out.setComponent(i, c, a.getComponent(i, c));
        else arr.set(src.array as unknown as Float32Array);
        list.forEach((s, j) => {
          for (let q = 0; q < 4; q++) s.value(name, q).slice(0, a.itemSize).forEach((v, c) => out.setComponent(from + j * 4 + q, c, v));
        });
        g.setAttribute(name, out);
      }
      const was = this.orig[mi]!;
      const idx = new Uint32Array(was.length + list.length * 6);
      idx.set(was);
      list.forEach((s, j) => {
        for (const [t, tri] of [[0, 1, 2], [0, 2, 3]].entries()) {
          const k = was.length + j * 6 + t * 3;
          idx.set(tri.map((q) => from + j * 4 + q), k);
          const c = tri.reduce((sum, q) => sum.addScaledVector(s.at[q]!, 1 / 3), new THREE.Vector3());
          const key = `${Math.floor(c.x / 8)},${Math.floor(c.z / 8)}`;
          this.grid.set(key, [...(this.grid.get(key) ?? []), this.tri.m.length + more.m.length]);
          more.m.push(mi);
          more.i.push(k);
          more.c.push(...c.toArray());
          more.layer.push(s.tile);
          more.v.push(s.v[t]!);
          more.col.push(...s.color.slice(0, 3));
          const ys = tri.map((q) => s.at[q]!.y);
          more.ys.push(Math.min(...ys), Math.max(...ys));
        }
      });
      this.orig[mi] = idx;
      const off = new Uint16Array(idx.length / 3);
      off.set(this.off[mi]!);
      this.off[mi] = off;
      this.dirty.add(mi);
    }
    const join = <T extends Uint32Array | Uint16Array | Float32Array>(a: T, b: number[]): T => {
      const out = new (a.constructor as new (n: number) => T)(a.length + b.length);
      out.set(a);
      out.set(b, a.length);
      return out;
    };
    const t = this.tri;
    this.tri = { m: join(t.m, more.m), i: join(t.i, more.i), c: join(t.c, more.c), layer: join(t.layer, more.layer), v: join(t.v, more.v), col: join(t.col, more.col), ys: join(t.ys, more.ys) };
    giveBack(...Object.values(t));
    this.flush();
  }

  /** Step 359: which triangle is the other half of a wall's sheet with this one, or -1; found once. */
  mate(t: number): number {
    if (this.mates.length !== this.tri.m.length) this.mates = new Int32Array(this.tri.m.length).fill(-2);
    if (this.mates[t] === -2) {
      const one = this.corners(t);
      this.mates[t] = [t + 1, t - 1].find((u) => u >= 0 && u < this.tri.m.length && this.tri.m[u] === this.tri.m[t] && sheetOf(one, this.corners(u))) ?? -1;
    }
    return this.mates[t]!;
  }
  private mates = new Int32Array(0);

  /** Step 478: the triangles of the chimney each one is part of (`stacks.ts`). */
  get stacks(): ReadonlyMap<number, readonly number[]> {
    return (this.chimneys ??= foretold('stacks', () => this.stacked()));
  }
  private stacked(): Map<number, readonly number[]> {
    const out = new Map<number, readonly number[]>();
    const pot = TILES.indexOf('chimney_pot');
    const { layer, c } = this.tri;
    for (let t = 0; t < layer.length; t++) {
      if (layer[t] !== pot || out.has(t)) continue;
      const ids: number[] = [];
      this.near(c[t * 3]!, c[t * 3 + 2]!, 2.2, (i) => ids.push(i));
      for (const s of stacksOf(ids.map((i) => ({ pot: layer[i] === pot, at: this.corners(i).map((v): Corner => [v.x, v.y, v.z]) as [Corner, Corner, Corner] })))) {
        if (!s.some((i) => ids[i] === t)) continue;
        // (Two that touch are one.)
        const stack = [...new Set(s.flatMap((i) => out.get(ids[i]!) ?? [ids[i]!]))];
        for (const i of stack) out.set(i, stack);
      }
    }
    return out;
  }
  private chimneys: Map<number, readonly number[]> | null = null;

  corners(t: number): THREE.Vector3[] {
    const mesh = this.meshes[this.tri.m[t]!]!;
    const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
    return [0, 1, 2].map((q) => new THREE.Vector3().fromBufferAttribute(pos, this.orig[this.tri.m[t]!]![this.tri.i[t]! + q]!).applyMatrix4(mesh.matrixWorld));
  }

  /** How far a triangle goes along the ground, at least (m). */
  wide(t: number): number {
    const mesh = this.meshes[this.tri.m[t]!]!;
    const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
    const [a, b, c] = [0, 1, 2].map((q) => this.orig[this.tri.m[t]!]![this.tri.i[t]! + q]!) as [number, number, number];
    const [x, z] = [mesh.matrixWorld.elements[0]!, mesh.matrixWorld.elements[10]!];
    const far = (p: number, q: number): number => Math.hypot((pos.getX(p) - pos.getX(q)) * x, (pos.getZ(p) - pos.getZ(q)) * z);
    return Math.max(far(a, b), far(b, c), far(c, a));
  }

  /** The corners of the sheet a triangle is half of, in turn; its own three if it is none. */
  sheet(t: number): THREE.Vector3[] {
    const u = this.mate(t);
    return (u >= 0 && sheetOf(this.corners(t), this.corners(u))) || this.corners(t);
  }

  private readonly extents = new Map<number, THREE.Box2>();
  /** How far the sheet that triangle t is half of goes, on the ground. */
  extent(t: number): THREE.Box2 {
    let b = this.extents.get(t);
    if (!b) this.extents.set(t, (b = new THREE.Box2().setFromPoints(this.sheet(t).map((v) => new THREE.Vector2(v.x, v.z)))));
    return b;
  }

  /** Triangles whose centre is within r of (x, z). */
  near(x: number, z: number, r: number, visit: (t: number) => void): void {
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (const t of this.grid.get(`${i},${j}`) ?? []) visit(t);
  }

  /** Step 308: the old walls that linings stand in for (`by`: with what goes on from each: another, or a front), gone for good. */
  clear(linings: () => Behind): void {
    const gone = foretold('cleared', () => this.behind(linings()));
    this.hide(new Map([...gone].map(([mi, tris]) => [this.meshes[mi]!, tris])), true);
    this.flush();
  }
  /** Which those are, mesh by mesh. */
  private behind(linings: Behind): Map<number, number[]> {
    const gone = new Map<number, number[]>();
    const seen = new Set<number>();
    const p = new THREE.Vector3();
    for (const { l, top, by } of linings)
      this.near((l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2, Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) / 2 + 0.5, (t) => {
        if (seen.has(t) || this.tri.ys[t * 2 + 1]! - this.tri.ys[t * 2]! < 0.05) return;
        const mi = this.tri.m[t]!;
        const mesh = this.meshes[mi]!;
        const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
        const at = [0, 1, 2].map((q) => p.fromBufferAttribute(pos, this.orig[mi]![this.tri.i[t]! + q]!).applyMatrix4(mesh.matrixWorld).toArray());
        if (!stoodBefore([{ l, top }, ...by], at)) return;
        seen.add(t);
        gone.set(mi, [...(gone.get(mi) ?? []), this.tri.i[t]!]);
      });
    return gone;
  }

  hide(list: Map<THREE.Mesh, number[]>, on: boolean): void {
    for (const [mesh, tris] of list) {
      const mi = this.meshes.indexOf(mesh);
      const off = this.off[mi]!;
      for (const k of tris) off[k / 3] = Math.max(0, off[k / 3]! + (on ? 1 : -1));
      this.dirty.add(mi);
    }
  }

  /**
   * These triangles as a mesh of their own (FB-1210-1), dissolving `way` (+1 in, -1 out) from `start`: drawn while the
   * originals are hidden, so the bake can fade under or over a rebuilt cell. Null if there are none.
   */
  ghost(list: Map<THREE.Mesh, number[]>, start: number, way: number): THREE.Group | null {
    const g = new THREE.Group();
    for (const [mesh, tris] of list) {
      if (!tris.length || Array.isArray(mesh.material)) continue;
      const src = mesh.geometry as THREE.BufferGeometry;
      const idx = this.orig[this.meshes.indexOf(mesh)]!;
      const remap = new Map<number, number>();
      const index: number[] = [];
      for (const k of tris)
        for (let q = 0; q < 3; q++) {
          const v = idx[k + q]!;
          let r = remap.get(v);
          if (r === undefined) remap.set(v, (r = remap.size));
          index.push(r);
        }
      const geo = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(src.attributes)) {
        // Raw values (UVs are stored as int16): never through getX, which would undo the normalisation.
        const inter = (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
        const from = (inter ? (a as THREE.InterleavedBufferAttribute).data.array : (a as THREE.BufferAttribute).array) as unknown as ArrayLike<number>;
        const stride = inter ? (a as THREE.InterleavedBufferAttribute).data.stride : a.itemSize;
        const off = inter ? (a as THREE.InterleavedBufferAttribute).offset : 0;
        const arr = new (from.constructor as new (n: number) => Float32Array)(remap.size * a.itemSize);
        for (const [v, r] of remap) for (let c = 0; c < a.itemSize; c++) arr[r * a.itemSize + c] = from[v * stride + off + c]!;
        const out = new THREE.BufferAttribute(arr, a.itemSize, a.normalized);
        out.gpuType = (a as THREE.BufferAttribute).gpuType ?? out.gpuType;
        geo.setAttribute(name, out);
      }
      geo.setIndex(index);
      geo.computeBoundingSphere();
      setDissolve(geo, start, way);
      const m = new THREE.Mesh(geo, mesh.material);
      m.matrixAutoUpdate = false;
      m.matrix.copy(mesh.matrixWorld);
      m.castShadow = mesh.castShadow;
      m.receiveShadow = mesh.receiveShadow;
      m.renderOrder = mesh.renderOrder;
      g.add(m);
    }
    return g.children.length ? g : null;
  }

  flush(): void {
    for (const mi of this.dirty) {
      const orig = this.orig[mi]!;
      const off = this.off[mi]!;
      const keep: number[] = [];
      for (let k = 0; k < orig.length; k += 3) if (off[k / 3] === 0) keep.push(orig[k]!, orig[k + 1]!, orig[k + 2]!);
      (this.meshes[mi]!.geometry as THREE.BufferGeometry).setIndex(keep);
    }
    this.dirty.clear();
  }
}

/** How much a wall that faces n looks the way a front does: 1 the same, -1 the opposite. */
const facing = (f: Front, n: THREE.Vector3): number => (n.z * (f.b[0] - f.a[0]) - n.x * (f.b[1] - f.a[1])) / f.length;

/** Step 263: a front over a passage stands in only for what faces its way: the walls that meet it there may have no front of their own. */
const turned = (f: Front, n: THREE.Vector3): boolean => f.over !== undefined && Math.abs(n.y) < 0.5 && facing(f, n) < 0.5;


/** What every lettered fascia is made of, but for its picture. */
const SIGN_LOOK = { roughness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.5, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.1 } as const;

export class Town {
  private fronts: Front[] = [];
  /** Fronts by 8 m square, to ask whether a point is in any of them. */
  private frontGrid = new Map<string, number[]>();
  /** Step 307: old walls that stay, there being nothing else (`lone.ts`), by 8 m square. */
  private lone = new Map<string, Lone[]>();
  /** Per old triangle: the front that took it over, or -1. */
  private claim!: Int32Array;
  /** Per front: rebuilt now (made, in a cell being built or ready). Only these can stand in for old walls. */
  private live!: Uint8Array;
  cells = new Map<string, Cell>();
  private old!: Old;
  private shops!: ShopUnits;
  /**
   * FB-1210-1: what is dissolving, and what to do once it has: take these away, and give these old triangles back. Rebuilt
   * fronts and the bake never swap in one frame; each pixel goes from one to the other once over `DISSOLVE.town`.
   */
  private readonly fades: { until: number; gone: THREE.Object3D[]; back: Map<THREE.Mesh, number[]> | null }[] = [];
  private readonly t0 = performance.now();
  private now(): number {
    return (performance.now() - this.t0) / 1000;
  }
  readonly root = new THREE.Group();

  private constructor(
    private readonly mats: Map<string, THREE.Material>,
    /** GFX-MAP: materials that share a draw (`merge.ts`). */
    private readonly plan?: Map<string, MergeTo>,
  ) {}

  /** `skip`: leave these alone (the studied stretch). LOAD: in parts, as it takes seconds, and the title is up meanwhile. */
  static *build(nav: NavData, collision: CollisionData, city: THREE.Object3D, mats: Map<string, THREE.Material>, skip: (x: number, z: number, dx: number, dz: number) => boolean, plan?: Map<string, MergeTo>): Generator<void, Town> {
    const town = new Town(mats, plan);
    yield* town.raise(nav, collision, city, skip);
    return town;
  }

  private *raise(nav: NavData, collision: CollisionData, city: THREE.Object3D, skip: (x: number, z: number, dx: number, dz: number) => boolean): Generator<void, void> {
    const { mats, plan } = this;
    this.root.name = 'town';
    const ground = new Sides(collision.walls.filter((w) => w.y0 < 1).map((w) => w.ring), []);
    this.indoors = (x, z) => ground.inside(x, z);
    const roofs = new Sides(collision.walls.map((w) => w.ring), [], collision.walls.map((w) => w.y1));
    this.roofed = (x, z, top) => roofs.inside(x, z, top);
    yield;
    this.names = new StreetNames(nav, this.indoors);
    if (typeof document !== 'undefined') face(mats, PLATES, STREET_NAMES.sheet.w, STREET_NAMES.sheet.h, (g, w, h) => paintPlates(g, w, h, this.names.all), STREET_NAMES.glows);
    if (mats.has(PLATES)) mats.get(PLATES)!.userData.flat = true;
    this.root.add(this.freight.root, this.keepers.root, this.crew.root, this.cleaners.root, this.sweepers.root, this.drinkers.root, this.browsers.root, this.buskers.root);
    this.builders = [...crewOf(nav), ...siteCrew(nav)];
    if (typeof document !== 'undefined') this.root.add(standIns(mats));
    // Step 31: the fascias' shared material exists from the start, so its shaders are made behind the loading screen.
    if (plan) {
      this.book = new SignBook(mats, plan, GFX.merge.signs, GFX.merge.signs.first);
      this.book.ready(new THREE.MeshStandardMaterial(SIGN_LOOK));
    }
    yield;
    const { spots, pints, looks, brooms, players } = yield* foretoldInParts('about', function* () {
      const spots = cleanerSpots(nav, collision.walls);
      yield;
      const pints = drinkersAt(nav, collision.walls).flat();
      const looks = browsersAt(nav, collision.walls, spots);
      yield;
      const brooms = sweeperSpots(nav, collision.walls);
      yield;
      const players = buskersAt(nav, collision.walls, [...spots, ...brooms, ...looks.map((g) => g.spot), ...pints.map((p) => ({ x: p.at[12]!, z: p.at[14]! }))]).flatMap((g) => g.people);
      return { spots, pints, looks, brooms, players };
    });
    this.wipers = cleanersAt(spots, nav.kerbHeight);
    this.pints = pints;
    this.lookers = looks.flatMap((g) => g.people);
    this.brooms = sweepersAt(brooms, nav.kerbHeight);
    this.players = players;
    this.heaps = nav.props.filter((p) => HEAPS.has(p.type));
    this.tables = [...nav.props.filter((p) => p.type === 'table' || p.type === 'barrel' || STANDS.includes(p.type) || p.type in DROPS.kinds), ...spots, ...looks.map((g) => g.spot)];
    this.outside = [...leaving(terrace(this.tables, nav.kerbHeight), nav.shops ?? []), ...benches(nav.props, nav.kerbHeight)];
    this.arcades = nav.venues.filter((v) => v.kind === 'arcade');
    yield;
    this.old = new Old(city);
    yield;
    this.shops = new ShopUnits(nav.shops ?? []);
    const streets: [XZ, XZ][] = [];
    yield;
    for (const e of nav.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) streets.push([e.points[i]!, e.points[i + 1]!]);
    yield;
    for (const e of nav.pavements.edges) if (e.kind === 'pedestrian') for (let i = 0; i + 1 < e.points.length; i++) streets.push([e.points[i]!, e.points[i + 1]!]);
    yield;
    const standing = collision.walls.filter((w) => w.y0 <= 1 && w.y1 >= 2.5);
    const sides = new Sides(standing.map((w) => w.ring), streets, standing.map((w) => w.y1));
    this.built = (x, z, y) => sides.inside(x, z, y);
    yield;
    this.passage = overhead(collision.walls, GFX.over);
    const lined = !new URLSearchParams(location.search).has('nolinings');
    // LOAD (D-060): which walls are fronts, and all there is to know of them before one is built.
    ({ fronts: this.fronts, frontGrid: this.frontGrid, cells: this.cells, lone: this.lone, curveEnds: this.curveEnds } = yield* foretoldInParts('town', () => this.layOut(nav, collision, skip, sides, streets, lined), FRAMES));
    yield;
    this.hire();
    yield;
    this.faceFar();
    yield;
    yield* this.cutWalls();
    yield;
    this.claim = new Int32Array(this.old.tri.m.length).fill(-1);
    this.live = new Uint8Array(this.fronts.length);
    yield;
    this.steeple = steepleAt(collision.walls);
    yield;
    this.signatures = pickSignatures(this.fronts, nav);
    yield;
    this.pieces = [...buildPieces(this.fronts, this.mats, (t, b, i, s) => this.sign(t, b, i, s), this.plan)];
    yield;
    this.pieces.push(...(yield* buildLandmarks(nav, this.mats, (t, b, i, s) => this.sign(t, b, i, s), this.plan)));
    yield;
    if (this.steeple) this.pieces.push(buildSteeple(this.steeple, nav.kerbHeight, this.mats, this.plan));
    this.pieces.push(...flowerBeds(nav, this.mats, this.plan));
    yield;
    this.pieces.push(...buildSites(nav, this.mats, (t, b, i, s) => this.sign(t, b, i, s), this.plan));
    yield;
    this.pieces.push(...statues(nav, this.mats, (t, b, i, s) => this.sign(t, b, i, s), this.plan));
    yield;
    this.pieces.push(...playAreas(nav, this.mats, (t, b, i, s) => this.sign(t, b, i, s), this.plan));
    yield;
    this.pieces.push(...buildScaffolds(nav, this.mats, (t, b, i, s) => this.sign(t, b, i, s), this.plan));
    yield;
    this.pieces.push(...buildHouseFlags(nav, this.mats, this.plan));
    if (typeof document !== 'undefined') this.pieces.push(...buildLettings(lettingsOn(nav, collision), nav.kerbHeight, this.mats, this.plan));
    yield;
    this.pieces.push(...buildStrings(foretold('strings', () => wiresOver(nav, collision.walls)), nav.kerbHeight, this.mats, this.plan));
    yield;
    this.pieces.push(...buildCurtains(foretold('curtains', () => wiresOver(nav, collision.walls, GFX.curtain)), nav.kerbHeight, this.mats, this.plan));
    yield;
    this.pieces.push(...buildYardLights(collision.walls, nav.kerbHeight, this.mats, this.plan));
    if (lined) {
      const has = (x: number, z: number, nx: number, nz: number): boolean =>
        this.around({ a: [x, z], b: [x, z] }, 1).some((f) => {
          if (f.party || f.over !== undefined) return false;
          const [dx, dz] = [(f.b[0] - f.a[0]) / f.length, (f.b[1] - f.a[1]) / f.length];
          const s = (x - f.a[0]) * dx + (z - f.a[1]) * dz;
          return -dz * nx + dx * nz > 0.8 && s > -0.1 && s < f.length + 0.1 && Math.abs((z - f.a[1]) * dx - (x - f.a[0]) * dz) < 0.5;
        });
      const { pieces, done } = yield* raiseLinings(collision.walls, has, ceilings(city), nav.kerbHeight, this.mats, this.plan);
      yield;
      yield;
      this.pieces.push(...pieces, ...buildSoffits(undersidesOf(city, collision.walls), nav.pillars ?? [], this.mats, this.plan, (u) => this.piersUnder(u)), ...buildLoggias(rowsOf(undersidesOf(city, collision.walls), collision.walls), nav.kerbHeight, this.mats, this.plan));
      for (const { l } of done) for (const f of new Set([...this.around({ a: l.a, b: l.a }, 0.7), ...this.around({ a: l.b, b: l.b }, 0.7)])) {
        const [p, q] = linedEnds(f, [l]);
        if (p || q) this.lined.set(f.id, [p || !!this.lined.get(f.id)?.[0], q || !!this.lined.get(f.id)?.[1]]);
      }
      this.old.clear(() => done.map((q) => ({ ...q, by: [...done.filter((o) => Math.min(Math.hypot(o.l.a[0] - q.l.b[0], o.l.a[1] - q.l.b[1]), Math.hypot(o.l.b[0] - q.l.a[0], o.l.b[1] - q.l.a[1])) < 1.2), ...this.around(q.l, 1).filter((f) => !f.party && f.over === undefined).map((f) => ({ l: { a: f.a, b: f.b, house: f.house }, top: q.top }))] })));
    }
    yield;
    this.hall = LateHall.on(nav, this.mats, this.plan, (t, b, i, s) => this.sign(t, b, i, s));
    if (this.hall) this.root.add(this.hall.root);
    yield;
    for (const p of this.pieces) {
      this.root.add(p.group);
      lampLitAll(p.group, 'wall');
      if (/^(string|flag|let|scaffold)\d/.test(p.id)) farFade(p);
    }
    yield;
    for (const m of this.mats.values()) dissolvable(m);
  }

  /** Every front there is, by where it is, by cell and by block. */
  private *layOut(nav: NavData, collision: CollisionData, skip: (x: number, z: number, dx: number, dz: number) => boolean, sides: Sides, streets: readonly [XZ, XZ][], lined: boolean): Generator<void, Laid> {
    // Road centre-lines, bucketed, to tell a street front from a back wall.
    const roads = new Map<string, [XZ, XZ, number][]>();
    yield;
    for (const e of nav.roads.edges)
      for (let i = 0; i + 1 < e.points.length; i++) {
        const [a, b] = [e.points[i]!, e.points[i + 1]!];
        const pad = e.width / 2 + 1;
        for (let x = Math.floor((Math.min(a[0], b[0]) - pad) / 20); x <= Math.floor((Math.max(a[0], b[0]) + pad) / 20); x++)
          for (let z = Math.floor((Math.min(a[1], b[1]) - pad) / 20); z <= Math.floor((Math.max(a[1], b[1]) + pad) / 20); z++) {
            const key = `${x},${z}`;
            const l = roads.get(key);
            if (l) l.push([a, b, e.width]);
            else roads.set(key, [[a, b, e.width]]);
          }
      }
    // Pedestrian streets (Carnaby, Kingly) are as much a street as any.
    yield;
    for (const e of nav.pavements.edges) {
      if (e.kind !== 'pedestrian') continue;
      for (let i = 0; i + 1 < e.points.length; i++) {
        const [a, b] = [e.points[i]!, e.points[i + 1]!];
        for (let x = Math.floor((Math.min(a[0], b[0]) - 4) / 20); x <= Math.floor((Math.max(a[0], b[0]) + 4) / 20); x++)
          for (let z = Math.floor((Math.min(a[1], b[1]) - 4) / 20); z <= Math.floor((Math.max(a[1], b[1]) + 4) / 20); z++) {
            const key = `${x},${z}`;
            const l = roads.get(key);
            if (l) l.push([a, b, 5]);
            else roads.set(key, [[a, b, 5]]);
          }
      }
    }
    const onRoad = (x: number, z: number): boolean => {
      for (const [a, b, w] of roads.get(`${Math.floor(x / 20)},${Math.floor(z / 20)}`) ?? []) {
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < w / 2) return true;
      }
      return false;
    };
    // Not all the margin beyond the barriers: rebuilding it cost 13 ms at p95 along Regent Street (FB-1208).
    const B = nav.bounds;
    // Shop units the bake made as a one-storey ring with the building above as a second ring on top of it.
    // (Step 454: and those too high up to be in anybody's way.)
    // (Step 499: a landmark that stands on a roof is not more of the house under it.)
    const raised = [...collision.walls.filter((w) => w.y0 > 1 && !w.hand), ...(nav.raised ?? [])];
    const onTop = (w: (typeof collision.walls)[number], x: number, z: number): number => raisedTop(raised, w.y1, x, z);
    // Shopfront tiles the bake put on this side of a wall: a street front, whether or not a road is near.
    const shopTile = (x: number, z: number): boolean => this.shops.at(x, z, GFX.sides.shop);
    const lanes = new Sides(collision.walls.filter((w) => w.y0 <= 1 && w.y1 >= 2.5).map((w) => w.ring), nav.pavements.edges.filter((e) => e.kind === 'pedestrian' || e.kind === 'footway').flatMap((e) => e.points.slice(1).map((p, i) => [e.points[i]!, p] as const)));
    // `?nosides` leaves them baked, to compare.
    // `?nosplays`: the short walls at corners.
    // Step 288: the houses past the barriers are rebuilt to the roof, not the shop alone.
    const whole = !new URLSearchParams(location.search).has('noedges');
    const splaysOn = !new URLSearchParams(location.search).has('nosplays');
    // `?nopassages`: the walls of passages.
    const passagesOn = !new URLSearchParams(location.search).has('nopassages');
    const sidesOn = GFX.sides.on && !new URLSearchParams(location.search).has('nosides');
    let seed = 1;
    // Step 136: the short walls, made fronts after all the rest so that no other front's number, and so its look, changes.
    const short: { a: XZ; b: XZ; top: number; ring: readonly number[]; road: number }[] = [];
    // Step 137: and the walls of passages, for the same reason.
    const narrow: { a: XZ; b: XZ; top: number; ring: readonly number[]; behind: number }[] = [];
    // Step 305: and low buildings with no shop, for the same reason.
    const sheds: { a: XZ; b: XZ; top: number; ring: readonly number[]; behind: number }[] = [];
    // Step 307: and the walls of lanes far from any street.
    const inner: typeof narrow = [];
    const LANE = { ...GFX.sides, ...GFX.sides.lane };
    const PASSAGE = { ...GFX.sides, ...GFX.sides.passage };
    const ofRing = new Map<readonly number[], Front[]>();
    const enter = (front: Front): void => {
      this.fronts.push(front);
      const { a, b, cell } = front;
      let c = this.cells.get(cell);
      if (!c) this.cells.set(cell, (c = { key: cell, fronts: [], state: 'idle', next: 0, built: 0, sent: false, blocks: [], hidden: new Map(), claimed: [], deps: new Map(), far: 0, born: 0 }));
      c.fronts.push(front);
      for (let x = Math.floor((Math.min(a[0], b[0]) - 3) / 8); x <= Math.floor((Math.max(a[0], b[0]) + 3) / 8); x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - 3) / 8); z <= Math.floor((Math.max(a[1], b[1]) + 3) / 8); z++) {
          const l = this.frontGrid.get(`${x},${z}`);
          if (l) l.push(front.id);
          else this.frontGrid.set(`${x},${z}`, [front.id]);
        }
    };
    const twinOf = (pa: XZ, pb: XZ): Front | undefined => {
      const near = this.frontGrid.get(`${Math.floor(((pa[0] + pb[0]) / 2) / 8)},${Math.floor(((pa[1] + pb[1]) / 2) / 8)}`) ?? [];
      // Corners from two rings can differ by more than a hand's width: same middle, length and way is enough (FB-1209).
      const pl = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      return near
        .map((id) => this.fronts[id]!)
        .find((o) => (Math.hypot(o.a[0] - pa[0], o.a[1] - pa[1]) < 0.4 && Math.hypot(o.b[0] - pb[0], o.b[1] - pb[1]) < 0.4) || (Math.hypot((o.a[0] + o.b[0] - pa[0] - pb[0]) / 2, (o.a[1] + o.b[1] - pa[1] - pb[1]) / 2) < 0.7 && Math.abs(o.length - pl) < 0.8 && ((o.b[0] - o.a[0]) * (pb[0] - pa[0]) + (o.b[1] - o.a[1]) * (pb[1] - pa[1])) / (o.length * pl) > 0.97));
    };
    for (const w of collision.walls) {
      yield;
      // Down to one-storey sheds (3 m): a kiosk or a shop shed is still a shopfront (FB-1209); `shopTile` below decides.
      // A hand-built landmark (STAGE-DIALS) is its own model, src/slice/landmarks.ts.
      if (w.y0 > 1 || w.y1 < 2.5 || w.hand || isPost(w, GFX.behind)) continue;
      const r = w.ring;
      const N = r.length / 2;
      if (splaysOn)
        for (const { i, top } of tallSplays(r, (x, z) => onTop(w, x, z))) {
          const j = (i + 1) % N;
          let a: XZ = [r[i * 2]!, r[i * 2 + 1]!];
          let b: XZ = [r[j * 2]!, r[j * 2 + 1]!];
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (Math.max(B.minX + 4 - mx, mx - B.maxX + 4, B.minZ + 4 - mz, mz - B.maxZ + 4) > 0 || skip(mx, mz, (b[0] - a[0]) / L, (b[1] - a[1]) / L)) continue;
          const [nx, nz] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
          const out = inRing(r, mx + nx * 0.3, mz + nz * 0.3) ? -1 : 1;
          let road = 0;
          // Step 323: seen aslant from the street does too: a corner need not look straight at it.
          const [sees, far] = GFX.splay.sees;
          for (const turn of sees)
            for (let d = 1.5; d <= far && !road; d += 1.5) {
              const [c, s] = [Math.cos(turn) * d * out, Math.sin(turn) * d * out];
              const [x, z] = [mx + nx * c - nz * s, mz + nz * c + nx * s];
              if (turn && this.indoors(x, z)) break;
              if (onRoad(x, z)) road = d;
            }
          if (!road) continue;
          if (out < 0) [a, b] = [b, a];
          short.push({ a, b, top, ring: r, road });
        }
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        // Walk the ring so the street is in front: frame x along the wall, z out.
        let a: XZ = [r[i * 2]!, r[i * 2 + 1]!];
        let b: XZ = [r[j * 2]!, r[j * 2 + 1]!];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 3) continue;
        const mx = (a[0] + b[0]) / 2;
        const mz = (a[1] + b[1]) / 2;
        // Beyond the barriers only a strip, and there only street faces: what is seen from the play area (FB-1209).
        const beyond = Math.max(B.minX + 4 - mx, mx - B.maxX + 4, B.minZ + 4 - mz, mz - B.maxZ + 4);
        if (beyond > MARGIN || skip(mx, mz, (b[0] - a[0]) / L, (b[1] - a[1]) / L)) continue;
        // Which side the street is on, if either.
        const nx = -(b[1] - a[1]) / L;
        const nz = (b[0] - a[0]) / L;
        // Only the outside of the building can face a street: looking through the building to the street beyond
        // would put the new face inward, where from the street only its window boxes show.
        const out = inRing(r, mx + nx * 0.3, mz + nz * 0.3) ? -1 : 1;
        // Shop tiles anywhere along the wall, not only at its middle: a long wall can have its shop at one end (FB-1209).
        const shopAlong = (s: number): boolean => [0.15, 0.5, 0.85].some((t) => shopTile(a[0] + (b[0] - a[0]) * t + nx * 0.6 * s, a[1] + (b[1] - a[1]) * t + nz * 0.6 * s));
        const top = onTop(w, mx, mz);
        let side = 0;
        let road = 99;
        let blind = false;
        if (top < 4.6) {
          if (beyond > 0) continue;
          // A low ring alone is a shop unit only if the bake made it a shop, and its front is where the shop is.
          if (!shopAlong(out)) {
            if (top > GFX.sheds.most) continue;
            for (let d = 1.5; d <= GFX.sheds.road && side === 0; d += 1.5) if (onRoad(mx + nx * d * out, mz + nz * d * out)) side = out;
            // (Not one with another building against most of it.)
            const shut = [0.2, 0.5, 0.8].filter((t) => this.indoors(a[0] + (b[0] - a[0]) * t + nx * 0.5 * out, a[1] + (b[1] - a[1]) * t + nz * 0.5 * out)).length;
            if (side && shut < 2) sheds.push({ a: side < 0 ? b : a, b: side < 0 ? a : b, top, ring: r, behind: wallBehind(r, a, b, -nx * out, -nz * out) });
            continue;
          }
          side = out;
        } else {
          for (let d = 2.5; d <= 15 && side === 0; d += 1.5) {
            side = onRoad(mx + nx * d * out, mz + nz * d * out) ? out : 0;
            road = d;
          }
          if (side === 0 && beyond <= 0 && shopAlong(out)) {
            side = out;
            road = 99;
          }
          // No street in front, but open ground and a street near: a side wall that is seen.
          // (Whether it is, is asked of each part of a long wall below: a neighbour can stand against the middle of it.)
          if (side === 0 && sidesOn && beyond <= 0) {
            side = out;
            blind = true;
          }
          if (side === 0) continue;
        }
        // Frame z is (-x.z, x.x) of a -> b: that has to point at the street.
        if (side < 0) [a, b] = [b, a];
        // Long fronts are several buildings.
        const parts = L > 15 ? Math.max(2, Math.round(L / 8)) : 1;
        for (let q = 0; q < parts; q++) {
          const s0 = q / parts;
          const s1 = (q + 1) / parts;
          const pa: XZ = [a[0] + (b[0] - a[0]) * s0, a[1] + (b[1] - a[1]) * s0];
          const pb: XZ = [a[0] + (b[0] - a[0]) * s1, a[1] + (b[1] - a[1]) * s1];
          if (blind && !sides.is(pa, pb, nx * out, nz * out, GFX.sides)) {
            if (passagesOn && sides.is(pa, pb, nx * out, nz * out, PASSAGE)) narrow.push({ a: pa, b: pb, top, ring: r, behind: wallBehind(r, pa, pb, -nx * out, -nz * out) });
            else if (passagesOn && lanes.is(pa, pb, nx * out, nz * out, LANE)) inner.push({ a: pa, b: pb, top, ring: r, behind: wallBehind(r, pa, pb, -nx * out, -nz * out) });
            continue;
          }
          // Step 209: on a square it is a front like any other: all its windows, and a door.
          const plain = blind && !sides.square(pa, pb, nx * out, nz * out, GFX.sides.square);
          // The same face from two rings (a building and a part of it): built once, as tall as the taller.
          const twin = twinOf(pa, pb);
          const behind = wallBehind(r, pa, pb, -nx * out, -nz * out);
          if (twin) {
            // Of a building and a part of it, the deeper is the room there is.
            if (behind < 1e9) twin.behind = twin.behind < 1e9 ? Math.max(twin.behind, behind) : behind;
            if (top > twin.h && (beyond <= 0 || whole)) {
              twin.h = top;
              twin.podium = top < 4.6;
            }
            continue;
          }
          const f = wallFrame(pa, pb, 0);
          const cell = `${Math.floor(((pa[0] + pb[0]) / 2) / CELL)},${Math.floor(((pa[1] + pb[1]) / 2) / CELL)}`;
          // Past the barriers it was only the shop level, with the baked floors above (cost, FB-1209): the whole house since step 288.
          const shed = beyond > 0 && !whole;
          const front: Front = { id: this.fronts.length, a: pa, b: pb, h: shed ? Math.min(top, 4.4) : top, podium: shed || top < 4.6, free: [true, true], road, party: false, side: plain || undefined, behind, length: f.length, seed: seed++, house: Math.round(r[0]! * 10) * 31 + Math.round(r[1]! * 10), cell, ...framesOf(pa, pb) };
          enter(front);
          const own = ofRing.get(r);
          if (own) own.push(front);
          else ofRing.set(r, [front]);
        }
      }
    }
    const late = (a: XZ, b: XZ, top: number, ring: readonly number[], behind: number, road: number, splay?: true): Front => {
      const f = wallFrame(a, b, 0);
      const cell = `${Math.floor((a[0] + b[0]) / 2 / CELL)},${Math.floor((a[1] + b[1]) / 2 / CELL)}`;
      const front: Front = { id: this.fronts.length, a, b, h: top, podium: false, free: [true, true], road, party: false, side: true, splay, behind, length: f.length, seed: seed++, house: Math.round(ring[0]! * 10) * 31 + Math.round(ring[1]! * 10), cell, ...framesOf(a, b) };
      enter(front);
      return front;
    };
    yield;
    for (const q of short) late(q.a, q.b, q.top, q.ring, 1e9, q.road, true);
    yield;
    for (const q of narrow) {
      if (twinOf(q.a, q.b)) continue;
      const own = ofRing.get(q.ring);
      const front = late(q.a, q.b, q.top, q.ring, q.behind, 99);
      if (own) own.push(front);
      else ofRing.set(q.ring, [front]);
    }
    yield;
    for (const q of sheds) {
      if (twinOf(q.a, q.b)) continue;
      const front = late(q.a, q.b, q.top, q.ring, q.behind, 5);
      front.podium = front.low = true;
    }
    yield;
    for (const q of inner) {
      if (twinOf(q.a, q.b)) continue;
      const own = ofRing.get(q.ring);
      const front = late(q.a, q.b, q.top, q.ring, q.behind, 99);
      if (own) own.push(front);
      else ofRing.set(q.ring, [front]);
    }
    // GFX-MAP, step 86: a party wall inside a block is no front. (A shop unit under a taller building is not asked: its own
    // ring is low.)
    const all = new Sides(collision.walls.map((w) => w.ring), [], collision.walls.map((w) => w.y1));
    yield;
    for (const f of this.fronts) if (!f.podium && sides.blocked(f.a, f.b, f.h, all)) f.party = true;
    // Two buildings back to back: both sides of the shared wall found a street somewhere beyond the other. The one with
    // the street nearer is the front; the other would face into its neighbour (FB-1209).
    yield;
    for (const f of this.fronts)
      for (const id of this.frontGrid.get(`${Math.floor(((f.a[0] + f.b[0]) / 2) / 8)},${Math.floor(((f.a[1] + f.b[1]) / 2) / 8)}`) ?? []) {
        const o = this.fronts[id]!;
        if (o === f || o.party || f.party) continue;
        if (Math.hypot((o.a[0] + o.b[0] - f.a[0] - f.b[0]) / 2, (o.a[1] + o.b[1] - f.a[1] - f.b[1]) / 2) > 0.7 || Math.abs(o.length - f.length) > 0.8) continue;
        if (((o.b[0] - o.a[0]) * (f.b[0] - f.a[0]) + (o.b[1] - o.a[1]) * (f.b[1] - f.a[1])) / (o.length * f.length) > -0.97) continue;
        (f.road > o.road ? f : o).party = true;
      }
    // GFX-MAP: the same where the two blocks overlap or are cut into different lengths (a shop on Gerrard Street was built
    // facing into its neighbour, its room standing out in the street as a bare box).
    const backs: Front[] = [];
    const seen = new Set<number>();
    const about: Front[] = [];
    yield;
    for (const f of this.fronts) {
      if (f.party) continue;
      seen.clear();
      about.length = 0;
      for (let x = Math.floor((Math.min(f.a[0], f.b[0]) - 2) / 8); x <= Math.floor((Math.max(f.a[0], f.b[0]) + 2) / 8); x++)
        for (let z = Math.floor((Math.min(f.a[1], f.b[1]) - 2) / 8); z <= Math.floor((Math.max(f.a[1], f.b[1]) + 2) / 8); z++)
          for (const id of this.frontGrid.get(`${x},${z}`) ?? []) {
            if (seen.has(id) || this.fronts[id]!.party) continue;
            seen.add(id);
            about.push(this.fronts[id]!);
          }
      if (backsOnto(f, about)) backs.push(f);
    }
    yield;
    for (const f of backs) f.party = true;
    // GFX-MAP, step 86: and one on the face of another that looks the same way, or in its room. The shortest first: of two
    // on one face the longer stays. (One at a time: a front already gone hides nothing.)
    yield;
    for (const f of [...this.fronts].sort((p, q) => p.length - q.length || p.id - q.id)) {
      if (f.party) continue;
      seen.clear();
      about.length = 0;
      const reach = GFX.room.depth + 1;
      for (let x = Math.floor((Math.min(f.a[0], f.b[0]) - reach) / 8); x <= Math.floor((Math.max(f.a[0], f.b[0]) + reach) / 8); x++)
        for (let z = Math.floor((Math.min(f.a[1], f.b[1]) - reach) / 8); z <= Math.floor((Math.max(f.a[1], f.b[1]) + reach) / 8); z++)
          for (const id of this.frontGrid.get(`${x},${z}`) ?? []) {
            const o = this.fronts[id]!;
            if (seen.has(id) || o === f || o.party) continue;
            seen.add(id);
            about.push(o);
          }
      if (buriedIn(f, about, GFX.room.depth)) f.party = true;
    }
    // GFX-MAP: a shop on each face of a thin building: half the building each.
    yield;
    for (const f of this.fronts) {
      if (f.party || f.side || f.behind > GFX.room.depth * 2 + 1) continue;
      const L = f.length;
      const ix = (f.b[1] - f.a[1]) / L;
      const iz = -(f.b[0] - f.a[0]) / L;
      about.length = 0;
      seen.clear();
      for (let x = Math.floor((Math.min(f.a[0], f.b[0]) + ix * f.behind - 2) / 8); x <= Math.floor((Math.max(f.a[0], f.b[0]) + ix * f.behind + 2) / 8); x++)
        for (let z = Math.floor((Math.min(f.a[1], f.b[1]) + iz * f.behind - 2) / 8); z <= Math.floor((Math.max(f.a[1], f.b[1]) + iz * f.behind + 2) / 8); z++)
          for (const id of this.frontGrid.get(`${x},${z}`) ?? []) {
            const o = this.fronts[id]!;
            if (seen.has(id) || o === f || o.party || o.side) continue;
            seen.add(id);
            about.push(o);
          }
      f.far = about.find((o) => sharedBehind(f.a, f.b, ix, iz, f.behind, [o]));
    }
    // GFX-MAP: and a shop on each street of a corner: one room between them (the first's), not two through each other.
    yield;
    for (const f of this.fronts) {
      if (f.party || f.side) continue;
      for (const p of [f.a, f.b])
        for (const id of this.frontGrid.get(`${Math.floor(p[0] / 8)},${Math.floor(p[1] / 8)}`) ?? []) {
          const o = this.fronts[id]!;
          if (o === f || o.party || o.side) continue;
          const e = roomsMeet(f, o, GFX.room.depth);
          if (e !== -1) {
            const round = (f.round ??= [null, null]);
            round[e] ??= o;
          }
        }
    }
    // Step 308: a side wall with a house over all before it is seen only from the passage, which has a lining (`lining.ts`).
    if (lined) {
      const roofed = covered(collision.walls, GFX.over);
      for (const f of this.fronts) if (f.side && !f.party && !f.splay && roofed(f.a, f.b, f.h)) f.party = true;
    }
    // Step 136: what each short wall is a slice of; one with nothing beside it stays as the bake left it.
    const house = new Map<number, Front[]>();
    yield;
    for (const l of ofRing.values()) house.set(l[0]!.house, [...(house.get(l[0]!.house) ?? []), ...l]);
    yield;
    for (const f of this.fronts) if (f.splay && !f.party) f.party = !(f.mate = mateOf(f, house.get(f.house) ?? []) ?? mateOf(f, this.around(f, GFX.splay.reach).filter((o) => !o.splay)) ?? undefined);
    yield;
    // Step 261: and the walls over the mouths of passages. Now that it is known which fronts are built. (`?noover` leaves them out.)
    if (splaysOn && !new URLSearchParams(location.search).has('noover'))
      for (let left = spansOver(collision.walls, GFX.over), n = -1; left.length !== n; ) {
        // (Again while more are found: step 263, one that meets no front but another of these goes on from it.)
        n = left.length;
        left = left.filter((q) => {
          const on = besideOver(q, this.around(q, GFX.over.reach).filter((o) => o.over !== undefined || !o.splay), GFX.over);
          if (!on) return true;
          const n = Math.max(1, Math.round(Math.hypot(on.b[0] - on.a[0], on.b[1] - on.a[1]) / GFX.over.each));
          const at = (t: number): XZ => [on.a[0] + (on.b[0] - on.a[0]) * t, on.a[1] + (on.b[1] - on.a[1]) * t];
          for (let i = 0; i < n; i++) {
            const front = late(at(i / n), at((i + 1) / n), q.top, q.ring, 1e9, on.mate.road, true);
            [front.mate, front.over] = [on.mate.mate ?? on.mate, GFX.over.foot];
          }
          return false;
        });
      }
    // Step 470: and those over the roof of a lower house right before them, where they are seen from a street. (`?nobehind` leaves them out.)
    if (splaysOn && !new URLSearchParams(location.search).has('nobehind')) {
      const seen = seenFrom(streets, GFX.behind);
      const solid = (x: number, z: number, y: number): boolean => sides.inside(x, z, y);
      const found = [...spansBehind(collision.walls.filter((w) => !w.hand), GFX.behind), ...spansRaised(collision.walls, nav.raised ?? [], GFX.behind)];
      for (let left = found, n = -1; left.length !== n; ) {
        n = left.length;
        left = left.filter((q) => {
          const [mx, mz] = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
          const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
          const [dx, dz] = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
          if (mx < B.minX || mx > B.maxX || mz < B.minZ || mz > B.maxZ || skip(mx, mz, dx, dz)) return false;
          const on = besideOver(q, this.around(q, GFX.over.reach).filter((o) => !o.splay || o.roofed), GFX.over);
          if (!on) return true;
          if (!seen(q, solid)) return false;
          const n = Math.max(1, Math.round(L / GFX.behind.each));
          const at = (t: number): XZ => [q.a[0] + (q.b[0] - q.a[0]) * t, q.a[1] + (q.b[1] - q.a[1]) * t];
          for (let i = 0; i < n; i++) {
            const [a, b] = [at(i / n), at((i + 1) / n)];
            const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            // One is there already.
            if (this.around({ a, b }, 1).some((f) => {
              const [ux, uz] = [(f.b[0] - f.a[0]) / f.length, (f.b[1] - f.a[1]) / f.length];
              const s = (x - f.a[0]) * ux + (z - f.a[1]) * uz;
              return !f.party && f.h > q.foot + 1 && ux * dx + uz * dz > 0.8 && s > -0.2 && s < f.length + 0.2 && Math.abs((z - f.a[1]) * ux - (x - f.a[0]) * uz) < 0.8;
            })) continue;
            const front = late(a, b, q.top, q.ring, 1e9, on.mate.road, true);
            [front.mate, front.over, front.roofed] = [on.mate.mate ?? on.mate, q.foot - KERB, q.air ? 'air' : true];
          }
          return false;
        });
      }
    }
    // Which ends meet another front. (Step 451: or one of the hand-built street, where that is what stands there.)
    yield;
    const byHand = WALLS.filter(({ a, b }) => skip((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])));
    const meet = (): void => {
      for (const f of this.fronts) for (const [e, p] of [f.a, f.b].entries()) {
        if (endsAt(p, byHand)) f.free[e] = false;
        for (const id of this.frontGrid.get(`${Math.floor(p[0] / 8)},${Math.floor(p[1] / 8)}`) ?? []) {
          if (id === f.id || this.fronts[id]!.party || (this.fronts[id]!.over !== undefined && !this.fronts[id]!.roofed)) continue;
          const o = this.fronts[id]!;
          // Step 306: a store of one low storey closes nothing over its own roof.
          if (o.low && !f.low) continue;
          if (Math.hypot(o.a[0] - p[0], o.a[1] - p[1]) < 0.6 || Math.hypot(o.b[0] - p[0], o.b[1] - p[1]) < 0.6) f.free[e] = false;
        }
      }
    };
    yield;
    meet();
    const asked = collision.walls.filter((q) => !q.hand);
    const bare = (slants = false): Lone[] => loneWalls(asked, (a, b) => this.around({ a, b }, 1), this.indoors, slants, slants ? (of, x, z) => onTop(asked[of]!, x, z) : undefined);
    // Step 334: of the walls with nothing built for them, those on open ground near a street or a lane are built too, after all the rest. (`?norest` leaves them.)
    if (sidesOn && !new URLSearchParams(location.search).has('norest')) {
      const roofed = covered(collision.walls, GFX.over);
      // (Step 750: the narrow gaps last, when it is known what the others leave.)
      for (const REST of [{ ...GFX.sides, ...GFX.sides.rest, past: -4 }, { ...GFX.sides, ...GFX.sides.gap }]) {
        yield;
        for (const w of bare(REST.near === GFX.sides.gap.near)) {
          yield;
          const { ring } = asked[w.of]!;
          const [mx, mz] = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
          const top = onTop(asked[w.of]!, mx, mz);
          if (past(B, mx, mz) > REST.past || top < 4.6 || skip(mx, mz, (w.b[0] - w.a[0]) / w.length, (w.b[1] - w.a[1]) / w.length)) continue;
          // (The street is on the side (-dz, dx) of a front.)
          const [a, b] = (w.b[0] - w.a[0]) * w.n[1] - (w.b[1] - w.a[1]) * w.n[0] > 0 ? [w.a, w.b] : [w.b, w.a];
          const parts = w.length > 15 ? Math.max(2, Math.round(w.length / 8)) : 1;
          const at = (t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          for (let q = 0; q < parts; q++) {
            const [pa, pb] = [at(q / parts), at((q + 1) / parts)];
            if (!(sides.is(pa, pb, w.n[0], w.n[1], REST) || lanes.is(pa, pb, w.n[0], w.n[1], REST)) || roofed(pa, pb, top) || twinOf(pa, pb)) continue;
            const front = late(pa, pb, top, ring, wallBehind(ring, pa, pb, -w.n[0], -w.n[1]), 99);
            front.free = [atCorner(ring, pa), atCorner(ring, pb)];
            if (parts > 1) front.whole = [a, b];
          }
        }
        meet();
      }
    }
    // Step 307: the walls with nothing built for them, by 8 m square.
    yield;
    for (const w of bare())
      for (let x = Math.floor((Math.min(w.a[0], w.b[0]) - 0.2) / 8); x <= Math.floor((Math.max(w.a[0], w.b[0]) + 0.2) / 8); x++)
        for (let z = Math.floor((Math.min(w.a[1], w.b[1]) - 0.2) / 8); z <= Math.floor((Math.max(w.a[1], w.b[1]) + 0.2) / 8); z++) {
          const l = this.lone.get(`${x},${z}`);
          if (l) l.push(w);
          else this.lone.set(`${x},${z}`, [w]);
        }
    // GFX-CIRCUS: the four corner faces of Oxford Circus are built curved, by hand (`?gfx=0` keeps the old corners).
    if (gfxState.on)
      for (const chain of quadrantChains(this.fronts.filter((f) => !f.splay), GFX.quadrant)) {
        // One corner, one cell (the first front's): its old faces go and its curve comes together, never one without the other.
        this.curveEnds.push(chain.from, chain.to);
        const home = this.cells.get(this.fronts[chain.ids[0]!]!.cell)!;
        chain.ids.forEach((id, i) => {
          const f = this.fronts[id]!;
          if (f.cell !== home.key) {
            const from = this.cells.get(f.cell)!;
            from.fronts.splice(from.fronts.indexOf(f), 1);
            home.fronts.push(f);
            f.cell = home.key;
          }
          const kerb = new THREE.Vector3().setFromMatrixPosition(f.frame).y;
          f.custom = { curve: i === 0 ? { chain, kerb, seed: 4100 + id } : null };
        });
      }
    // GFX-FRONTS: each cell in blocks, each of which is in full or lite by its own distance. A curved corner is one block.
    yield;
    for (const c of this.cells.values()) {
      const by = new Map<string, Block>();
      let corner: Block | null = null;
      for (const f of c.fronts) {
        const key = f.custom ? 'corner' : `${Math.floor((f.a[0] + f.b[0]) / 2 / GFX.fronts.block)},${Math.floor((f.a[1] + f.b[1]) / 2 / GFX.fronts.block)}`;
        let b: Block | null = f.custom ? corner : (by.get(key) ?? null);
        if (!b) {
          b = { kit: null, away: false, parts: [], curves: [], done: null, group: null, lite: null, people: [], vents: [], form: 'full', turned: -1e9, box: [Infinity, Infinity, -Infinity, -Infinity] };
          if (f.custom) corner = b;
          else by.set(key, b);
          c.blocks.push(b);
        }
        f.block = b;
        b.box = [Math.min(b.box[0], f.a[0], f.b[0]), Math.min(b.box[1], f.a[1], f.b[1]), Math.max(b.box[2], f.a[0], f.b[0]), Math.max(b.box[3], f.a[1], f.b[1])];
      }
    }
    const { fronts, frontGrid, cells, lone, curveEnds } = this;
    return { fronts, frontGrid, cells, lone, curveEnds };
  }

  /** Cells whose middle is nearer than this cast shadows (GFX-CIRCUS lowers it: the baked blocks cast for the rest). */
  shadowReach = SHADOWS;

  /** The landmarks that are not a front: the Chinatown gate and lanterns, the Carnaby arch, the Prince Edward's banner. */
  pieces!: Piece[];

  /** Step 723: the market hall, built as the rider comes near. */
  hall!: LateHall | null;

  /** Landmarks found, by id and number of fronts (for the scenes). */
  signatures!: Record<string, number>;

  private readonly v = new THREE.Vector3();
  /** Is p in the slab a front rebuilds (its face, the shop behind it, what hangs off it)? */
  private inSlab(f: Front, p: THREE.Vector3Like): boolean {
    const v = this.v.copy(p).applyMatrix4(f.inv);
    const over = v.y > 8 ? 1 : 0.3;
    return v.y > (f.over === undefined ? -1 : f.over - 0.2) && v.x > -over && v.x < f.length + over && v.z > (v.y < 4.4 && !f.splay ? -4.3 : -0.95) && v.z < 2.2;
  }
  /**
   * The rebuilt front whose slab p is in, preferring one in `cell`; null if none. A board or a wall that runs
   * across two fronts goes only once both are rebuilt (a front never rebuilt must keep its old wall). `way`: the way the
   * old wall faces; `strict`: between the front's own ends, and only a front that may stand in for a wall so `long` (`standsIn`; 0: nothing asked).
   */
  /** Step 480: the wall that is asked about, if it is one. */
  private whole: readonly THREE.Vector3[] | null = null;
  private liveAt(p: THREE.Vector3, cell: string, way?: THREE.Vector3, strict = false, long = 0): Front | null {
    let other: Front | null = null;
    for (const id of this.frontGrid.get(`${Math.floor(p.x / 8)},${Math.floor(p.z / 8)}`) ?? []) {
      const f = this.fronts[id]!;
      if (!this.live[id] || !this.inSlab(f, p) || (way && turned(f, way)) || (f.podium && this.v.y > f.h + 1.2) || (this.whole && !f.custom && overIt(this.whole, f.h)) || (strict && (this.v.x < -0.3 || this.v.x > f.length + 0.3 || !standsIn(facing(f, way!), long, this.v.z < 0.3 && f.free[this.v.x < f.length / 2 ? 0 : 1] && Math.min(Math.abs(this.v.x), Math.abs(f.length - this.v.x)) < 1)))) continue;
      if (f.cell === cell) return f;
      other ??= f;
    }
    return other;
  }

  /** Debug: claimed old triangles with a corner in no slab of a front that is actually rebuilt: holes. */
  orphans(x: number, z: number, r: number): { n: number; at: [number, number, number][] } {
    const ready = new Set<number>();
    for (const c of this.cells.values()) if (c.state === 'ready') for (const f of c.fronts) if (f.spec) ready.add(f.id);
    const { tri, orig, meshes } = this.old;
    const p = new THREE.Vector3();
    const at: [number, number, number][] = [];
    let n = 0;
    this.old.near(x, z, r, (t) => {
      if (this.claim[t] === -1) return;
      const mesh = meshes[tri.m[t]!]!;
      const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
      const idx = orig[tri.m[t]!]!;
      for (let q = 0; q < 3; q++) {
        p.fromBufferAttribute(pos, idx[tri.i[t]! + q]!).applyMatrix4(mesh.matrixWorld);
        let ok = false;
        for (const id of this.frontGrid.get(`${Math.floor(p.x / 8)},${Math.floor(p.z / 8)}`) ?? []) if (ready.has(id) && this.inSlab(this.fronts[id]!, p)) ok = true;
        if (!ok) {
          n++;
          if (at.length < 12) at.push([+tri.c[t * 3]!.toFixed(1), +tri.c[t * 3 + 1]!.toFixed(1), +tri.c[t * 3 + 2]!.toFixed(1)]);
          return;
        }
      }
    });
    return { n, at };
  }

  /** Cells near enough to build that are not done yet. */
  get pending(): number {
    let n = this.hall?.waited ? 1 : 0;
    for (const c of this.cells.values()) if (c.far < NEAR && c.state !== 'ready') n++;
    return n;
  }

  /** Old triangles still drawn in the face of a rebuilt front within r of (x, z), by tile name: what shows through. */
  leftovers(x: number, z: number, r: number): Record<string, number> {
    const out: Record<string, number> = {};
    const { tri } = this.old;
    const p = new THREE.Vector3();
    const ready = new Set<number>();
    for (const c of this.cells.values()) if (c.state === 'ready') for (const f of c.fronts) ready.add(f.id);
    this.old.near(x, z, r, (t) => {
      if (this.claim[t] !== -1 || tri.ys[t * 2 + 1]! < 0.5) return;
      p.set(tri.c[t * 3]!, tri.c[t * 3 + 1]!, tri.c[t * 3 + 2]!);
      for (const id of this.frontGrid.get(`${Math.floor(p.x / 8)},${Math.floor(p.z / 8)}`) ?? []) {
        if (!ready.has(id)) continue;
        const v = this.v.copy(p).applyMatrix4(this.fronts[id]!.inv);
        if (v.x > 0 && v.x < this.fronts[id]!.length && v.z > -0.3 && v.z < 2.2 && v.y < this.fronts[id]!.h) {
          const name = TILES[tri.layer[t]!] ?? '?';
          out[name] = (out[name] ?? 0) + 1;
          return;
        }
      }
    });
    return out;
  }

  get count(): number {
    return this.fronts.length;
  }

  /** Debug: every block in this form, whatever its distance. */
  force: 'full' | 'lite' | null = null;

  /** GFX-FRONTS: which form a block should be in, seen from `at`: full while any of it is near, with a gap so it does not flicker. */
  private want(b: Block, at: THREE.Vector3): 'full' | 'lite' {
    if (this.force) return this.force;
    if (!gfxState.on) return 'full';
    return formAt(b.form, boxDistance(b.box, at.x, at.z), GFX.fronts);
  }

  /** Debug: triangles of rebuilt fronts on show, by form; blocks in each; and every ready block's triangles in both forms. */
  load(): { full: number; lite: number; blocks: [number, number]; all: [number, number] } {
    const out = { full: 0, lite: 0, blocks: [0, 0] as [number, number], all: [0, 0] as [number, number] };
    const tris = (g: THREE.Group | null, k: 0 | 1): number => {
      let n = 0;
      for (const o of g?.children ?? []) {
        const t = ((o as THREE.Mesh).geometry.getAttribute('position').count / 3) | 0;
        out.all[k] += t;
        if (g!.visible) n += t;
      }
      return n;
    };
    for (const c of this.cells.values()) {
      if (c.state !== 'ready') continue;
      for (const b of c.blocks) {
        out.full += tris(b.group, 0);
        out.lite += tris(b.lite, 1);
        out.blocks[b.form === 'full' ? 0 : 1]++;
      }
    }
    return out;
  }

  /** Step 747: the way of a block's numbers to the graphics card. */
  private readonly freight = new Freight();

  private painted = false;
  update(at: THREE.Vector3): void {
    tickSignatures(performance.now());
    showPieces(this.pieces, at);
    // Step 636: the landmarks' boards are painted at the start (one took 22 ms of a frame when first ridden up to).
    if (!this.painted) {
      this.painted = true;
      for (const f of this.fronts) if (f.sig) this.specOf(f);
    }
    const started = performance.now();
    this.awake.tick(started / 1000);
    // A worker with work in hand that has said nothing for too long never will: its cells would wait for ever.
    for (const o of this.workers)
      if (o.busy > 0 && late([o.since], this.awake.at, GFX.fronts.patience)) {
        this.dismiss();
        break;
      }
    const now = this.now();
    dissolveTime.value = now;
    this.settle(now);
    const inHall = this.hall?.people;
    this.hall?.update(at, this.workers.length ? (job, done) => this.post(job, done) : null);
    if (this.hall?.people !== inHall) this.keepers.changed();
    const todo: Cell[] = [];
    for (const c of this.cells.values()) {
      const [i, j] = c.key.split(',').map(Number) as [number, number];
      const d = Math.hypot((i + 0.5) * CELL - at.x, (j + 0.5) * CELL - at.z);
      c.far = d;
      // Shadows only fall near the camera; beyond, a cell is not worth drawing into the shadow map.
      const casts = d < this.shadowReach;
      // (Not before it is shown: a block waiting on its cell has every pixel held back, and would throw a whole shadow.)
      if (c.state === 'ready')
        for (const b of c.blocks)
          if (b.group && b.group.userData.casts !== casts) {
            b.group.userData.casts = casts;
            for (const o of b.group.children) if (o instanceof THREE.Mesh) o.castShadow = casts && o.userData.casts !== false;
          }
      if (d > FAR && c.state !== 'idle') this.drop(c);
      else if (d < NEAR && c.state !== 'ready') todo.push(c);
      if (c.state !== 'ready') continue;
      // GFX-FRONTS: one form gives way to the other a pixel at a time, and only once the last change is over.
      for (const b of c.blocks) {
        if (!b.group || !b.lite || now < Math.max(b.turned, c.born) + DISSOLVE.town) continue;
        const [shown, other] = b.form === 'full' ? [b.group, b.lite] : [b.lite, b.group];
        if (other.visible) other.visible = false;
        if (this.want(b, at) === b.form || !this.freight.arrived(numbers(other))) continue;
        for (const o of shown.children) setDissolve((o as THREE.Mesh).geometry, now, -1);
        for (const o of other.children) setDissolve((o as THREE.Mesh).geometry, now, 1);
        other.visible = true;
        b.form = b.form === 'full' ? 'lite' : 'full';
        b.turned = now;
      }
    }
    const budget = todo.some((c) => c.far < GAP) ? BUDGET_MS[0] : BUDGET_MS[1];
    this.freight.tick(GFX.fronts.freight * 1e6);
    todo.sort((p, q) => (p.state === 'building' ? -1 : 0) - (q.state === 'building' ? -1 : 0) || p.far - q.far);
    for (const c of todo) {
      if (performance.now() - started > budget) break;
      if (c.state === 'idle') {
        c.state = 'building';
        for (const b of c.blocks) {
          b.parts = [];
          b.curves = [];
          b.done = null;
          b.kit = null;
          b.away = false;
        }
        c.next = 0;
        c.built = 0;
        c.sent = false;
      }
      while (c.next < c.fronts.length && performance.now() - started < budget) {
        const t0 = performance.now();
        this.make(c, c.fronts[c.next++]!);
        this.worst.make = Math.max(this.worst.make, performance.now() - t0);
      }
      if (c.next < c.fronts.length) continue;
      if (!c.sent) {
        c.sent = true;
        for (const b of c.blocks) if (b.parts.length || b.curves.length) this.send(c, b);
      }
      // What a worker is still building is waited for, and the next cell gets on meanwhile.
      const b = c.blocks[c.built];
      if (b?.away && !b.done) continue;
      // GFX-MAP: a cell's blocks are put together one a frame (all at once was a frame of 80 to 100 ms), then shown together.
      if (b) {
        if (performance.now() - started > budget && c.built > 0) break;
        this.assemble(b, at);
        c.built++;
        break;
      }
      if (!c.blocks.every((q) => this.freight.arrived(numbers((q.form === 'full' ? q.group : q.lite)!)))) continue;
      this.finish(c);
      break;
    }
    this.old.flush();
  }

  /** Whether there is a building at (x, z), at the level of the street. */
  private indoors!: (x: number, z: number) => boolean;
  /** Is there a building at least `y` high. */
  private built!: (x: number, z: number, y: number) => boolean;
  /** Is there a building at least `top` m high there? */
  private roofed!: (x: number, z: number, top: number) => boolean;

  /** Step 359: old walls that new fronts stand in for in part only, cut where those end: each piece goes or stays by itself. */
  private *cutWalls(): Generator<void, void> {
    const list = yield* foretoldInParts('cuts', () => this.cutsAt());
    yield;
    this.old.cut(list);
    this.cuts = list.length;
  }
  private *cutsAt(): Generator<void, { t: number; at: number[] }[]> {
    const list: { t: number; at: number[] }[] = [];
    const { tri } = this.old;
    const [p, n, arm] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const l of this.old.grid.values()) {
      yield;
      for (const t of l) {
        if (tri.ys[t * 2 + 1]! - tri.ys[t * 2]! < 0.4 || this.old.wide(t) < 3) continue;
        const u = this.old.mate(t);
        if (u < t) continue;
        const wall = this.old.upright(t);
        if (!wall || wall.length < 3) continue;
        const [a, b, , d] = wall.at;
        p.copy(a).lerp(wall.at[2], 0.5);
        n.subVectors(b, a).cross(arm.subVectors(wall.at[2], a)).normalize();
        const covers: [number, number][] = [];
        for (const f of this.around({ a: [a.x, a.z], b: [d.x, d.z] }, 0.6)) {
          const [dx, dz] = [(f.b[0] - f.a[0]) / f.length, (f.b[1] - f.a[1]) / f.length];
          if (f.party || n.z * dx - n.x * dz < 0.95 || p.y - KERB > f.h + 0.6 || (f.over !== undefined && p.y < f.over)) continue;
          if (Math.abs((p.z - f.a[1]) * dx - (p.x - f.a[0]) * dz) > 0.6) continue;
          const along = [f.a, f.b].map((q) => ((q[0] - a.x) * (d.x - a.x) + (q[1] - a.z) * (d.z - a.z)) / wall.length);
          covers.push([Math.min(...along), Math.max(...along)]);
        }
        const at = covers.length ? cutsOf(wall.length, covers) : [];
        if (at.length) list.push({ t, at });
      }
    }
    return list;
  }
  /** How many walls that was (debug). */
  cuts = 0;

  /** Step 241: windows and doors for the fronts the bake left blank, for as long as they are not rebuilt. */
  private faceFar(): void {
    const sheets = foretold('faces', () => this.farSheets());
    if (sheets.length) this.old.lay(sheets);
    // (Found now, not at the first one ridden by.)
    void this.old.stacks;
    this.faced = sheets.length;
  }
  private farSheets(): Parameters<Old['lay']>[0][number][] {
    const sheets: Parameters<Old['lay']>[0][number][] = [];
    const v = new THREE.Vector3();
    const { tri } = this.old;
    for (const f of this.fronts) {
      if (f.party || f.splay || f.custom || f.podium) continue;
      const [upper, lower] = [{ all: 0, blank: 0 }, { all: 0, blank: 0 }];
      const fam = new Map<string, number>();
      const mesh = new Map<number, number>();
      const colour = [[0, 0, 0, 0], [0, 0, 0, 0]] as [number[], number[]];
      this.old.near((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, f.length / 2 + 2, (t) => {
        v.set(tri.c[t * 3]!, tri.c[t * 3 + 1]!, tri.c[t * 3 + 2]!).applyMatrix4(f.inv);
        // (A ledge or a sill is not the wall.)
        if (v.x < 0 || v.x > f.length || Math.abs(v.z) > 0.25 || v.y < 0.2 || tri.ys[t * 2 + 1]! - tri.ys[t * 2]! < 1) return;
        const up = v.y > 4.5;
        const fm = family(tri.layer[t]!);
        const of = up ? upper : lower;
        // A shop window, a shutter or a door is no blank either.
        if (up && !fm) return;
        of.all++;
        if (!fm || !TILES[tri.layer[t]!]!.endsWith('_blank')) return;
        of.blank++;
        fam.set(fm, (fam.get(fm) ?? 0) + 1);
        mesh.set(tri.m[t]!, (mesh.get(tri.m[t]!) ?? 0) + 1);
        const c = colour[up ? 0 : 1]!;
        for (let q = 0; q < 3; q++) c[q]! += tri.col[t * 3 + q]!;
        c[3]!++;
      });
      if (!mesh.size) continue;
      const most = <T>(m: Map<T, number>): T => [...m].sort((p, q) => q[1] - p[1])[0]![0];
      for (const s of farFace({ h: f.h, length: f.length, side: !!f.side, family: most(fam), upper, lower })) {
        const c = colour[s.y0 > 1 ? 0 : 1]!;
        const at = ([[0, s.y0], [f.length, s.y0], [f.length, s.y1], [0, s.y1]] as const).map(([x, y]) => new THREE.Vector3(x, y, PROUD).applyMatrix4(f.frame));
        sheets.push({ mesh: most(mesh), at, n: new THREE.Vector3(0, 0, 1).transformDirection(f.frame), tile: tileLayer(s.tile), hash: Math.floor(hash01(f.seed, 241) * 200), u: s.u, v: s.v, color: c.slice(0, 3).map((q) => q / c[3]!) });
      }
    }
    return sheets;
  }
  /** How many sheets that took (debug). */
  faced = 0;

  /** `b` with how long its names are on their boards (step 247). */
  private spanned<B extends Building | null>(b: B): B {
    if (!b) return b;
    const of = (s: ShopSpec): ShopSpec => ({ ...s, span: this.spans.get(s.sign) });
    return { ...b, shop: { ...of(b.shop), row: b.shop.row?.map((p) => ({ ...p, shop: of(p.shop) })) } };
  }

  /** What the bake says a front is, read once. */
  private raw(f: Front): Building | null {
    if (f.raw !== undefined) return f.raw;
    if (f.splay) {
      const mate = f.party || f.mate!.custom ? null : this.specOf(f.mate!);
      return (f.raw = mate && { ...splayOf(mate, f.a, f.b, f.length, f.h), above: f.over, roofed: f.roofed, caps: f.over === undefined || f.roofed ? f.free : [false, false] });
    }
    f.raw = f.party ? null : this.spanned(this.read(f));
    // A side wall: the same building, with half the windows and no shop, door or window boxes.
    const S = GFX.side;
    if (f.raw && f.side) f.raw = { ...f.raw, bays: Math.max(1, Math.floor(f.raw.bays / 2)), boxes: false, giant: false, quoins: false, grand: f.raw.grand && 'plain', shop: { id: 'side', paint: 0, accent: 0, sign: hash01(f.seed, 137) < 0.5 ? this.sign(S.old[Math.floor(hash01(f.seed, 138) * S.old.length)]!, S.board, S.ink, true) : 'paint', goods: 'none', door: 0.5, lights: 0, riser: 0.5 } };
    // Step 343: the hall of the church with the tower has no chimneys, and buys nothing.
    if (f.raw && this.steeple) {
      const [nx, nz] = [(f.b[1] - f.a[1]) / f.length, -(f.b[0] - f.a[0]) / f.length];
      if (inRing(this.steeple.ring, (f.a[0] + f.b[0]) / 2 + nx * 0.4, (f.a[1] + f.b[1]) / 2 + nz * 0.4)) f.raw = { ...f.raw, stacks: false, shop: { ...f.raw.shop, sign: 'paint' } };
    }
    if (f.raw && f.low) f.raw = { ...f.raw, low: Math.min(f.behind, 9), office: undefined };
    return f.raw;
  }

  /** Step 360: the rooms of the shops about a short wall at a corner. */
  private roomsBy(f: Front): { a: XZ; b: XZ; depth: number; ends: [number, number] }[] {
    return this.around(f, 1.5).flatMap((o) => {
      const s = o.party || o.splay || o.custom || o.podium ? null : this.specOf(o);
      if (!s || !roomy(s, o)) return [];
      const [p, q] = this.given(o);
      return [{ a: o.a, b: o.b, depth: (s.shop.depth ?? GFX.room.depth) + 0.05, ends: [Math.max(p, ROOM_END) - 0.05, Math.max(q, ROOM_END) - 0.05] as [number, number] }];
    });
  }

  private curveEnds: XZ[] = [];

  /** Step 648: next to a curved corner a room draws in at the back, or its side wall stands in the curve's last window. */
  private besideCurve(f: Front, pinch: [number, number]): [number, number] {
    const meets = (p: XZ): boolean => this.curveEnds.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05);
    const { give } = GFX.quadrant.end;
    return f.custom ? pinch : [meets(f.a) ? Math.max(pinch[0], give) : pinch[0], meets(f.b) ? Math.max(pinch[1], give) : pinch[1]];
  }

  /** A front with its landmark and a room no deeper than its building: all but its corners (`make`). */
  private specOf(f: Front): Building | null {
    if (f.spec !== undefined) return f.spec;
    let spec = this.raw(f);
    if (spec && f.sig) spec = signed(spec, f, { mats: this.mats, sign: (t, b, i, s) => this.sign(t, b, i, s) }), spec = this.spanned(spec);
    // Step 115: a theatre is one house, however many fronts the bake gave it.
    if (spec && this.stage(f)) {
      const { i, n, first } = runOf(f, (o) => this.around(o, 1), (o) => this.stage(o));
      spec = { ...spec, theatre: { i, n, show: Math.floor(hash01(first, 115) * SHOWS.length), out: f.road < 4 ? 1.2 : 1.8 }, shop: { ...spec.shop, awning: undefined } };
    }
    // Where it shares a corner with another shop, it is one: whose room is whose there is worked out for one (`make`).
    if (spec?.shop.row && f.round?.some((o) => o && o.round?.includes(f) && this.raw(o) && roomy(this.raw(o)!, o))) spec = { ...spec, shop: { ...spec.shop, row: undefined } };
    if (spec && roomy(spec, f)) {
      // Half only where the front on the far face has a room of its own.
      const far = f.far && this.raw(f.far);
      const most = roomDepth(f.behind, !!far && roomy(far, f.far!), GFX.room);
      const walls = this.around(f, GFX.room.depth + 2).filter((o) => !o.party && !o.splay && !f.round?.includes(o) && !coveredBy(o, f));
      // (Where that would leave no room to speak of, the wall stays in it.)
      const free = wallWithin(f, most, walls);
      const depth = cornerDepth(free < GFX.room.corner.min ? most : free, this.corners(f), GFX.room.corner);
      const fit = roomPinch(f, depth, this.clear(f, spec), GFX.room);
      if (fit.depth < GFX.room.depth) spec = { ...spec, shop: { ...spec.shop, depth: fit.depth } };
      fit.pinch = this.besideCurve(f, fit.pinch);
      if (fit.pinch[0] || fit.pinch[1]) spec = { ...spec, shop: { ...spec.shop, pinch: fit.pinch } };
    }
    if (spec?.office && this.lobbied(f)) spec = { ...spec, office: { ...spec.office, ...this.hallOf(f, spec) } };
    let deep = spec ? windowRoom(f, this.indoors) : undefined;
    if (spec && f.splay && f.over === undefined) {
      // Step 323: at a sharp corner there is no room for a room.
      const back = behindWindow(f, spec.winW, this.indoors);
      if (back < GFX.splay.blind) spec = { ...spec, blind: true };
      // Step 360: nor for a door where the room of a shop round it stands.
      const niche = behindGlass(f, this.roomsBy(f), PW, 1.3);
      if (niche < 1.3) spec = { ...spec, shop: { ...spec.shop, niche } };
      else if (back < GFX.room.window) deep = Math.max(GFX.room.thin, back - 0.25);
    }
    if (spec && deep !== undefined) spec = { ...spec, win: { ...spec.win, deep } };
    const heaped = spec ? this.heaps.filter((p) => toSeg(p.x, p.z, f.a[0], f.a[1], f.b[0], f.b[1]) < 1).map((p) => ((p.x - f.a[0]) * (f.b[0] - f.a[0]) + (p.z - f.a[1]) * (f.b[1] - f.a[1])) / f.length) : [];
    if (spec && heaped.length) spec = { ...spec, heaped };
    if (spec && pinched(f, this.indoors, GFX.sides.close)) spec = { ...spec, close: true };
    if (spec && !f.splay && !f.podium && !f.low && f.over === undefined) {
      const named = this.names.at(f.a, f.b).map((n) => (n === null ? null : this.names.all.indexOf(n))) as [number | null, number | null];
      if (named.some((n) => n !== null)) spec = { ...spec, named };
    }
    return (f.spec = spec);
  }

  /** Step 309: is this an office's front with no shop? */
  private lobbied(f: Front): boolean {
    const b = f.party || f.side || f.splay || f.podium || f.custom || f.sig ? null : this.raw(f);
    return !!b?.office && b.shop.id === 'house';
  }

  /** The fronts of offices round the corners at its ends: the hall of the one that comes first has the corner. */
  private halls(f: Front): [Front | null, Front | null] {
    const at = (p: XZ): Front | null =>
      this.around({ a: p, b: p }, 0.6).find((o) => o !== f && Math.min(Math.hypot(o.a[0] - p[0], o.a[1] - p[1]), Math.hypot(o.b[0] - p[0], o.b[1] - p[1])) < 0.6 && Math.abs((o.b[0] - o.a[0]) * (f.b[0] - f.a[0]) + (o.b[1] - o.a[1]) * (f.b[1] - f.a[1])) / (o.length * f.length) < 0.9 && this.lobbied(o) && roomShare(o, 2, f, 2) > 0.02) ?? null;
    return [at(f.a), at(f.b)];
  }

  /** An office's ground floor is a hall as deep as there is room for (`office.ts`). */
  private hallOf(f: Front, spec: Building): Partial<Office> {
    const { deep, shallow, tower } = GFX.office.lobby;
    const most = f.h > tower[0] ? tower[1] : deep;
    const beside = this.halls(f);
    const given = beside.map((o, e) => {
      const hall = o && o.id < f.id ? this.specOf(o)?.office?.hall : undefined;
      return hall ? hallOver(f, o!, hall, shallow)[e]! : 0;
    }) as [number, number];
    const taken = given[0] + given[1] > 0;
    if (f.length - Math.max(0.3, given[0]) - Math.max(0.3, given[1]) < (taken ? 0.5 : 0)) return { given };
    const u = [(f.b[0] - f.a[0]) / f.length, (f.b[1] - f.a[1]) / f.length] as const;
    const mine = { a: [f.a[0] + u[0] * given[0], f.a[1] + u[1] * given[0]] as XZ, b: [f.b[0] - u[0] * given[1], f.b[1] - u[1] * given[1]] as XZ };
    const first = this.around(f, most).filter((o) => o.id < f.id && !beside.includes(o) && this.lobbied(o) && !coveredBy(o, f) && roomShare(o, most, f, most) > 0.02);
    const theirs = clearOf(f, first.map((o) => ({ a: o.a, b: o.b, deep: most })));
    const free = this.clear(f, spec);
    const hall = hallDepth(mine, Math.min(most, f.behind - GFX.room.back), shallow, (x, z) => free(x, z) && theirs(x, z));
    // Step 340: the shallow bays of a front with no hall draw in where the corner is sharp, and where the bays round it would stand in them: each has its half of the corner.
    const { pinch } = hall || taken ? { pinch: [0, 0] } : roomPinch(f, OFFICE_BAY, (x, z) => this.indoors(x, z) && beside.every((o) => !o || nearerTo(f, o, x, z)), { min: OFFICE_BAY, left: 0.1 }, [0.3, 0.3]);
    return { ...(pinch[0]! + pinch[1]! > 0.05 ? { pinch: pinch as [number, number] } : {}), hall: hall ?? (taken ? shallow : undefined), open: beside.map((o) => !!o && o.id > f.id) as [boolean, boolean], ...(taken ? { given } : {}) };
  }

  /** Is a place in the building and free for the room of `f`: of the hall of an arcade at a corner that is not square (step 258), and of a room round one (step 273). */
  private clear(f: Front, spec: Building): (x: number, z: number) => boolean {
    const by = this.around(f, GFX.room.depth).filter((o) => o !== f && !o.party && !o.splay && !f.round?.includes(o) && this.raw(o));
    const halls = spec.shop.goods === 'arcade' ? [] : by.filter((o) => this.raw(o)!.shop.to).map((o) => hallOf(o, this.specOf(o)!.shop.depth ?? GFX.room.depth, GFX.arcade.mouth, GFX.arcade.flank));
    // (An arcade gives way to nobody.)
    const rooms = spec.shop.to ? [] : by.filter((o) => !o.side && !this.raw(o)!.shop.to && roomy(this.raw(o)!, o) && !coveredBy(o, f));
    const free = clearOf(f, rooms.map((o) => ({ a: o.a, b: o.b, deep: roomDepth(o.behind, false, GFX.room) })));
    return (x, z) => this.indoors(x, z) && free(x, z) && !halls.some((h) => h(x, z));
  }

  /** Step 260: the shops on a front as `runAt` needs them, as much of each as is seen, and the fronts that carry on its wall, end to end or lapping it (step 268), read as it asks. */
  private boarded(f: Front): Boarded {
    const shop = f.party || f.side || f.splay || f.custom || f.sig || f.podium ? null : this.specOf(f)?.shop;
    const row = !shop || ['none', 'arcade', 'theatre'].includes(shop.goods) ? [] : (shop.row ?? [{ from: 0, to: f.length, shop }]);
    const seen = seenLengths(row, row.length ? this.behind(f) : [], GFX.signs.least);
    const beside = (e: 0 | 1): Boarded | null => {
      const o = this.beside(f, e);
      return o && this.beside(o, e ? 0 : 1) === f ? this.boarded(o) : null;
    };
    const said = row.length ? this.shops.saying(f.a, f.b) : [];
    return { parts: row.map((p, i) => ({ sign: p.shop.sign, length: seen[i]!, says: said.some((s) => `sg:${s.name}` === p.shop.sign && s.at >= p.from && s.at <= p.to) })), get prev() { return beside(0); }, get next() { return beside(1); } };
  }

  /** The front that carries on this one's wall at its start (0) or its end (1): the nearest, if there are more. */
  private beside(f: Front, e: 0 | 1): Front | null {
    let best: Front | null = null;
    let least = Infinity;
    for (const o of this.around(f, 1)) {
      if (o.party || o.side) continue;
      const d = e ? carriesOn(f, o) : carriesOn(o, f);
      if (d !== null && d < least) [best, least] = [o, d];
    }
    return best;
  }

  /** `spec` with the name of each of its shops only where that shop has it (step 260). */
  private named(f: Front, spec: Building): Building {
    const all = this.boarded(f);
    const blank = all.parts.map((_, i) => {
      const { lengths, says, at } = runAt(all, i);
      return !namesWhere(lengths, says, GFX.fronts.parade.names)[at];
    });
    if (!blank.includes(true)) return spec;
    const { row } = spec.shop;
    return { ...spec, shop: row ? { ...spec.shop, row: row.map((p, i) => ({ ...p, shop: { ...p.shop, blank: blank[i] } })) } : { ...spec.shop, blank: true } };
  }

  /** The stretches of this front that stand behind other buildings' shops. */
  private behind(f: Front): [number, number][] {
    if (f.splay || f.custom) return [];
    const spans: [number, number][] = [];
    for (const o of this.around(f, 1)) {
      const raw = !o.party && !o.splay && !o.custom && this.raw(o);
      const span = raw && (roomy(raw, o) || !o.side) && coveredBy(f, o);
      if (span) spans.push(span);
    }
    return joined(spans, f.length);
  }

  /** Step 374: what of this front's face stands behind others, of whatever kind. */
  private lappedBy(f: Front): Cut[] {
    if (f.splay || f.custom) return [];
    return [...this.around(f, 1)].flatMap((o) => (o === f || o.party || o.splay || o.custom ? [] : (lapped(f, o) ?? [])));
  }

  /** Step 699: between the windows of the fronts below `u`, for the brackets that carry it (`underpin.ts`). */
  private piersUnder(u: Underside): Pier[] {
    return [...new Set(u.edges.flatMap(([a, b]) => this.around({ a: [...a], b: [...b] }, 1)))].flatMap((f) => {
      const s = f.party || f.splay || f.custom || f.podium || f.over !== undefined ? null : this.specOf(f);
      return s && !s.office && !s.sig ? piersOf(f.a, f.b, s.bays, s.quoins || s.giant || s.grand ? 0.75 : 0.35) : [];
    });
  }

  /** The name of the theatre this is a front of, unless it is a landmark. */
  private stage(f: Front): string | null {
    if (f.party || f.side || f.podium || f.sig) return null;
    const s = this.raw(f)?.shop;
    return s?.goods === 'theatre' ? s.sign : null;
  }

  /** Step 129: the light of every lit shop on the map, for whoever is outside it (`lampPicture`). Reads every front once, as they would be anyway. */
  shopLights(): { at: number[]; reach: number[]; level: number[] } {
    const all: { at: number[]; reach: number[]; level: number[] } = { at: [], reach: [], level: [] };
    for (const f of this.fronts) {
      if (f.party || f.side) continue;
      const shop = this.raw(f)?.shop;
      if (!shop) continue;
      const on = (d: number): [number, number] => [f.a[0] + ((f.b[0] - f.a[0]) * d) / f.length, f.a[1] + ((f.b[1] - f.a[1]) * d) / f.length];
      for (const p of shop.row ?? [{ from: 0, to: f.length, shop }]) {
        const one = shopLights(on(p.from), on(p.to), p.shop);
        if (!one) continue;
        all.at.push(...one.at);
        all.reach.push(...one.reach);
        all.level.push(...one.level);
      }
    }
    return all;
  }

  /** The other fronts, of every kind, in the squares of `frontGrid` within `reach` m of this one. */
  private around(f: Pick<Front, 'a' | 'b'> & { id?: number }, reach: number): Front[] {
    const ids = new Set<number>();
    const [x0, x1] = [Math.min(f.a[0], f.b[0]) - reach, Math.max(f.a[0], f.b[0]) + reach];
    const [z0, z1] = [Math.min(f.a[1], f.b[1]) - reach, Math.max(f.a[1], f.b[1]) + reach];
    for (let x = Math.floor(x0 / 8); x <= Math.floor(x1 / 8); x++) for (let z = Math.floor(z0 / 8); z <= Math.floor(z1 / 8); z++) for (const id of this.frontGrid.get(`${x},${z}`) ?? []) ids.add(id);
    if (f.id !== undefined) ids.delete(f.id);
    return [...ids].map((id) => this.fronts[id]!);
  }

  /** The shops round the corners of this one, as they bear on how deep its room may be (`cornerDepth`). */
  private corners(f: Front): AtCorner[] {
    const shop = (o: Front | null | undefined): boolean => {
      const b = o && this.raw(o);
      return !!b && roomy(b, o!);
    };
    const out: AtCorner[] = [];
    const seen = new Set<Front>([f]);
    const D = GFX.room.depth;
    for (const o of f.round ?? []) {
      if (!o || seen.has(o) || !o.round?.includes(f) || !shop(o)) continue;
      seen.add(o);
      out.push({ length: o.length, kind: o.id < f.id ? 'before' : 'after', taken: o.round.filter((q) => q && q.id < o.id && q.round?.includes(o) && shop(q)).length });
    }
    // (An arcade's hall is a way through: the shop beside it gives way.)
    if (this.raw(f)?.shop.to) return out;
    for (const o of this.around(f, D)) {
      if (seen.has(o) || o.party || o.side || o.podium) continue;
      // Fronts on one line or back to back are not a corner.
      if (Math.abs((o.b[0] - o.a[0]) * (f.b[0] - f.a[0]) + (o.b[1] - o.a[1]) * (f.b[1] - f.a[1])) / (o.length * f.length) > 0.9) continue;
      if (Math.max(roomShare(f, D, o, D), roomShare(o, D, f, D)) > GFX.room.corner.meet && shop(o)) out.push({ length: o.length, kind: 'skew', taken: 0 });
    }
    return out;
  }

  /**
   * Round a corner from a shop that comes first (`f.round`), how much of each end of this one's room is that shop's: its
   * depth, where both have rooms and that one's front is long enough to close the side of this one's.
   */
  private given(f: Front): [number, number] {
    const out: [number, number] = [0, 0];
    const spec = this.specOf(f);
    if (!spec || !f.round || !roomy(spec, f)) return out;
    f.round.forEach((o, e) => {
      const other = o && o.id < f.id && o.round?.includes(f) ? this.specOf(o) : null;
      // (Step 422: not to one that has no room there itself, being behind a third house: there was nothing behind the glass.)
      if (other && roomy(other, o!) && o!.length >= (spec.shop.depth ?? GFX.room.depth) + 0.4 && !endHidden(this.behind(o!), o!.length, o!.round!.indexOf(f) as 0 | 1)) out[e] = other.shop.depth ?? GFX.room.depth;
    });
    return roomLeft(f.length, out[0], out[1]) >= 1 ? out : [0, 0];
  }

  /**
   * How far back the wall at end `e` of a front may come beside the shop: not into another shop's room (step 86). And where
   * it goes instead, if the corner is cut off.
   */
  private returned(f: Front, e: 0 | 1): { reach: number; over: number; join: [number, number] | null } {
    if (!f.free[e]) return { reach: RETURN, over: RETURN, join: null };
    const p = e ? f.b : f.a;
    const shops: { a: XZ; b: XZ; depth: number }[] = [];
    const faces: Front[] = [];
    const seen = new Set<number>([f.id]);
    for (let x = Math.floor((p[0] - RETURN - 1) / 8); x <= Math.floor((p[0] + RETURN + 1) / 8); x++)
      for (let z = Math.floor((p[1] - RETURN - 1) / 8); z <= Math.floor((p[1] + RETURN + 1) / 8); z++)
        for (const id of this.frontGrid.get(`${x},${z}`) ?? []) {
          const o = this.fronts[id]!;
          if (seen.has(id) || o.party) continue;
          seen.add(id);
          const spec = this.specOf(o);
          if (spec && !o.podium) faces.push(o);
          if (spec && roomy(spec, o)) shops.push({ a: o.a, b: o.b, depth: spec.shop.depth ?? GFX.room.depth });
        }
    const reach = returnReach(f, e, shops, RETURN);
    // (A short wall can be the side of a thin turret: no further than the building goes.)
    return { reach, over: Math.min(faceReach(f, e, faces, RETURN), f.splay || f.low ? indoorReach(f, e, this.indoors, RETURN) : RETURN), join: reach < RETURN ? cornerJoin(f, e, shops, this.indoors) : null };
  }

  /** Where the church tower stands, on a map that has it. */
  private steeple!: SteepleAt | null;
  /** By front, at which ends a passage's lining is its side (`linedEnds`). */
  private readonly lined = new Map<number, [boolean, boolean]>();
  /** Is this a passage under a house (`over.ts`)? */
  private passage: (x: number, z: number) => boolean = () => false;
  /** Old walls that wait for the rest of the fronts they run across. */
  private readonly waiting = new Waiting();
  private readonly leans = new Set<string>();
  private readonly way = new THREE.Vector3();
  private readonly arm = new THREE.Vector3();
  private readonly mid = new THREE.Box3();

  /** Front `f` stands in for old triangle `t`, which cell `c` hides from now on; not if one of its corners is in no rebuilt front. */
  private take(c: Cell, f: Front, t: number, corners: readonly THREE.Vector3[]): boolean {
    this.leans.clear();
    const way = corners.length ? this.way.subVectors(corners[1]!, corners[0]!).cross(this.arm.subVectors(corners[2]!, corners[0]!)).normalize() : undefined;
    if (way && Math.abs(way.y) < 0.5 && this.step(corners, way)) return false;
    if (f.cell !== c.key) this.leans.add(f.cell);
    this.whole = way && Math.abs(way.y) < 0.3 && !this.old.stacks.has(t) ? corners : null;
    for (const v of corners) {
      const g = this.liveAt(v, c.key, way);
      if (!g) return false;
      if (g.cell !== c.key) this.leans.add(g.cell);
    }
    // Step 263: nor a wall with nothing rebuilt at the middle of it: it may meet a new front at each end and be on its own between.
    // (Step 326: of the wall, not of this triangle, or its other half may answer otherwise.)
    if (way && Math.abs(way.y) < 0.5) {
      this.mid.setFromPoints(corners as THREE.Vector3[]);
      const { min, max } = this.mid;
      // (A sill, a ledge or a board, which has backs and ends, is not a wall.)
      const long = max.y - min.y < 1.5 ? 0 : Math.hypot(max.x - min.x, max.z - min.z);
      if (!this.liveAt(this.mid.getCenter(this.arm), c.key, way, true, long)) return false;
    }
    // (Step 359: both halves of a sheet go, or neither: `corners` are those of the whole.)
    const { tri, meshes } = this.old;
    const other = corners.length > 3 ? this.old.mate(t) : -1;
    // (Step 478: and a chimney of the bake's all at once, or what is left of it hangs in the air.)
    const stack = this.old.stacks.get(t)?.filter((h) => this.claim[h] === -1);
    for (const h of stack ?? (other >= 0 && this.claim[other] === -1 ? [t, other] : [t])) {
      this.claim[h] = f.id;
      this.waiting.gone(h);
      c.claimed.push(h);
      for (const k of this.leans) {
        const l = c.deps.get(k);
        if (l) l.push(h);
        else c.deps.set(k, [h]);
      }
      const mesh = meshes[tri.m[h]!]!;
      const list = c.hidden.get(mesh);
      if (list) list.push(tri.i[h]!);
      else c.hidden.set(mesh, [tri.i[h]!]);
    }
    return true;
  }

  /** Step 306: is p on the roof of a low store (`outhouse.ts`): this front's own, or one beside it? */
  private storeRoof(f: Front, p: THREE.Vector3): boolean {
    for (const o of f.low ? [f] : this.around(f, 1)) {
      if (!o.low || o.party) continue;
      const v = this.v.copy(p).applyMatrix4(o.inv);
      if (v.x > 0 && v.x < o.length && v.z < 0 && v.y > o.h - 1 && v.y < o.h + 1.5) return true;
    }
    return false;
  }

  /** Step 297: a wall for which nothing is built: see `stepAlone`. (The low ones are parts of shopfronts.) */
  private step(corners: readonly THREE.Vector3[], way: THREE.Vector3): boolean {
    if (Math.max(...corners.map((v) => v.y)) - Math.min(...corners.map((v) => v.y)) < 1.5) return false;
    const near = this.around({ a: [corners[0]!.x, corners[0]!.z], b: [corners[2]!.x, corners[2]!.z] }, 1.5).filter((o) => !o.party && o.over === undefined && !o.custom);
    return stepAlone(corners.map((v) => [v.x, v.z] as const), [way.x, way.z], near);
  }

  private readonly xz = new THREE.Vector2();
  /** Every front of this cell is made: the old walls that waited for one of them go with what it hides. */
  private late(c: Cell): void {
    // Step 636: only near its fronts can the answer have changed (no slab reaches further than `SLAB`): asking all of the map's was 6 ms a cell.
    const box = new THREE.Box2();
    for (const f of c.fronts) box.expandByPoint(this.xz.set(...f.a)).expandByPoint(this.xz.set(...f.b));
    box.expandByScalar(SLAB);
    this.waiting.again(
      (f) => this.live[f] === 1,
      (t, f) => {
        if (this.claim[t] !== -1) return true;
        return this.take(c, this.fronts[f]!, t, this.old.sheet(t));
      },
      (t) => box.intersectsBox(this.old.extent(t)),
    );
  }

  private make(c: Cell, f: Front): void {
    let t = performance.now();
    if (!f.fit) {
      f.fit = true;
      let spec = this.specOf(f);
      if (spec && f.round && roomy(spec, f)) {
        // The first of two has the corner; the other's room starts where that one's ends, and no wall stands between.
        const trim = this.given(f);
        const open: [boolean, boolean] = [trim[0] > 0, trim[1] > 0];
        f.round.forEach((o, e) => {
          if (o && o.id > f.id && o.round?.includes(f) && this.given(o)[o.round.indexOf(f)]! > 0) open[e] = true;
        });
        // What it gives up is that shop's front on this street (`ShopSpec.wing`): its paint and its name, not this one's.
        const wing = trim.map((t, e) => {
          const o = t > 0 ? f.round![e] : null;
          const shop = o ? this.specOf(o)?.shop : null;
          return shop ? { ...shop, blank: undefined, trim: undefined, open: undefined, past: undefined, wing: undefined, awning: undefined, row: undefined } : null;
        }) as [ShopSpec | null, ShopSpec | null];
        if (open[0] || open[1]) {
          // Where the corner is this shop's, its floor and its back wall go to the very end; where it is not, its side is in the other's room.
          const depth = spec.shop.depth ?? GFX.room.depth;
          const { pinch } = roomPinch(f, depth, this.clear(f, spec), { min: depth, left: GFX.room.left }, [open[0] ? 0.02 : ROOM_END, open[1] ? 0.02 : ROOM_END]);
          const own = this.besideCurve(f, pinch);
          const kept: [number, number] = [trim[0] ? 0 : own[0], trim[1] ? 0 : own[1]];
          const past = f.round.map((o, e) => (open[e] && !trim[e] && o ? pastEnd(f, o, e as 0 | 1, depth, kept[e]!) : null)) as [Past | null, Past | null];
          spec = { ...spec, shop: { ...spec.shop, trim, open, wing, past: past[0] || past[1] ? past : undefined, pinch: kept[0] || kept[1] ? kept : undefined } };
        }
      }
      // Step 552: what stands behind a lower house is wanted over that one's roof only. (A little under it: that roof lies behind a parapet.)
      const roof = spec && !f.sig && !f.low && f.over === undefined ? roofBefore(f, f.h, this.built, GFX.sides.shut) - KERB - GFX.sides.sunk : 0;
      if (spec && roof > 0) spec = { ...spec, under: roof };
      const laps = spec ? this.lappedBy(f) : [];
      if (spec && laps.length) spec = { ...spec, lapped: laps };
      const hidden = spec ? this.behind(f) : [];
      if (spec && hidden.length) {
        spec = { ...spec, hidden };
        // Its room ends where the other shop begins, with a wall of its own.
        const ends = [endHidden(hidden, f.length, 0), endHidden(hidden, f.length, 1)];
        if (ends[0] || ends[1]) spec = { ...spec, shop: { ...spec.shop, shown: [ends[0]!, f.length - ends[1]!] } };
        const { shop } = spec;
        const over = (e: 0 | 1): boolean => ends[e]! > (shop.trim?.[e] ?? 0);
        if (roomy(spec, f) && (over(0) || over(1)))
          spec = { ...spec, shop: { ...shop, trim: [over(0) ? ends[0]! : (shop.trim?.[0] ?? 0), over(1) ? ends[1]! : (shop.trim?.[1] ?? 0)], open: [!over(0) && !!shop.open?.[0], !over(1) && !!shop.open?.[1]], wing: [over(0) ? null : (shop.wing?.[0] ?? null), over(1) ? null : (shop.wing?.[1] ?? null)], pinch: [over(0) ? 0 : (shop.pinch?.[0] ?? 0), over(1) ? 0 : (shop.pinch?.[1] ?? 0)] } };
      }
      // Step 111: the way in is not behind a table.
      // (Step 459: nor behind rubbish.)
      if (spec && roomy(spec, f)) {
        const t = spec.shop.trim ?? [0, 0];
        const { row } = spec.shop;
        const [ux, uz] = [(f.b[0] - f.a[0]) / f.length, (f.b[1] - f.a[1]) / f.length];
        const own = f.length - t[0] - t[1];
        const taken = [...this.tables, ...this.heaps].map((p) => ({ along: (p.x - f.a[0]) * ux + (p.z - f.a[1]) * uz - t[0], out: Math.abs((p.z - f.a[1]) * ux - (p.x - f.a[0]) * uz) })).filter((p) => p.out < 1.2 && p.along > -1 && p.along < own + 1);
        if (taken.length && row) spec = { ...spec, shop: { ...spec.shop, row: row.map((p) => ({ ...p, shop: { ...p.shop, door: clearDoor(p.shop.door, p.to - p.from, taken.map((q) => q.along - p.from)) } })) } };
        else if (taken.length) spec = { ...spec, shop: { ...spec.shop, door: clearDoor(spec.shop.door, own, taken.map((p) => p.along)) } };
      }
      if (spec && spec.stacks !== false && !f.splay) spec = { ...spec, stacks: chimneySeats(f, this.roofed) };
      if (spec?.caps && (spec.caps[0] || spec.caps[1])) {
        if (!f.splay && f.over === undefined) spec = { ...spec, bare: [f.free[0] ? bareEnd(f, 0, this.indoors, RETURN) : 0, f.free[1] ? bareEnd(f, 1, this.indoors, RETURN) : 0] };
        const [p, q] = [this.returned(f, 0), this.returned(f, 1)];
        // At an end that stands behind another shop, or whose side is a passage's wall (step 341), only the wall over it is wanted.
        const lined = this.lined.get(f.id);
        if (hidden[0]?.[0] === 0 || lined?.[0]) [p.reach, p.join] = [0, null];
        if (hidden[hidden.length - 1]?.[1] === f.length || lined?.[1]) [q.reach, q.join] = [0, null];
        if (Math.min(p.reach, p.over, q.reach, q.over) < RETURN) spec = { ...spec, returns: [p.reach, q.reach], over: [p.over, q.over], joins: [p.join, q.join] };
      }
      if (spec) spec = this.named(f, spec);
      f.spec = spec;
    }
    this.worst.read = Math.max(this.worst.read, performance.now() - t);
    if (!f.spec && !f.custom) return;
    this.live[f.id] = 1;
    const spec = f.spec;
    const r = new Rng(f.seed * 7919);
    t = performance.now();
    const b = f.block!;
    const kit = (): Kit => {
      if (b.kit) return b.kit;
      b.kit = new Kit();
      b.kit.lean = true;
      b.kit.lite = GFX.fronts;
      return b.kit;
    };
    // A landmark's own parts draw on a stream of their own, so that they are the same wherever the front itself is made.
    const own = new Rng(f.seed * 7919 + 1);
    const curve = f.custom?.curve;
    if (f.custom) {
      if (curve && this.workers.length) b.curves.push(curve);
      else if (curve) quadrant(kit(), curve.chain, curve.kerb, new Rng(curve.seed));
    } else if (spec && this.workers.length) {
      b.parts.push({ frame: f.frame.elements.slice(), length: f.length, spec, seed: f.seed * 7919 });
      if (spec.sig) kit().at(f.frame, () => landmark(kit(), f.length, spec, own));
    } else if (spec) kit().at(f.frame, () => building(kit(), f.length, spec, r, own));
    this.worst.build = Math.max(this.worst.build, performance.now() - t);
    t = performance.now();
    // What it replaces: whatever touches this slab and lies wholly in slabs that are rebuilt.
    const p = new THREE.Vector3();
    const mx = (f.a[0] + f.b[0]) / 2;
    const mz = (f.a[1] + f.b[1]) / 2;
    const { tri } = this.old;
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const zx = -(f.b[1] - f.a[1]) / f.length;
    const zz = (f.b[0] - f.a[0]) / f.length;
    let beside: { a: XZ; b: XZ }[] | undefined;
    const besides = (): { a: XZ; b: XZ }[] => {
      const at = (q: XZ): XZ => [this.v.set(q[0], 0, q[1]).applyMatrix4(f.inv).x, this.v.z];
      return this.around(f, 2.5).filter((o) => !o.party).map((o) => ({ a: at(o.a), b: at(o.b) }));
    };
    this.old.near(mx, mz, f.length / 2 + 6, (t) => {
      if (this.claim[t] !== -1 || tri.ys[t * 2 + 1]! < 0.17) return;
      const corners = this.old.sheet(t);
      p.set(0, 0, 0);
      for (const v of corners) p.addScaledVector(v, 1 / corners.length);
      const canopy = spec?.shop.goods === 'theatre' && oldCanopy(corners.map((v) => v.clone().applyMatrix4(f.inv)), f.length);
      if (!canopy && !this.inSlab(f, p) && !corners.some((v) => this.inSlab(f, v)) && !across(corners, (q) => this.inSlab(f, q))) return;
      // Only what is seen from the street goes: a back wall or a side wall deeper than the face would leave the new
      // front an open shell from behind (Leo, 2 Dec: floating window boxes and shop rooms seen from a mews).
      e1.subVectors(corners[1]!, corners[0]!);
      e2.subVectors(corners[2]!, corners[0]!);
      e1.cross(e2).normalize();
      // Step 263: the ceiling of a passage is nobody's shop.
      if (!canopy && Math.abs(e1.y) > 0.9 && p.y > 2.5 && p.y < GROUND + 1 && this.passage(p.x, p.z)) return;
      if (Math.abs(e1.y) < 0.3 && this.lone.get(`${Math.floor(p.x / 8)},${Math.floor(p.z / 8)}`)?.some((w) => onLone(w, p.x, p.z, e1.x, e1.z))) return;
      // Step 478: what would hang in the air before it.
      if (p.y > 5 && !f.podium && !f.custom && !f.splay && f.over === undefined && leftHanging(corners.map((q) => this.v.copy(q).applyMatrix4(f.inv).clone()), f.length, (beside ??= besides()))) {
        this.take(c, f, t, []);
        return;
      }
      // Step 306: the roof of a low store, lean-to or flat, stays too.
      if (e1.y > 0.5 && p.y > 1.5 && this.storeRoof(f, p)) return;
      // Step 298: nor is a flat roof.
      if (!canopy && e1.y > 0.9 && p.y > GROUND + 1 && roofStays(f.h, f.length, p.y - KERB, e1.y, corners.map((q) => [this.v.copy(q).applyMatrix4(f.inv).x, this.v.z] as const))) return;
      const own = corners.map((q) => ({ y: q.y, z: this.v.copy(q).applyMatrix4(f.inv).z }));
      const depth = midDepth(own);
      const way = e1.x * zx + e1.z * zz;
      if (depth < -(way < -0.9 ? backAt(f.behind) : 1.1) && Math.abs(e1.y) < 0.5 && way < 0.5) return;
      if (!canopy && Math.abs(e1.y) < 0.5 && goesOff(own, way)) return;
      // Over a shop unit, what stands above it is not this front's to hide.
      if (f.podium && p.y > f.h + 0.6) return;
      // Nor what is in the mouth under it, or its ceiling; nor a wall that goes off at an angle from it.
      if (turned(f, e1)) return;
      if (f.over !== undefined && p.y < (f.roofed ? f.over + 0.2 : GROUND) + KERB) return;
      if (!this.take(c, f, t, canopy ? [] : corners)) this.waiting.add(t, f.id);
    });
    this.worst.hide = Math.max(this.worst.hide, performance.now() - t);
  }

  /** Hide what is too far off for contact shading to show (put back by the pass itself). */
  unshaded(cache: THREE.Object3D[]): void {
    for (const f of this.fades)
      for (const o of f.gone)
        if (o.visible) {
          o.visible = false;
          cache.push(o);
        }
    for (const c of this.cells.values()) {
      if (c.far <= SHADED) continue;
      for (const b of c.blocks)
        for (const g of [b.group, b.lite])
          if (g?.visible) {
            g.visible = false;
            cache.push(g);
          }
    }
  }

  /** Street fronts near the camera are still being built (the bench waits for this to clear). */
  get busy(): boolean {
    for (const c of this.cells.values()) if (c.far < NEAR && c.state !== 'ready') return true;
    return false;
  }

  /** Slowest single steps so far (ms): one front, one block put together (its full form, its lite form), one cell shown. */
  readonly worst = { make: 0, assemble: 0, full: 0, lite: 0, whole: 0, finish: 0, read: 0, build: 0, hide: 0 };

  /** Who is in the shops, and where there is somebody to be (only cells that are shown). */
  readonly keepers = new Keepers();
  /** Step 378: the builders on the scaffolding, who go home for the night. */
  readonly crew = new Keepers(SCAFFOLD.crew.most, SCAFFOLD.crew.reach, workwear);
  private builders!: readonly Standing[];
  /** Step 387: the window cleaners, by day. */
  readonly cleaners = new Keepers(CLEANERS.most, CLEANERS.reach, cleanerwear);
  private wipers!: readonly Standing[];
  private wiping = false;
  /** Step 390: the street sweepers, by day. */
  readonly sweepers = new Keepers(SWEEPERS.most, SWEEPERS.reach, sweeperwear);
  private brooms!: readonly Standing[];
  private sweeping = false;
  /** Step 391: outside the pubs, of an evening. */
  readonly drinkers = new Keepers(DRINKERS.most, DRINKERS.reach, drinkerwear);
  private pints!: readonly Standing[];
  private evening = false;
  /** Step 392: at the shop windows, while the shops are open. */
  readonly browsers = new Keepers(BROWSERS.most, BROWSERS.reach, browserwear);
  private lookers!: readonly Standing[];
  private open = false;
  /** Step 405: who plays in the street, and who has stopped to listen. */
  readonly buskers = new Keepers(BUSKERS.most, BUSKERS.reach, (i) => browserwear(i + BUSKERS.wear));
  private players!: readonly Standing[];
  private music = false;
  private atWork = false;
  /** Something happened at (x, z): those in the shops and at the tables look round. */
  notice(x: number, z: number): void {
    this.keepers.notice(x, z);
    this.crew.notice(x, z);
    this.cleaners.notice(x, z);
    this.sweepers.notice(x, z);
    this.drinkers.notice(x, z);
    this.browsers.notice(x, z);
    this.buskers.notice(x, z);
  }
  who(camera: THREE.Camera, hours: number): void {
    const on = hours >= SCAFFOLD.crew.hours[0]! && hours < SCAFFOLD.crew.hours[1]!;
    if (on !== this.atWork) this.crew.changed();
    this.atWork = on;
    this.crew.update(camera, () => (on ? this.builders : []), dissolveTime.value);
    const wipe = hours >= CLEANERS.hours[0]! && hours < CLEANERS.hours[1]!;
    if (wipe !== this.wiping) this.cleaners.changed();
    this.wiping = wipe;
    this.cleaners.update(camera, () => (wipe ? this.wipers : []), dissolveTime.value);
    const sweep = hours >= SWEEPERS.hours[0]! && hours < SWEEPERS.hours[1]!;
    if (sweep !== this.sweeping) this.sweepers.changed();
    this.sweeping = sweep;
    this.sweepers.update(camera, () => (sweep ? this.brooms : []), dissolveTime.value);
    const out = hours >= DRINKERS.hours[0] && hours < DRINKERS.hours[1];
    if (out !== this.evening) this.drinkers.changed();
    this.evening = out;
    this.drinkers.update(camera, () => (out ? this.pints : []), dissolveTime.value);
    const open = hours >= BROWSERS.hours[0] && hours < BROWSERS.hours[1];
    if (open !== this.open) this.browsers.changed();
    this.open = open;
    this.browsers.update(camera, () => (open ? this.lookers : []), dissolveTime.value);
    const music = hours >= BUSKERS.hours[0] && hours < BUSKERS.hours[1];
    if (music !== this.music) this.buskers.changed();
    this.music = music;
    this.buskers.update(camera, () => (music ? this.players : []), dissolveTime.value);
    const shut = isShut(hours);
    if (shut !== this.shut) this.keepers.changed();
    this.shut = shut;
    const share = Math.max(0.05, Math.round(tableShare(hours) * 20) / 20);
    if (share !== this.share) this.keepers.changed();
    this.share = share;
    // Step 467: the same for who drinks, has coffee, or shops.
    for (const t of ['drink', 'cafe', 'shop'] as const) {
      const now = Math.round(tradeShare(t, hours) * 20) / 20;
      if (now !== this.trades[t]) this.keepers.changed();
      this.trades[t] = now;
    }
    this.keepers.update(camera, this.places, dissolveTime.value);
  }
  /** Step 439: called with every kitchen fan there is, when streets come or go. */
  onVents: ((all: readonly Vent[]) => void) | null = null;
  private blow(): void {
    this.onVents?.([...this.cells.values()].flatMap((c) => (c.state === 'ready' ? c.blocks.flatMap((b) => b.vents) : [])));
  }
  private shut = false;
  /** Step 463: how many of the restaurants' tables are taken. */
  private share = 1;
  private readonly trades = { drink: 1, cafe: 1, shop: 1 };
  private readonly places = (): Standing[] => {
    const out: Standing[] = [...this.outside, ...(this.hall?.people ?? [])];
    for (const c of this.cells.values()) if (c.state === 'ready') for (const b of c.blocks) out.push(...b.people);
    // Step 424: behind a shutter that is down there is nobody.
    return out.filter((q) => !(this.shut && q.day) && (q.party ?? 0) < (q.trade ? this.trades[q.trade] : this.share));
  };

  /** GFX-MAP: workers that build fronts (none where there are no workers: a test, an old browser), and what each is on. */
  private readonly workers: { w: Worker; busy: number; since: number }[] = [];
  private readonly jobs = new Map<number, { c: Cell; b: Block; at: { busy: number } }>();
  private jobId = 0;
  /** What their silence is told by. */
  private readonly awake = new Awake();

  private hire(): void {
    if (!GFX.fronts.workers[1] || typeof Worker === 'undefined') return;
    for (let i = 0, n = hands(navigator.hardwareConcurrency); i < n; i++) {
      const w = new Worker(new URL('./frontWorker.ts', import.meta.url), { type: 'module' });
      // `since`: when it last answered, or was given work with none in hand (s).
      const at = { w, busy: 0, since: 0 };
      w.onmessage = (e: MessageEvent<FrontDone>) => {
        at.busy--;
        at.since = this.awake.at;
        this.extra.get(e.data.id)?.(e.data);
        this.extra.delete(e.data.id);
        const j = this.jobs.get(e.data.id);
        if (!j) return;
        this.jobs.delete(e.data.id);
        j.b.done = e.data;
      };
      // A worker that cannot start (or dies, or sends what cannot be read): no more are sent, and every cell part built
      // starts again on this thread, those not yet sent included (some of their fronts are set aside for a worker).
      w.onerror = w.onmessageerror = () => this.dismiss();
      this.workers.push(at);
    }
  }

  /** No more workers: every cell part built starts again on this thread. */
  private dismiss(): void {
    for (const o of this.workers) o.w.terminate();
    this.workers.length = 0;
    this.jobs.clear();
    this.extra.clear();
    this.hall?.again();
    for (const c of this.cells.values()) if (c.state === 'building') this.drop(c);
  }

  /** Step 723: what else a worker is building, and who waits for it. */
  private readonly extra = new Map<number, (done: FrontDone) => void>();
  private idlest(): { w: Worker; busy: number; since: number } | null {
    return this.workers.reduce<{ w: Worker; busy: number; since: number } | null>((p, q) => (p && p.busy <= q.busy ? p : q), null);
  }
  private post(job: Omit<FrontJob, 'id'>, done: (d: FrontDone) => void): void {
    const at = this.idlest();
    if (!at) return;
    const id = ++this.jobId;
    this.extra.set(id, done);
    if (at.busy++ === 0) at.since = this.awake.at;
    at.w.postMessage({ ...job, id });
  }

  /** Hand a block's fronts to whichever worker has least to do. */
  private send(c: Cell, b: Block): void {
    const at = this.idlest();
    if (!at) return;
    const job: FrontJob = { id: ++this.jobId, lite: GFX.fronts, only: ONLY_LITE, plan: this.plan ? [...this.plan] : [], fronts: b.parts, curves: b.curves };
    this.jobs.set(job.id, { c, b, at });
    b.away = true;
    if (at.busy++ === 0) at.since = this.awake.at;
    at.w.postMessage(job);
    b.parts = [];
    b.curves = [];
  }

  /** Take away what has finished dissolving by `now`. */
  private settle(now: number): void {
    for (let i = this.fades.length - 1; i >= 0; i--) {
      const f = this.fades[i]!;
      if (now < f.until) continue;
      for (const o of f.gone) {
        this.root.remove(o);
        o.traverse((m) => {
          if (m instanceof THREE.Mesh) m.geometry.dispose();
        });
      }
      if (f.back) this.old.hide(f.back, false);
      this.fades.splice(i, 1);
    }
  }

  /**
   * Step 145: the graphics card has lost everything it was given, and the fronts' numbers are no longer kept here
   * (`spend`): away with all of them at once, before anything is drawn, and they are built again as when first come upon.
   */
  anew(): void {
    for (const c of this.cells.values()) if (c.state !== 'idle') this.drop(c);
    this.hall?.again();
    this.settle(Infinity);
  }

  /** One block's meshes, in both forms, not yet in the scene. */
  private assemble(b: Block, at: THREE.Vector3): void {
    const t0 = performance.now();
    // What a worker built, and with it whatever had to be made here.
    const g = b.done ? Kit.meshes(b.done.full, this.mats, true) : new THREE.Group();
    if (b.kit && !ONLY_LITE) for (const o of [...b.kit.build(this.mats, this.plan).children]) g.add(o);
    const t1 = performance.now();
    const lite = b.done ? Kit.meshes(b.done.lite, this.mats, false) : new THREE.Group();
    if (b.kit) for (const o of [...b.kit.buildLite(this.mats, this.plan).children]) lite.add(o);
    const t2 = performance.now();
    b.people = [...(b.done?.people ?? []), ...(b.kit?.standing() ?? [])];
    b.vents = [...(b.done?.vents ?? []), ...(b.kit?.vents ?? [])];
    b.kit = null;
    b.done = null;
    // (No shadow before `update` says so: it is far off when it is first shown.)
    for (const o of g.children) (o.userData.casts = (o as THREE.Mesh).castShadow), (o.castShadow = false);
    // One dissolve value a mesh, not one a vertex: a change of form then uploads four numbers.
    for (const o of [...g.children, ...lite.children]) spend(((o as THREE.Mesh).geometry = dissolveWhole((o as THREE.Mesh).geometry)));
    this.worst.full = Math.max(this.worst.full, t1 - t0);
    this.worst.lite = Math.max(this.worst.lite, t2 - t1);
    this.worst.whole = Math.max(this.worst.whole, performance.now() - t2);
    b.group = g;
    b.lite = lite;
    // To the graphics card before it is in the scene: the form it will be shown in now, the other when it is shown.
    b.form = 'full';
    b.form = this.want(b, at);
    this.freight.send(numbers(b.form === 'full' ? g : lite));
    this.worst.assemble = Math.max(this.worst.assemble, performance.now() - t0);
  }

  private finish(c: Cell): void {
    const t0 = performance.now();
    this.late(c);
    // The new fronts dissolve in over a copy of the old ones dissolving out, each block in the form its distance asks for.
    const now = this.now();
    c.born = now;
    for (const b of c.blocks) {
      const g = b.group!;
      const lite = b.lite!;
      b.turned = now;
      const other = b.form === 'full' ? lite : g;
      other.visible = false;
      this.freight.send(numbers(other), true);
      for (const o of (b.form === 'full' ? g : lite).children) setDissolve((o as THREE.Mesh).geometry, now, 1);
      this.root.add(g, lite);
    }
    const ghost = this.old.ghost(c.hidden, now, -1);
    if (ghost) {
      this.root.add(ghost);
      this.fades.push({ until: now + DISSOLVE.town, gone: [ghost], back: null });
    }
    this.old.hide(c.hidden, true);
    c.state = 'ready';
    this.keepers.changed();
    this.blow();
    this.worst.finish = Math.max(this.worst.finish, performance.now() - t0);
  }

  private drop(c: Cell): void {
    const rid = (g: THREE.Group | null): void => {
      if (!g) return;
      this.root.remove(g);
      for (const o of g.children) free((o as THREE.Mesh).geometry);
    };
    if (c.state === 'ready') {
      // Out the way it came in: the fronts dissolve out over the old ones, which stay hidden under their copy till then.
      // Dropped before it had finished coming in: go out from where it had got to, not from whole.
      const now = this.now();
      const start = now - DISSOLVE.town * (1 - Math.min(1, (now - c.born) / DISSOLVE.town));
      const gone: THREE.Object3D[] = [];
      for (const b of c.blocks) {
        // The form on show goes out; the other at once (cells are dropped far beyond where the forms change over).
        const [shown, other] = b.form === 'full' ? [b.group, b.lite] : [b.lite, b.group];
        rid(other);
        if (!shown) continue;
        for (const o of shown.children) setDissolve((o as THREE.Mesh).geometry, start, -1);
        gone.push(shown);
      }
      const back = new Map([...c.hidden].map(([m, l]) => [m, [...l]] as [THREE.Mesh, number[]]));
      const ghost = this.old.ghost(back, start, 1);
      if (ghost) {
        this.root.add(ghost);
        gone.push(ghost);
      }
      this.fades.push({ until: start + DISSOLVE.town, gone, back });
    } else
      for (const b of c.blocks) {
        rid(b.group);
        rid(b.lite);
      }
    for (const f of c.fronts) this.live[f.id] = 0;
    for (const t of c.claimed) {
      if (this.live[this.claim[t]!]) this.waiting.add(t, this.claim[t]!);
      this.claim[t] = -1;
    }
    c.claimed.length = 0;
    c.hidden.clear();
    c.deps.clear();
    // Old walls other cells hid because this cell's fronts stood in for part of them: back they come.
    for (const o of this.cells.values()) {
      const back = o.deps.get(c.key);
      if (!back) continue;
      o.deps.delete(c.key);
      this.release(o, new Set(back));
    }
    for (const b of c.blocks) {
      b.group = b.lite = b.kit = b.done = null;
      b.people = [];
      b.vents = [];
      b.parts = [];
      b.curves = [];
      b.away = false;
      b.form = 'full';
    }
    // Anything a worker is still building for it is no longer wanted.
    for (const [id, j] of this.jobs) if (j.c === c) this.jobs.delete(id);
    c.state = 'idle';
    this.keepers.changed();
    this.blow();
  }

  /** Give these old triangles back from cell c: drawn again, free to be taken by whoever is rebuilt next. */
  private release(c: Cell, ts: Set<number>): void {
    const { tri, meshes } = this.old;
    const back = new Map<THREE.Mesh, number[]>();
    for (const t of ts) {
      if (this.claim[t] === -1) continue;
      if (this.live[this.claim[t]!]) this.waiting.add(t, this.claim[t]!);
      this.claim[t] = -1;
      const mesh = meshes[tri.m[t]!]!;
      const l = back.get(mesh);
      if (l) l.push(tri.i[t]!);
      else back.set(mesh, [tri.i[t]!]);
    }
    if (c.state === 'ready') {
      // Back in by dissolving, not at once (FB-1210-1).
      const now = this.now();
      const ghost = this.old.ghost(back, now, 1);
      if (ghost) this.root.add(ghost);
      this.fades.push({ until: now + DISSOLVE.town, gone: ghost ? [ghost] : [], back });
    }
    c.claimed = c.claimed.filter((t) => !ts.has(t));
    c.hidden.clear();
    for (const t of c.claimed) {
      const mesh = meshes[tri.m[t]!]!;
      const l = c.hidden.get(mesh);
      if (l) l.push(tri.i[t]!);
      else c.hidden.set(mesh, [tri.i[t]!]);
    }
    for (const [k, l] of c.deps) c.deps.set(k, l.filter((t) => !ts.has(t)));
  }

  /** What the bake made of this front. */
  /** What the old picture says a wall is made of, a vote for each triangle of it, and their colours. */
  private votes(f: Pick<Front, 'a' | 'b' | 'length' | 'inv' | 'low' | 'h'>): { fam: Map<string, number>; tint: number[]; tn: number } {
    const { tri } = this.old;
    const v = new THREE.Vector3();
    const fam = new Map<string, number>();
    let tint = [0, 0, 0];
    let tn = 0;
    this.old.near((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, f.length / 2 + 2, (t) => {
      v.set(tri.c[t * 3]!, tri.c[t * 3 + 1]!, tri.c[t * 3 + 2]!).applyMatrix4(f.inv);
      if (v.x < 0 || v.x > f.length || v.z < -0.6 || v.z > 1.6 || v.y < 0.2) return;
      const fm = family(tri.layer[t]!);
      if (fm && (f.low ? v.y < f.h - 0.3 && v.z > -0.1 && v.z < 0.1 : v.y > 4.5)) {
        fam.set(fm, (fam.get(fm) ?? 0) + 1);
        const k = Math.max(tri.col[t * 3]!, tri.col[t * 3 + 1]!, tri.col[t * 3 + 2]!, 0.01);
        tint = tint.map((q, i) => q + tri.col[t * 3 + i]! / k);
        tn++;
      }
    });
    return { fam, tint, tn };
  }

  private ofHouse?: Map<number, Front[]>;

  /** Step 751: the same of the rest of its house, for a wall the old picture says nothing of. */
  private votesOfHouse(f: Front): Map<string, number> {
    if (!this.ofHouse) {
      this.ofHouse = new Map();
      for (const o of this.fronts) if (!o.party && !o.splay) put(this.ofHouse, o.house, o);
    }
    const sum = new Map<string, number>();
    for (const o of this.ofHouse.get(f.house) ?? []) if (o !== f) for (const [k, n] of this.votes(o).fam) sum.set(k, (sum.get(k) ?? 0) + n);
    return sum;
  }

  private read(f: Front): Building | null {
    const own = this.votes(f);
    const { whole } = f;
    const all = whole ? this.votes({ ...f, a: whole[0], b: whole[1], length: Math.hypot(whole[1][0] - whole[0][0], whole[1][1] - whole[0][1]), inv: wallFrame(whole[0], whole[1], 0).frame.invert() }) : own;
    const { tint, tn } = all.tn > 0 ? all : own;
    const familyName = elected([all.fam, own.fam, own.fam.size || all.fam.size ? own.fam : this.votesOfHouse(f)]);
    // (Not on round a corner into the crack beside the next building.)
    const { glass, boards, awning } = this.shops.on(f.a, f.b, !f.party && !f.side && !shutIn(f, this.indoors, GFX.sides.shut));
    const { type, name } = readShop(glass, boards);
    const r = new Rng(f.seed * 31 + 7);
    const col = tn > 0 ? new THREE.Color(tint[0]! / tn, tint[1]! / tn, tint[2]! / tn) : new THREE.Color(1, 1, 1);
    const b = inYard(this.style(familyName, col, f, r, type, name, awning), f);
    // Step 152: more than one shop on it. (A landmark is one house.)
    const row = f.sig ? null : parade(this.shops.along(f.a, f.b), f.length);
    if (row && b.shop.goods !== 'none') b.shop.row = row.map((p, i) => ({ from: p.from, to: p.to, shop: this.shop(p.type, p.name, new Rng(f.seed * 31 + 11 + i), p.canvas) }));
    // Step 245: under a modern block, a modern shop. (A landmark is as it was drawn.)
    if (b.office && !f.sig) for (const s of [b.shop, ...(b.shop.row ?? []).map((p) => p.shop)]) {
      s.modern = plateOf(s.goods, b.office, f.house);
      if (s.modern) s.riser = GFX.plate.foot;
    }
    for (const p of b.shop.row ?? [{ from: 0, to: f.length, shop: b.shop }]) if (p.shop.goods === 'arcade') p.shop.to = this.wayOut(f, p.from, p.to);
    return b;
  }

  /** The board in the mouth of the arcade whose way in is on this wall, from `from` to `to` m along it: the street its other end is in. */
  private wayOut(f: Front, from: number, to: number): string | undefined {
    const [ux, uz] = [(f.b[0] - f.a[0]) / f.length, (f.b[1] - f.a[1]) / f.length];
    for (const v of this.arcades) {
      const [dx, dz] = [v.x - f.a[0], v.z - f.a[1]];
      const d = dx * ux + dz * uz;
      // (Its place is out on the pavement, and it faces the way this wall does.)
      if (d < from || d >= to || Math.abs(dz * ux - dx * uz) > 3 || Math.abs(Math.sin(v.h) * ux - Math.cos(v.h) * uz) > 0.35) continue;
      const far = this.arcades.find((o) => o.id === v.link);
      if (far) return this.sign(`TO ${far.street.toUpperCase()}`, ARCADE_LOOK.paint, ARCADE_LOOK.ink, true);
    }
    return undefined;
  }

  private style(fam: string, tint: THREE.Color, f: Front, r: Rng, type: ShopTypeId | null, name: string | null, awning: NavShop[6]): Building {
    const W = (dress: WindowStyle['dress'], panes: readonly [number, number], frame: number, stone: string, stoneColor: number, arch?: number): WindowStyle => ({ dress, panes, frame, stone, stoneColor, arch, guard: r.next() < 0.25 });
    const white = 0xf0ede4;
    const pale = tint.clone().lerp(new THREE.Color(1, 1, 1), 0.25).getHex();
    const tall = f.h - 0.14;
    const storeys = Math.max(1, Math.min(6, Math.floor((tall - 4.6) / 3.05)));
    const bays = Math.max(1, Math.round((f.length - 0.9) / (fam === 'glass' || fam === 'concrete' ? 1.9 : 1.75)));
    const winW = Math.max(0.75, Math.min(fam === 'glass' ? 1.6 : 1.25, ((f.length - 0.9) / bays) * 0.58));
    const base = { a: f.a, b: f.b, h: f.h, bays, storeys, winW, quoins: false, giant: false, bands: false, boxes: r.next() < 0.3 } as const;
    let b: Omit<Building, 'shop'>;
    switch (fam) {
      case 'red':
      case 'warehouse':
        b = { ...base, wall: 'brickRed', wallColor: 0xffffff, win: W(fam === 'warehouse' ? 'flat' : 'arch', fam === 'warehouse' ? [3, 3] : [3, 2], r.next() < 0.6 ? white : 0x22302a, 'portland', 0xe6dece, GFX.redBrick.arch), trim: 'portland', trimColor: 0xe6dece, top: 'dentil', bands: r.next() < 0.6 };
        break;
      case 'sooty':
        b = { ...base, wall: 'brickSoot', wallColor: 0xffffff, win: W('flat', [3, 2], white, 'portland', 0xcfc6b4, GFX.redBrick.sooty), trim: 'portland', trimColor: 0xc9c0ae, top: 'none' };
        break;
      case 'stucco':
      case 'painted':
      case 'tudor':
        b = { ...base, wall: 'stuccoWhite', wallColor: pale, win: W(r.next() < 0.3 ? 'pediment' : 'architrave', [2, 2], white, 'stuccoWhite', 0xf4f0e4), trim: 'stuccoWhite', trimColor: 0xf6f2e8, top: r.next() < 0.5 ? 'bracket' : 'dentil', bands: true };
        break;
      case 'portland':
      case 'circus':
      case 'palace':
        b = { ...base, wall: 'portland', wallColor: 0xffffff, win: W('key', [2, 2], r.next() < 0.5 ? 0x15171a : white, 'portland', 0xf2ebdb), trim: 'portland', trimColor: 0xf0e8d6, top: 'bracket', giant: fam !== 'portland' && f.length > 6, quoins: fam === 'portland' && r.next() < 0.4 };
        {
          const g = f.length > 3.6 ? grandOf(fam, f.h, storeys, f.house) : undefined;
          if (g) b = { ...b, grand: g, giant: false, quoins: false, boxes: false, winW: grandWindow(g, (f.length - 1.5) / bays) };
        }
        break;
      case 'glass':
      case 'concrete':
        b = { ...base, wall: 'concrete', wallColor: 0xffffff, win: W('plain', fam === 'glass' ? [1, 1] : [2, 1], 0x22262a, 'concrete', 0xd8d6d0), trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', boxes: false };
        break;
      default:
        b = { ...base, wall: 'brickStock', wallColor: 0xffffff, win: W('flat', [3, 2], r.next() < 0.7 ? white : 0x2a3a3a, 'portland', 0xe2dac8, GFX.redBrick.arch), trim: 'portland', trimColor: 0xe2dac8, top: r.next() < 0.5 ? 'none' : 'dentil' };
    }
    const office = fam === 'glass' || fam === 'concrete' ? officeOf(fam, f.h, f.length, f.house) : undefined;
    return { ...b, office, podium: f.podium, caps: f.free, shop: this.shop(type, name, r, awning) };
  }

  private shop(type: ShopTypeId | null, name: string | null, r: Rng, awning: NavShop[6]): ShopSpec {
    if (name && isArcade(name)) return { id: 't_arcade', paint: ARCADE_LOOK.paint, accent: ARCADE_LOOK.ink, sign: this.sign(name, signOf(name, ARCADE_LOOK.paint, ARCADE_LOOK.ink, true).board, signOf(name, ARCADE_LOOK.paint, ARCADE_LOOK.ink, true).ink, true), goods: 'arcade', door: 0.5, lights: 3, riser: 0.5 };
    if (!type) return { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 };
    const t = shopType(type);
    const label = name ?? t.names[r.int(Math.max(1, t.names.length))] ?? type.toUpperCase();
    const look = signOf(label, t.board, t.ink, t.serif === true);
    const sign = this.sign(label, look.board, look.ink, t.serif === true);
    const d = t.display;
    const goods = goodsFor(d, type);
    const house = goods === 'theatre' ? coloursOf(label) : undefined;
    // The one it has from far off (step 152: it was drawn by lot, so changed colour as it came near).
    const canvas = CANVASES[Math.max(0, awning - 1)]!;
    return {
      id: `t_${type}`, paint: house?.door ?? t.frame, accent: look.ink, board: look.board, sign, goods, door: t.door === 'left' ? 0.15 : t.door === 'right' ? 0.85 : 0.5, lights: 3 + r.int(3), riser: Math.max(0.2, t.riser),
      awning: awning ? { a: canvas.cloth, b: canvas.edge, drop: 0.5, plain: awning > STRIPED || undefined } : undefined, stock: t.goods?.map((g) => g[2]), room: house?.wall ?? t.room,
    };
  }

  /** Tables outside the shops. */
  private tables!: readonly NavProp[];
  /** Step 409: the rubbish put out, which no railings may go through. */
  private heaps!: readonly NavProp[];
  /** Step 472. */
  private names!: StreetNames;
  private outside!: readonly Standing[];
  private arcades!: readonly NavVenue[];
  private book: SignBook | null = null;

  /** How much of each fascia has letters on it (`signSheet`). */
  private readonly spans = new Map<string, number>();

  /** A fascia, lettered by a signwriter, for any name, in the colours given (`src/map/signs.ts` has the letters, and a shop's own colours). */
  private sign(text: string, board: number, ink: number, serif: boolean): string {
    const key = `sg:${text}`;
    if (this.mats.has(key)) return key;
    const size = GFX.merge.signs;
    const look = { ...signOf(text, board, ink, serif), board, ink };
    const map = panel(size.w, size.h, (g, w, h) => void this.spans.set(key, paintSign(g, w, h, text, look)));
    const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, ...SIGN_LOOK });
    mat.userData.glows = GFX.merge.signGlows;
    dissolvable(mat);
    this.mats.set(key, mat);
    // GFX-MAP: a layer of the shared picture, so that a block's fascias are one draw.
    if (this.plan) {
      const c = map.image as HTMLCanvasElement;
      this.book ??= new SignBook(this.mats, this.plan, GFX.merge.signs, GFX.merge.signs.first);
      const added = this.book.add(key, c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, c.width, c.height, mat);
      // (MOBILE: it is drawn out of the book from now on: 250 canvases.)
      if (added && TOUCH) c.width = c.height = 0;
    }
    return key;
  }
}

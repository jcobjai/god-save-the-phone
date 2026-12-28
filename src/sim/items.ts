import { ITEMS, VERSUS } from '../config';
import type { Rng } from '../core/rng';
import { edgeDepth } from '../map/edge';
import type { LocalRect } from '../map/projection';
import type { RoadEdge } from '../map/types';
import type { GraphPaths, PathPoint } from './PavementPaths';
import { type Ball, type Bird, MATCH_KINDS } from './matchItems';
import type { LosTest } from './RoadMover';

/** ITEMS (D-036): one-use things found in the road; the last four only in a match (`MATCH_KINDS`). */
export type ItemKind = 'banana' | 'hands' | 'queue' | 'stand' | 'feed' | 'ball' | 'horn' | 'vest' | 'bird';
/** Free Roam's. */
export const ITEM_KINDS: readonly ItemKind[] = ['banana', 'hands', 'queue', 'stand', 'feed'];

/** Somewhere a thing lies, and what it is just now. */
export interface ItemSpot {
  x: number;
  z: number;
  kind: ItemKind;
  /** Seconds until something lies there again (0: it does). */
  wait: number;
}

export interface Skin {
  x: number;
  z: number;
  left: number;
  /** How long it has lain there (s). */
  age: number;
  /** Who has gone over it already (`PoliceUnit.who`): nobody goes over the same one twice. */
  had: number[];
}

/** A queue: the sign, which way the line runs from it, and who has each place (-1: nobody). */
export interface Line {
  x: number;
  z: number;
  /** The way those in it face. */
  heading: number;
  left: number;
  places: { x: number; z: number; ped: number; unit: number }[];
}

export interface Flock {
  x: number;
  z: number;
  left: number;
}

/** What may lie there, and how often each does. */
export interface Lot {
  kinds: readonly ItemKind[];
  weights: Partial<Record<ItemKind, number>>;
}
const STREET: Lot = { kinds: ITEM_KINDS, weights: ITEMS.weights };
const MATCH: Lot = { kinds: MATCH_KINDS, weights: VERSUS.items.weights };

/** Along the roads, well apart, a little to the left of the middle, and never by one of `avoid`, down an alley or by the edge of the map. */
export function placeItems(roads: GraphPaths<RoadEdge>, bounds: LocalRect, avoid: readonly { x: number; z: number }[], rng: Rng, match = false): ItemSpot[] {
  const S = ITEMS.spots;
  const spacing = match ? VERSUS.items.spacing : S.spacing;
  const out: ItemSpot[] = [];
  const pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };
  const through = joined(roads.graph.edges);
  for (const s of roads.samples()) {
    if (roads.graph.edges[s.edge]!.alley || !through.has(s.edge) || edgeDepth(bounds, s.x, s.z) < S.edge) continue;
    if (out.some((o) => (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < spacing ** 2)) continue;
    if (avoid.some((o) => (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < S.clear ** 2)) continue;
    roads.pointAt(s.edge, s.dist, pt);
    out.push({ x: pt.x + pt.tz * S.beside, z: pt.z - pt.tx * S.beside, kind: another(rng, undefined, match ? MATCH : STREET), wait: 0 });
  }
  return out;
}

/** The roads that can be ridden to from one another: most of them. A corner of the map cut off by its edge is a road nobody can reach. */
function joined(edges: readonly { a: number; b: number }[]): Set<number> {
  const at = new Map<number, number[]>();
  edges.forEach((e, i) => {
    for (const n of [e.a, e.b]) at.set(n, [...(at.get(n) ?? []), i]);
  });
  const seen = new Set<number>();
  let best = new Set<number>();
  edges.forEach((_, from) => {
    if (seen.has(from)) return;
    const group = new Set([from]);
    // (A set is walked to its end, with what is added on the way.)
    for (const i of group) for (const n of [edges[i]!.a, edges[i]!.b]) for (const j of at.get(n)!) group.add(j);
    for (const i of group) seen.add(i);
    if (group.size > best.size) best = group;
  });
  return best;
}

/** What turns up, never `last` again. */
export function another(rng: Rng, last?: ItemKind, lot: Lot = STREET): ItemKind {
  const list = lot.kinds.filter((k) => k !== last);
  let r = rng.next() * list.reduce((sum, k) => sum + lot.weights[k]!, 0);
  for (const k of list) if ((r -= lot.weights[k]!) < 0) return k;
  return list[list.length - 1]!;
}

/** A sign at (x, z), and a line from it: behind a rider going `heading`, or whichever way there is most room. */
export function planLine(x: number, z: number, heading: number, los: LosTest): Line {
  const Q = ITEMS.queue;
  let best: Line | null = null;
  for (const turn of Q.turns) {
    const h = heading + turn;
    const places: Line['places'] = [];
    for (let i = 0; i < Q.places; i++) {
      const d = Q.first + i * Q.gap;
      const at = { x: x - Math.sin(h) * d, z: z + Math.cos(h) * d };
      if (!los(x, z, at.x, at.z)) break;
      places.push({ ...at, ped: -1, unit: -1 });
    }
    if (!best || places.length > best.places.length) best = { x, z, heading: h, left: Q.lasts, places };
    if (best.places.length === Q.places) break;
  }
  return best!;
}

/** Whether the birds are between (ax, az) and (bx, bz). */
export function screened(f: Flock, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const k = Math.max(0, Math.min(1, ((f.x - ax) * dx + (f.z - az) * dz) / (dx * dx + dz * dz || 1)));
  return (ax + dx * k - f.x) ** 2 + (az + dz * k - f.z) ** 2 < ITEMS.feed.hides ** 2;
}

/** What lies about, what the rider has, and what is going on because of it. */
export class Items {
  /** The oldest first. */
  readonly held: ItemKind[] = [];
  readonly skins: Skin[] = [];
  line: Line | null = null;
  flock: Flock | null = null;
  /** VERSUS (D-045): on their way to somebody; seconds left in the vest. */
  readonly balls: Ball[] = [];
  bird: Bird | null = null;
  vest = 0;
  /** Seconds the street still stands, and the Patrol with it; and seconds the Patrol still queues. */
  still = 0;
  patrolStill = 0;
  patrolLine = 0;
  /** Signs and anthems the Patrol has fallen for in this chase. */
  private wise = 0;
  /** That there is no room has been said, and is not said again until there has been some. */
  private told = false;

  /** What lies about where it is being ridden. */
  spots: readonly ItemSpot[];
  /** A match's things and their own stream of chance, while there is one. */
  private match: Rng | null = null;

  constructor(
    private readonly street: readonly ItemSpot[],
    private readonly rng: Rng,
  ) {
    this.spots = street;
  }

  /** VERSUS: these lie about instead, chosen by `rng`; (null) the street's own again. */
  lay(spots: readonly ItemSpot[] | null, rng: Rng | null = null): void {
    this.spots = spots ?? this.street;
    this.match = spots ? rng : null;
  }

  /** One tick of what lies about: what the rider picked up, `full` the first time there is no room for something, or null. */
  find(dt: number, x: number, z: number, able: boolean): ItemKind | 'full' | null {
    let got: ItemKind | 'full' | null = null;
    if (this.held.length < ITEMS.hold) this.told = false;
    for (const s of this.spots) {
      if (s.wait > 0) {
        s.wait = Math.max(0, s.wait - dt);
        continue;
      }
      if (!able || (s.x - x) ** 2 + (s.z - z) ** 2 > ITEMS.spots.radius ** 2) {
        continue;
      }
      if (this.held.length >= ITEMS.hold) {
        if (!this.told) got = 'full';
        this.told = true;
        continue;
      }
      got = s.kind;
      this.held.push(s.kind);
      s.kind = this.match ? another(this.match, s.kind, MATCH) : another(this.rng, s.kind);
      s.wait = this.match ? VERSUS.items.again : ITEMS.spots.again;
    }
    return got;
  }

  /** One tick of what is going on; returns what has just finished. */
  tick(dt: number, stars: number): ItemKind[] {
    const over: ItemKind[] = [];
    if (stars === 0) this.wise = 0;
    for (let i = this.skins.length - 1; i >= 0; i--) {
      this.skins[i]!.age += dt;
      if ((this.skins[i]!.left -= dt) <= 0) this.skins.splice(i, 1);
    }
    this.patrolStill = Math.max(0, this.patrolStill - dt);
    this.patrolLine = Math.max(0, this.patrolLine - dt);
    if (this.vest > 0 && (this.vest = Math.max(0, this.vest - dt)) === 0) over.push('vest');
    if (this.still > 0 && (this.still = Math.max(0, this.still - dt)) === 0) over.push('stand');
    if (this.line && (this.line.left -= dt) <= 0) {
      this.line = null;
      this.patrolLine = 0;
      over.push('queue');
    }
    if (this.flock && (this.flock.left -= dt) <= 0) {
      this.flock = null;
      over.push('feed');
    }
    return over;
  }

  drop(x: number, z: number): void {
    this.skins.push({ x, z, left: ITEMS.banana.lies, age: 0, had: [] });
  }

  queue(line: Line): void {
    this.line = line;
    this.patrolLine = this.fooled(line.left);
  }

  stand(): void {
    this.still = ITEMS.stand.lasts;
    this.patrolStill = this.fooled(ITEMS.stand.lasts);
  }

  feed(x: number, z: number): void {
    this.flock = { x, z, left: ITEMS.feed.lasts };
  }

  /** How long the Patrol goes along with it. */
  private fooled(seconds: number): number {
    return seconds * ITEMS.wise ** this.wise++;
  }

  /** Whatever is going on stops. What is held is kept. */
  clear(): void {
    this.skins.length = 0;
    this.line = this.flock = null;
    this.still = this.patrolStill = this.patrolLine = this.wise = this.vest = 0;
  }

  /** A new programme. */
  reset(): void {
    this.clear();
    this.balls.length = 0;
    this.bird = null;
    this.held.length = 0;
    for (const s of this.spots) s.wait = 0;
  }
}

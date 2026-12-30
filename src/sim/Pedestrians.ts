import type { Streets } from '../map/streets';
import type { Drops } from '../map/drops';
import type { LocalRect } from '../map/projection';
import { edgeDepth, edgeStops } from '../map/edge';
import { STUNTS, ACTS, EDGE, ITEMS, LIGHTS, PEDS, PEOPLE_STREET, REACT, SAID, STAIRS, VERSUS } from '../config';
import { Rng } from '../core/rng';
import { angleDelta } from './bikeModel';
import { hash01 } from '../map/geom2d';
import type { NavData, PavementEdge } from '../map/types';
import type { Lights } from './lights';
import { type PhoneTier, rollTier } from './carry';
import { CrowdGrid } from './crowdGrid';
import type { Line } from './items';
import { sidestep } from './round';
import { type StairBlock, inBlock, roundBlock } from './stairs';
import { brushLevel, stepToward } from './brush';
import { Surface, blankSurface } from './surface';
import { type PathPoint, type PathSample, PavementPaths } from './PavementPaths';

export type PedState = 'idle' | 'walk' | 'using_phone' | 'alarmed' | 'knocked' | 'chase' | 'film' | 'return';
/** What someone does about a snatch. Independent of everything about how they look. */
export type Reaction = 'oblivious' | 'chaser' | 'hero' | 'filmer';
export const PED_STATES: readonly PedState[] = ['idle', 'walk', 'using_phone', 'alarmed', 'knocked', 'chase', 'film', 'return'];

export interface Ped {
  active: boolean;
  state: PedState;
  /** Seconds left in a timed state (idle, alarmed, knocked). */
  timer: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** Previous tick, for render interpolation. */
  px: number;
  py: number;
  pz: number;
  pheading: number;
  /** Where they are on the pavement graph. */
  edge: number;
  /** Step 218: the crossing they stand at, until the lights let them over it (-1: none). */
  waitFor: number;
  dist: number;
  dir: 1 | -1;
  lane: number;
  /** Where they walk across a closed street, from its left side (-1) to its right (1). */
  wide: number;
  /** Cruising speed and current speed (m/s). */
  baseSpeed: number;
  speed: number;
  hasPhone: boolean;
  /** What sort it is: there for anyone to see on the screen. */
  tier: PhoneTier;
  react: Reaction;
  /** How a fright shows (0 run, 1 freeze, 2 point, 3 cower, 4 stepped clear of the bike). */
  flinch: number;
  /** Stable appearance seed. */
  look: number;
  /** Walk-cycle phase (radians). */
  phase: number;
  /** Shove from a bike hit, decaying. */
  pushX: number;
  pushZ: number;
  /** Away from the pavement graph (filmers use it for "can see the rider"). */
  offPath: boolean;
  /** 0 = upright, 1 = on the floor (eased by the sim so the view can just read it). */
  down: number;
  /** On the knees, getting up (0..1; FB-1211-19). */
  kneel: number;
  /** Watching a street act (STAGE-DIALS): its spot in the ring, -1 not, -2 leaving after a fright; and for how long more. */
  watch: number;
  watchT: number;
  /** ITEMS: in a queue, or on the way back from one: off the pavement and not in anybody's audience. */
  queue: boolean;
  /** FB-1211-8: seconds until a fright seen elsewhere reaches them (0: none pending), and where it came from. */
  alarmIn: number;
  alarmX: number;
  alarmZ: number;
  /** This fright's running speed, as a share of `PEDS.alarmedSpeed`. */
  pace: number;
  /**
   * GFX-LIFE, the bike coming past. `brush`: what it is doing to them now (0 nothing, 1 a look, 2 a step aside, 3 a jump
   * clear) for `brushT` s more; `brushIn`: how long it has been coming; `nerve`: their own delay before they react.
   * `offX/Z`: where they have stepped to from their lane, on the way to `goalX/Z` at `offSpeed`; `shift`: the ground speed of
   * that step this tick (the legs go by it). `gazeX/Z`: what they are looking at.
   */
  brush: number;
  brushT: number;
  brushIn: number;
  nerve: number;
  offX: number;
  offZ: number;
  goalX: number;
  goalZ: number;
  offSpeed: number;
  shift: number;
  gazeX: number;
  gazeZ: number;
  /** GFX-LIFE: sideways off their lane to get round somebody (m, positive right), where that is heading, how long until they come back, and the shoulder turned (-1 to 1). */
  side: number;
  sideGoal: number;
  sideHold: number;
  turn: number;
  /** VERSUS: whose doing it was that they were robbed, or whom they are after or filming (`PlayerProbe.who`). */
  foe: number;
  /** VERSUS: seconds without the phone that was taken off them (-1: it was not). */
  bare: number;
  /** GFX-LIFE: seconds since their phone went (-1: not robbed, or over it). */
  robbed: number;
  /** GFX-LIFE: a small wordless act near a snatch (0 none, 1 look round, 2 step back, 3 hand to mouth, 4 check own pocket), its time left, its delay and its age. */
  act: number;
  actT: number;
  actIn: number;
  actAge: number;
}

/** A street act people stop to watch, standing round it in a ring (Stage.acts). */
export interface StreetAct {
  x: number;
  z: number;
  /** Which way the act faces; nobody stands right behind it. */
  h: number;
}

export interface PedHit {
  index: number;
  /** Which rider's doing (`PlayerProbe.who`; 0 if left out). */
  rider?: number;
  x: number;
  z: number;
}

export interface PlayerProbe {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Off the carriageway (pavement, park, alley). */
  offRoad?: boolean;
  covered?: boolean;
  boosting?: boolean;
  /** STUNTS: how high off the ground the wheels are (m). */
  air?: number;
  /** VERSUS: which rider this is (0, the player, if left out). */
  who?: number;
}

/** Step 218: whether somebody does not wait at the lights. */
export function inHurry(look: number): boolean {
  return hash01(look, 218) < LIGHTS.people.hurry;
}

/** One roll per person, from a stream that knows nothing about them. */
export function rollReaction(rng: Rng): Reaction {
  const r = rng.next();
  const w = REACT.weights;
  if (r < w.chaser) return 'chaser';
  if (r < w.chaser + w.hero) return 'hero';
  if (r < w.chaser + w.hero + w.filmer) return 'filmer';
  return 'oblivious';
}

/** How a fright shows: like the reaction itself, nothing to do with who it is. */
function rollFlinch(rng: Rng): number {
  const r = rng.next();
  const f = PEDS.flinch;
  return r < f.freeze ? 1 : r < f.freeze + f.point ? 2 : r < f.freeze + f.point + f.cower ? 3 : 0;
}

/** Which pavement edges run along main roads and shopping streets (1), and along the grand streets (2, `PEDS.grand`). */
export function busyPavements(nav: Pick<NavData, 'roads' | 'pavements' | 'places'>, shopping: readonly string[], grand: readonly string[] = PEDS.grand.streets): Uint8Array {
  const main = nav.roads.edges.filter((e) => PEDS.busyClasses.includes(e.class) || shopping.includes(e.name));
  const near = new Surface(main);
  const grandRoads = nav.roads.edges.filter((e) => grand.includes(e.name));
  const nearGrand = grandRoads.length > 0 ? new Surface(grandRoads) : null;
  const hit = blankSurface();
  return Uint8Array.from(nav.pavements.edges, (e) => {
    const a = e.points[0]!;
    const b = e.points[e.points.length - 1]!;
    const m = e.points[Math.floor(e.points.length / 2)]!;
    if (nearGrand && e.kind !== 'crossing' && [a, m, b].filter((q) => nearGrand.at(q[0], q[1], hit).distance < PEDS.busyReach).length >= 2) return 2;
    const along = [a, m, b].filter((q) => near.at(q[0], q[1], hit).distance < PEDS.busyReach).length;
    const square = nav.places.some((p) => PEDS.busyPlaces.includes(p.kind) && Math.hypot(p.x - m[0], p.z - m[1]) < PEDS.busyPlaceReach);
    return along >= 2 || square ? 1 : 0;
  });
}

/** Metres right of a closed street's centre-line: anywhere but the middle, where bicycles come from. */
export function acrossStreet(wide: number, width: number): number {
  const { slot, shy } = PEOPLE_STREET;
  return Math.sign(wide) * (slot + Math.abs(wide) * Math.max(0, width / 2 - shy - slot));
}

function blankPed(): Ped {
  return {
    active: false, state: 'walk', timer: 0, x: 0, y: 0, z: 0, heading: 0, px: 0, py: 0, pz: 0, pheading: 0,
    edge: 0, waitFor: -1, dist: 0, dir: 1, lane: 0, wide: 0, baseSpeed: 1, speed: 0, hasPhone: false, tier: 'standard', react: 'oblivious', flinch: 0, look: 0, phase: 0, pushX: 0, pushZ: 0, offPath: false, down: 0, kneel: 0, alarmIn: 0, alarmX: 0, alarmZ: 0, pace: 1,
    watch: -1, watchT: 0, queue: false,
    brush: 0, brushT: 0, brushIn: 0, nerve: 0, offX: 0, offZ: 0, goalX: 0, goalZ: 0, offSpeed: 0, shift: 0, gazeX: 0, gazeZ: 0, foe: 0, bare: -1, robbed: -1, act: 0, actT: 0, actIn: 0, actAge: 0, side: 0, sideGoal: 0, sideHold: 0, turn: 0,
  };
}

/**
 * Pooled pedestrians. They are not physics bodies: they stay on the baked pavement polylines,
 * so they cannot end up inside buildings, and the bike "hits" them with a simple radius test.
 */
export class Pedestrians {
  readonly peds: Ped[];
  readonly paths: PavementPaths;
  /** People the bike clipped this tick. */
  readonly hits: PedHit[] = [];
  /** People back on their feet this tick (FB-1211-19). */
  /** GFX-LIFE: each person's own delay before reacting to the bike. Its own stream: nothing else's rolls move. */
  private readonly nerveRng = new Rng(13);
  readonly risen: PedHit[] = [];
  /** GFX-LIFE: who jumped clear of the bike this tick. */
  readonly jumped: PedHit[] = [];
  /** GFX-LIFE: who has reached the moment in their action where they would speak, this tick. */
  /** The dropped kerbs (GFX-MAP, step 94), where the map has them. */
  drops: Drops | null = null;
  readonly beats: { index: number; pool: 'victim' | 'chaser' | 'hero' | 'filmer' }[] = [];
  private readonly actRng = new Rng(17);
  /** People who got a hand on the rider this tick (or tried to). */
  readonly grabs: { index: number; react: Reaction; landed: boolean; rider?: number }[] = [];
  /** How many have each rider on camera. */
  private readonly filming: number[] = [];
  /** VERSUS: whose tick it is: whoever is robbed or stirred up now has this rider to thank. */
  acting = 0;
  /** How many of the pool may be about: more of it when there are several riders. */
  limit: number;
  /** How many are about each rider (VERSUS). */
  private readonly about: number[] = [];
  private tick = 0;
  /** NATIVE: with it, whoever is far from every rider is moved on only so often, by as much more (`PEDS_THRIFT`). The page moves everybody every tick. */
  thrift: { readonly near: number; readonly rival: number; readonly mid: number; readonly every: readonly [number, number] } | null = null;
  /** The tick each was last moved on, and is next to be. */
  private readonly last: Int32Array;
  private readonly due: Int32Array;
  private readonly pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };
  private filled = false;
  private readonly grid: CrowdGrid;
  private spawnsLeft = 0;
  /** Where the watchers of the street acts stand, and who is there. */
  private readonly spots: { act: StreetAct; x: number; z: number; who: number }[] = [];
  /** How many of `spots` are round the acts; any after those are places in a queue. */
  private readonly ring: number;
  /** VERSUS: the streets a match is ridden in: whoever is in them stays in them. */
  area: Streets | null = null;
  private readonly areaRng = new Rng(19);
  /** Places in them, along the roads, in no order; how many have been used; and which pavements those are (1), by index. */
  private inside: PathSample[] = [];
  private placed = 0;
  private along: Uint8Array | null = null;
  /** Until somebody else takes a phone out (s). */
  private dealIn = 0;
  /** ITEMS: everybody stands where they are. */
  still = false;
  private line: Line | null = null;
  private joinIn = 0;
  /** Who stops to watch: its own stream, so a stage with no acts draws nothing from it. */
  private readonly watchRng = new Rng(13);

  /** Places on the closed streets, and on the pavements along them. */
  private readonly street: readonly PathSample[];
  private readonly beside: readonly PathSample[];
  /** Places on the grand streets' pavements (FB-1211-16), and who turns up there: its own stream. */
  private readonly grand: readonly PathSample[];
  private readonly grandRng = new Rng(17);

  constructor(
    paths: PavementPaths,
    private readonly rng: Rng,
    private readonly kerbHeight: number,
    count: number = PEDS.count,
    private readonly los: (ax: number, az: number, bx: number, bz: number) => boolean = () => true,
    /** Reactions come from here, appearance from `rng`: the two can never be related. */
    private readonly reactRng: Rng = rng,
    /** Pavement edges along the busy streets (1), by index. */
    private readonly busy: Uint8Array | null = null,
    /** The edge of the map: nobody walks through the barriers, from either side. */
    private readonly edge: LocalRect | null = null,
    /** Phones come from here: what somebody carries says nothing about who they are. */
    private readonly phoneRng: Rng = new Rng(7),
    /** Where across a closed street somebody walks. */
    private readonly wideRng: Rng = new Rng(11),
    /** Street acts to stop and watch. */
    acts: readonly StreetAct[] = [],
    /** VERSUS: kept back until there is more than one rider. */
    spare = 0,
  ) {
    this.limit = count;
    for (const a of acts)
      for (let k = 0; k < ACTS.spots; k++) {
        // Round the front and the sides; a gap behind the act.
        const t = a.h + Math.PI + ACTS.gap / 2 + (k / (ACTS.spots - 1)) * (Math.PI * 2 - ACTS.gap);
        const r = ACTS.ring + (k % 2) * 0.7;
        this.spots.push({ act: a, x: a.x + Math.sin(t) * r, z: a.z - Math.cos(t) * r, who: -1 });
      }
    this.ring = this.spots.length;
    this.paths = paths;
    this.peds = Array.from({ length: count + spare }, blankPed);
    this.last = new Int32Array(count + spare);
    this.due = new Int32Array(count + spare);
    this.grid = new CrowdGrid(count + spare, PEDS.round.ahead, count);
    const { edges } = paths.graph;
    const all = paths.samples();
    this.street = all.filter((c) => edges[c.edge]!.kind === 'street');
    const near = PEOPLE_STREET.crowd.beside ** 2;
    this.beside = all.filter((c) => edges[c.edge]!.kind !== 'street' && this.street.some((q) => (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < near));
    this.grand = all.filter((c) => this.busy?.[c.edge] === 2);
  }

  /** Count of active walkers in each state, in PED_STATES order (for the debug overlay). */
  countByState(out: number[]): number[] {
    out.length = PED_STATES.length;
    out.fill(0);
    for (const p of this.peds) if (p.active) out[PED_STATES.indexOf(p.state)]!++;
    return out;
  }

  get activeCount(): number {
    let n = 0;
    for (const p of this.peds) if (p.active) n++;
    return n;
  }

  /** VERSUS: from here on a match is ridden in these streets (null: the whole map again). */
  keepTo(area: Streets | null): void {
    this.area = area;
    this.inside = [];
    this.along = null;
    this.placed = this.dealIn = 0;
    if (!area) return;
    const { edges } = this.paths.graph;
    this.along = new Uint8Array(edges.length);
    for (const s of this.paths.samples()) {
      if (edges[s.edge]!.kind === 'crossing' || area.depth(s.x, s.z) <= EDGE.people + 1) continue;
      this.along[s.edge] = 1;
      this.inside.push(s);
    }
    for (let i = this.inside.length - 1; i > 0; i--) {
      const k = this.areaRng.int(i + 1);
      [this.inside[i], this.inside[k]] = [this.inside[k]!, this.inside[i]!];
    }
  }

  /** Next tick repopulates close to the player (start-up, respawn, teleport). */
  refill(): void {
    for (const p of this.peds) p.active = false;
    this.filled = false;
  }

  /** Is anyone on their feet close enough to tut? */
  anyNear(x: number, z: number, radius: number): boolean {
    return this.peds.some((p) => p.active && p.state !== 'knocked' && (p.x - x) ** 2 + (p.z - z) ** 2 < radius * radius);
  }

  /** How many have this rider on camera. */
  filmed(rider = 0): number {
    return this.filming[rider] ?? 0;
  }

  /** Everyone within `radius` of (x, z) who can still run does. Returns how many saw it. */
  alarm(x: number, z: number, radius: number, except = -1, alsoExcept = -1): number {
    let n = 0;
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[i]!;
      if (!p.active || i === except || i === alsoExcept || p.state === 'knocked' || p.robbed >= 0) continue;
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 > radius * radius) continue;
      // Deep in their own screen: somebody else's problem.
      if (p.state === 'using_phone' && d2 > PEDS.absorbedFrom ** 2 && this.reactRng.next() < PEDS.absorbedChance) continue;
      // The news takes a moment to reach them, and a moment more to take in (FB-1211-8).
      const F = PEDS.fright;
      const wait = Math.sqrt(d2) / F.spread + this.reactRng.next() * F.lag;
      if (p.state === 'alarmed' || wait <= 0.05) this.startAlarm(p, x, z);
      else if (p.alarmIn <= 0 || wait < p.alarmIn) {
        p.alarmIn = wait;
        p.alarmX = x;
        p.alarmZ = z;
      }
      n++;
    }
    return n;
  }

  /** A snatch was seen: the victim may give chase, bystanders may have a go or start filming. Returns who did something. */
  stir(x: number, z: number, radius: number, victim: number, filmBonus = 0, except = -1): Reaction[] {
    const out: Reaction[] = [];
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[i]!;
      if (!p.active || i === except || p.state === 'knocked') continue;
      // Many Hands: everybody whose phone has just gone, and nobody films with a phone that has.
      const robbed = i === victim || p.robbed === 0;
      // Some days everyone is a film-maker.
      if (p.react === 'oblivious' && (robbed || filmBonus <= 0 || this.reactRng.next() >= filmBonus)) continue;
      if (robbed) {
        if (p.react !== 'chaser') continue;
        p.state = 'chase';
        p.timer = REACT.chaseTime + REACT.startle;
        p.foe = this.acting;
      } else {
        if (p.react === 'chaser' || (p.x - x) ** 2 + (p.z - z) ** 2 > radius * radius) continue;
        p.state = p.react === 'hero' ? 'chase' : 'film';
        p.foe = this.acting;
        if (p.react === 'oblivious') {
          p.timer = REACT.filmTime;
          out.push('filmer');
          continue;
        }
        p.timer = p.react === 'hero' ? REACT.heroTime + REACT.startle : REACT.filmTime;
      }
      // Out of the queue (ITEMS).
      if (p.watch >= this.ring) p.watch = -1;
      out.push(p.react);
    }
    return out;
  }

  /** Straight back to the nearest bit of pavement they can see. */
  private goHome(p: Ped): void {
    const s = this.paths.nearestSample(p.x, p.z, (c) => this.los(p.x, p.z, c.x, c.z)) ?? this.paths.nearestSample(p.x, p.z);
    if (!s) {
      p.active = false;
      return;
    }
    p.state = 'return';
    p.edge = s.edge;
    p.dist = s.dist;
    p.timer = 12;
  }

  /** Off the pavement: run at the rider, stand and film, or walk home. True if it handled the movement. */
  private offPath(p: Ped, index: number, dt: number, player: PlayerProbe, playerSpeed: number): boolean {
    if (p.state !== 'chase' && p.state !== 'film' && p.state !== 'return') return false;
    p.timer -= dt;
    let tx = player.x;
    let tz = player.z;
    let speed = 0;
    if (p.state === 'chase') {
      const startled = p.timer > (p.react === 'hero' ? REACT.heroTime : REACT.chaseTime);
      // GFX-LIFE: they say it as they set off.
      if (!startled && p.timer + dt > (p.react === 'hero' ? REACT.heroTime : REACT.chaseTime)) this.beats.push({ index, pool: p.react === 'hero' ? 'hero' : 'chaser' });
      speed = startled ? 0 : p.react === 'hero' ? REACT.heroSpeed : REACT.chaseSpeed;
      const d = Math.hypot(tx - p.x, tz - p.z);
      if (!startled && d < REACT.tagRadius && (player.air ?? 0) < STUNTS.over.people) {
        const landed = !player.boosting && playerSpeed < REACT.tagMaxSpeed && (p.react !== 'hero' || this.reactRng.next() < REACT.heroHit);
        this.grabs.push({ index, react: p.react, landed, rider: player.who ?? 0 });
        if (landed && p.react === 'chaser') {
          p.hasPhone = true;
          p.bare = -1;
        }
        p.state = 'idle'; // catches their breath, then heads home
        p.timer = REACT.missTime;
        p.offPath = true;
        return true;
      }
      const blind = (this.tick + index) % REACT.losEvery === 0 && !this.los(p.x, p.z, tx, tz);
      if (p.timer <= 0 || blind || player.covered) this.goHome(p);
    } else if (p.state === 'film') {
      // GFX-LIFE: and a filmer once the phone is up.
      if (p.timer <= REACT.filmTime - SAID.filmUp && p.timer + dt > REACT.filmTime - SAID.filmUp) this.beats.push({ index, pool: 'filmer' });
      if (Math.hypot(tx - p.x, tz - p.z) < REACT.filmRange && !player.covered && ((this.tick + index) % REACT.losEvery !== 0 ? p.offPath : (p.offPath = this.los(p.x, p.z, tx, tz)))) this.filming[player.who ?? 0] = this.filmed(player.who) + 1;
      if (p.timer <= 0) {
        if (p.queue) this.goHome(p);
        else {
          p.offPath = false;
          p.state = this.restState(p);
        }
      }
    } else {
      const pt = this.paths.pointAt(p.edge, p.dist, this.pt);
      tx = pt.x;
      tz = pt.z;
      speed = 2;
      if (Math.hypot(tx - p.x, tz - p.z) < 1 || p.timer <= 0) {
        p.offPath = false;
        p.state = this.restState(p);
      }
    }
    if (p.state === 'chase') p.offPath = true;
    p.speed += (speed - p.speed) * Math.min(1, dt * 8);
    const want = Math.atan2(tx - p.x, -(tz - p.z));
    p.heading += angleDelta(want, p.heading) * Math.min(1, PEDS.turnRate * dt);
    if (speed > 0) {
      const d = Math.hypot(tx - p.x, tz - p.z) || 1;
      p.x += ((tx - p.x) / d) * p.speed * dt;
      p.z += ((tz - p.z) / d) * p.speed * dt;
      p.phase += p.speed * dt * PEDS.strideRate * 0.6;
    }
    return true;
  }

  /** Take the phone off walker `i`; they panic. */
  takePhone(i: number, fromX: number, fromZ: number): void {
    const p = this.peds[i]!;
    p.hasPhone = false;
    p.bare = 0;
    p.foe = this.acting;
    // GFX-LIFE: they look at the empty hand, look up and point before they go (`SAID.robbed`).
    p.robbed = 0;
    p.state = 'idle';
    // The stand ends by `robbed`, not by this timer: it only has to outlast it.
    p.timer = SAID.robbed.total * 2;
    p.act = 0;
    p.gazeX = fromX;
    p.gazeZ = fromZ;
    // Nothing left to queue for.
    if (p.watch >= this.ring) p.watch = -1;
  }

  /** GFX-LIFE: those near a snatch who are not running do something small. */
  gawk(x: number, z: number, victim: number, except = -1): void {
    const G = PEDS.gawk;
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[i]!;
      if (!p.active || i === victim || i === except || p.act > 0 || p.alarmIn > 0 || p.watch !== -1 || p.offPath || p.robbed >= 0) continue;
      if (p.state !== 'walk' && p.state !== 'idle' && p.state !== 'using_phone') continue;
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 > G.radius * G.radius) continue;
      p.act = 1 + this.actRng.int(4);
      p.actT = this.actRng.range(G.time.min, G.time.max);
      p.actIn = Math.sqrt(d2) / PEDS.fright.spread + this.actRng.next() * PEDS.fright.lag;
      p.actAge = 0;
      p.gazeX = x;
      p.gazeZ = z;
    }
  }

  /** Fumbled grab: they keep the phone but bolt. */
  spook(i: number, fromX: number, fromZ: number): void {
    this.startAlarm(this.peds[i]!, fromX, fromZ);
  }

  private startAlarm(p: Ped, fromX: number, fromZ: number): void {
    const F = PEDS.fright;
    p.alarmIn = 0;
    p.state = 'alarmed';
    p.timer = PEDS.alarmedTime * this.reactRng.range(F.last.min, F.last.max);
    p.pace = this.reactRng.range(F.pace.min, F.pace.max);
    p.flinch = rollFlinch(this.reactRng);
    // Run along the pavement in whichever direction leads away from the trouble.
    this.paths.pointAt(p.edge, p.dist, this.pt);
    const away = (p.x - fromX) * this.pt.tx + (p.z - fromZ) * this.pt.tz;
    p.dir = away >= 0 ? 1 : -1;
  }

  private restState(p: Ped): PedState {
    return p.hasPhone ? 'using_phone' : 'walk';
  }

  /** `riders`: everybody who is riding, when that is more than `player` (VERSUS). */
  step(dt: number, player: PlayerProbe, riders: readonly PlayerProbe[] | null = null): void {
    this.hits.length = 0;
    this.risen.length = 0;
    this.jumped.length = 0;
    this.beats.length = 0;
    this.grabs.length = 0;
    this.filming.length = 0;
    this.tick++;
    if (this.line && !this.still && (this.joinIn -= dt) <= 0) this.recruitLine();
    const playerSpeed = Math.hypot(player.vx, player.vz);
    this.spawnsLeft = this.filled ? PEDS.maxSpawnsPerTick * (riders?.length ?? 1) : this.peds.length;
    if (riders && (!this.thrift || this.tick % 8 === 1 || !this.filled)) this.count(riders);
    // Anyone may have been moved or sent home since the last tick.
    for (let i = 0; i < this.peds.length; i++) this.settle(i);
    for (let i = 0; i < this.peds.length; i++) {
      if (riders && this.thrift) {
        if (!this.sparing(i, dt, riders)) continue;
      } else if (riders) this.among(i, dt, riders);
      else if (i < this.limit || this.peds[i]!.active) this.stepOne(i, dt, player, playerSpeed);
      this.settle(i);
    }
    if (this.area && riders) this.deal(dt, riders);
    this.filled = true;
  }

  /** VERSUS: how many there are about each rider. */
  private count(riders: readonly PlayerProbe[]): void {
    riders.forEach((r, k) => {
      let n = 0;
      for (const p of this.peds) if (p.active && (p.x - r.x) ** 2 + (p.z - r.z) ** 2 < PEDS.despawn ** 2) n++;
      this.about[k] = n;
    });
  }

  /** NATIVE: one of the crowd, if it is their turn: whether they were moved on. */
  private sparing(i: number, dt: number, riders: readonly PlayerProbe[]): boolean {
    const p = this.peds[i]!;
    const { tick, last, due } = this;
    if (!p.active) {
      last[i] = tick;
      due[i] = tick;
      this.among(i, dt, riders);
      return true;
    }
    if (tick < due[i]!) return false;
    const T = this.thrift!;
    const gone = Math.max(1, Math.min(T.every[1], tick - last[i]!));
    last[i] = tick;
    this.among(i, dt * gone, riders);
    let near = Infinity;
    for (let j = 1; j < riders.length; j++) near = Math.min(near, (p.x - riders[j]!.x) ** 2 + (p.z - riders[j]!.z) ** 2);
    const own = (p.x - riders[0]!.x) ** 2 + (p.z - riders[0]!.z) ** 2;
    const n = own < T.near ** 2 || near < T.rival ** 2 ? 1 : T.every[own < T.mid ** 2 ? 0 : 1];
    // (Not all of them on the same tick.)
    due[i] = tick + n - ((tick + i) % n);
    return true;
  }

  /** VERSUS: walker `i` minds the rider it has to do with, or the nearest one; a new one turns up where there are fewest, and in nobody's sight. */
  private among(i: number, dt: number, riders: readonly PlayerProbe[]): void {
    const p = this.peds[i]!;
    let k = 0;
    if (!p.active) {
      if (i >= this.limit || this.spawnsLeft <= 0) return;
      for (let j = 1; j < riders.length; j++) if (this.about[j]! < this.about[k]!) k = j;
      if (this.about[k]! >= PEDS.count) return;
      const r = riders[k]!;
      this.stepOne(i, dt, r, Math.hypot(r.vx, r.vz));
      if (!p.active) return;
      const min = this.filled ? PEDS.spawnMin : PEDS.initialMin;
      if (riders.some((q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < min * min)) p.active = false;
      else riders.forEach((q, j) => { if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < PEDS.despawn ** 2) this.about[j]!++; });
      return;
    }
    let near = Infinity;
    let foe = -1;
    for (let j = 0; j < riders.length; j++) {
      const r = riders[j]!;
      const d = (p.x - r.x) ** 2 + (p.z - r.z) ** 2;
      if ((r.who ?? 0) === p.foe && d < REACT.filmRange ** 2) foe = j;
      if (d >= near) continue;
      near = d;
      k = j;
    }
    if (foe >= 0 && (p.robbed >= 0 || p.state === 'chase' || p.state === 'film')) k = foe;
    const r = riders[k]!;
    if (this.area && p.bare >= 0) p.bare += dt;
    this.stepOne(i, dt, r, Math.hypot(r.vx, r.vz));
  }

  /** VERSUS (D-047): keeps `VERSUS.area.phones` out: all of them at once at the start, after that one at a time. */
  private deal(dt: number, riders: readonly PlayerProbe[]): void {
    const A = VERSUS.area;
    if (this.filled && (this.dealIn -= dt) > 0) return;
    this.dealIn = A.every;
    let out = 0;
    for (const p of this.peds) if (this.carries(p)) out++;
    for (; out < A.phones; out++) {
      const p = this.thinnest(riders);
      if (!p) return;
      p.bare = -1;
      p.hasPhone = true;
      p.tier = rollTier(this.areaRng);
      if (!this.filled && this.areaRng.next() < PEDS.phoneStandingFraction) {
        p.baseSpeed = 0;
        p.heading = p.pheading = this.areaRng.range(0, Math.PI * 2);
      }
      p.state = 'using_phone';
      if (this.filled) return;
    }
  }

  private carries(p: Ped): boolean {
    return p.active && p.hasPhone && this.area!.depth(p.x, p.z) > 0;
  }

  /** Whoever could take a phone out where there are fewest about; nobody with a rider close by. */
  private thinnest(riders: readonly PlayerProbe[]): Ped | null {
    const A = VERSUS.area;
    let best: Ped | null = null;
    let least = Infinity;
    const from = this.areaRng.int(this.peds.length);
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[(from + i) % this.peds.length]!;
      if (!p.active || p.hasPhone || !this.along![p.edge] || p.offPath || p.robbed >= 0 || p.alarmIn > 0 || p.watch !== -1 || (p.state !== 'walk' && p.state !== 'idle')) continue;
      if ((p.bare >= 0 && p.bare < A.again) || this.area!.depth(p.x, p.z) < EDGE.people) continue;
      if (riders.some((r) => (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < A.clear ** 2)) continue;
      let n = 0;
      for (const o of this.peds) {
        if (!o.hasPhone || !o.active) continue;
        const d2 = (o.x - p.x) ** 2 + (o.z - p.z) ** 2;
        if (d2 < A.thin ** 2 && (n += 1 - Math.sqrt(d2) / A.thin) >= least) break;
      }
      if (n >= least) continue;
      least = n;
      best = p;
    }
    return best;
  }

  /** Whether somebody else is standing where `p` is, or something. */
  private taken(p: Ped): boolean {
    const near = this.grid.near(p.x, p.z);
    const { cell } = STAIRS.things;
    for (const b of this.standing.get((Math.floor(p.x / cell) + 4096) * 8192 + Math.floor(p.z / cell) + 4096) ?? []) if (inBlock(b, p.x, p.z, STAIRS.things.clear)) return true;
    for (let k = 0; k < near; k++) {
      const o = this.peds[this.grid.found[k]!]!;
      if (o !== p && o.active && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < PEDS.spawnClear ** 2) return true;
    }
    return false;
  }

  /** Put everyone where their place on the path says they are (after moving them by hand: tests, staged scenes). */
  refresh(): void {
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[i]!;
      if (p.active && !p.offPath) this.place(p, 0, true);
      this.settle(i);
    }
  }

  /** Tell the grid where `i` is. */
  private settle(i: number): void {
    const p = this.peds[i]!;
    this.grid.set(i, p.active, p.x, p.z);
  }

  private stepOne(i: number, dt: number, player: PlayerProbe, playerSpeed: number): void {
    const p = this.peds[i]!;
    if (!p.active) {
      if (this.spawnsLeft > 0) {
        this.spawnsLeft--;
        this.trySpawn(p, player, this.filled ? PEDS.spawnMin : PEDS.initialMin, playerSpeed);
      }
      return;
    }
    const dxp = p.x - player.x;
    const dzp = p.z - player.z;
    const d2 = dxp * dxp + dzp * dzp;
    if (d2 > PEDS.despawn * PEDS.despawn && !(this.area && this.area.depth(p.x, p.z) > 0)) {
      p.active = false;
      return;
    }
    p.px = p.x;
    p.py = p.y;
    p.pz = p.z;
    p.pheading = p.heading;

    // ITEMS: the anthem. Whatever they were about to do waits for the end of it; a bicycle does not.
    if (this.still && p.state !== 'knocked' && !this.struck(p, i, player, playerSpeed, dxp, dzp)) {
      p.speed = p.shift = p.offSpeed = 0;
      return;
    }
    if (p.queue) {
      if (p.offPath || p.state === 'film') p.y = this.inRoad(p.x, p.z) ? 0 : this.kerbHeight;
      else p.queue = false;
    }

    // A fright on its way (FB-1211-8): it lands on whoever is still up and about.
    if (p.alarmIn > 0) {
      p.alarmIn -= dt;
      if (p.alarmIn <= 0) {
        p.alarmIn = 0;
        if (p.state === 'walk' || p.state === 'idle' || p.state === 'using_phone') this.startAlarm(p, p.alarmX, p.alarmZ);
      }
    }

    if (p.robbed >= 0) {
      const R = SAID.robbed;
      const was = p.robbed;
      p.robbed += dt;
      p.gazeX = player.x;
      p.gazeZ = player.z;
      if (p.state === 'idle') p.heading += angleDelta(Math.atan2(player.x - p.x, -(player.z - p.z)), p.heading) * Math.min(1, PEDS.turnRate * dt);
      if (was < R.point && p.robbed >= R.point && p.state !== 'knocked') this.beats.push({ index: i, pool: 'victim' });
      // Over when the time is up, or when something else has become of them (knocked down, caught the rider, sent home).
      if (p.robbed >= R.total || (p.state !== 'idle' && p.state !== 'chase') || (p.state === 'idle' && p.offPath && !p.queue)) {
        const stood = p.state === 'idle' && (!p.offPath || p.queue);
        p.robbed = -1;
        if (stood) this.startAlarm(p, player.x, player.z);
        if (stood && p.queue) p.watch = -2;
      }
    }

    if (p.waitFor >= 0 && (p.offPath || p.watch !== -1 || (p.state !== 'walk' && p.state !== 'using_phone' && p.state !== 'idle'))) p.waitFor = -1;
    if (this.offPath(p, i, dt, player, playerSpeed)) return;

    // --- bike contact
    this.struck(p, i, player, playerSpeed, dxp, dzp);

    // --- the bike coming past (GFX-LIFE): a look, a step aside, or a jump clear
    this.brushed(p, i, dt, player, dxp, dzp);

    // --- timers and state changes
    let targetSpeed = p.baseSpeed;
    switch (p.state) {
      case 'knocked':
        targetSpeed = 0;
        p.timer -= dt;
        if (p.timer <= 0) {
          // Up, facing the way the rider went, and off at a hurry.
          p.state = 'alarmed';
          p.flinch = 0;
          p.timer = PEDS.alarmedTime * 0.5;
          this.risen.push({ index: i, x: p.x, z: p.z });
        }
        break;
      case 'alarmed':
        targetSpeed = p.flinch === 0 ? PEDS.alarmedSpeed * p.pace : 0;
        if (p.flinch !== 0) p.heading += angleDelta(Math.atan2(player.x - p.x, -(player.z - p.z)), p.heading) * Math.min(1, PEDS.turnRate * dt);
        p.timer -= dt;
        if (p.timer <= 0) p.state = this.restState(p);
        break;
      case 'idle':
        targetSpeed = 0;
        p.timer -= dt;
        if (p.timer <= 0) {
          if (p.offPath) this.goHome(p);
          else p.state = this.restState(p);
        }
        break;
      case 'using_phone':
        targetSpeed = p.baseSpeed * PEDS.phoneSpeedFactor;
        break;
      case 'walk':
        if (this.rng.next() < PEDS.idleChance * dt) {
          p.state = 'idle';
          p.timer = this.rng.range(PEDS.idleTime.min, PEDS.idleTime.max);
        }
        break;
    }
    // Ease down / up for the stumble.
    // FB-1211-19: flat, then up on the knees, then standing.
    const G = PEDS.getUp;
    const knocked = p.state === 'knocked';
    const lying = knocked && p.timer > G.kneel + G.stand;
    const kneeling = knocked && !lying && p.timer > G.stand;
    const downTarget = lying ? 1 : kneeling ? G.kneelTilt : 0;
    p.down += (downTarget - p.down) * Math.min(1, dt * (lying ? 9 : 4));
    p.kneel += ((kneeling ? 1 : 0) - p.kneel) * Math.min(1, dt * (kneeling ? 6 : 4));

    // GFX-LIFE: a small act near a snatch; it ends at once if something bigger happens to them.
    if (p.act > 0) {
      if (p.state !== 'walk' && p.state !== 'idle' && p.state !== 'using_phone') {
        if (p.act === 2 && p.brush === 0) p.goalX = p.goalZ = 0;
        p.act = 0;
      } else if (p.actIn > 0) p.actIn -= dt;
      else {
        if (p.actAge === 0 && p.act === 2 && p.brush === 0) {
          const d = Math.hypot(p.x - p.gazeX, p.z - p.gazeZ) || 1;
          p.goalX = ((p.x - p.gazeX) / d) * PEDS.gawk.step;
          p.goalZ = ((p.z - p.gazeZ) / d) * PEDS.gawk.step;
        }
        p.actAge += dt;
        p.actT -= dt;
        // Somebody on a phone carries on as they were: stopping them would only make them easier to rob.
        if (p.act !== 4 && p.state !== 'using_phone') targetSpeed = 0;
        if (p.actT <= 0) {
          if (p.act === 2 && p.brush === 0) p.goalX = p.goalZ = 0;
          p.act = 0;
        }
      }
    }
    // Step 218: at the kerb, facing over the road, until the lights change.
    if (p.waitFor >= 0) {
      const e = this.paths.graph.edges[p.edge]!;
      const node = p.dir > 0 ? e.b : e.a;
      if (this.mayCross(p.waitFor, p.baseSpeed)) {
        this.enter(p, p.waitFor, node);
        p.waitFor = -1;
      } else {
        targetSpeed = 0;
        const c = this.paths.graph.edges[p.waitFor]!;
        const [a, b] = c.a === node ? [c.points[0]!, c.points.at(-1)!] : [c.points.at(-1)!, c.points[0]!];
        if (p.robbed < 0) p.heading += angleDelta(Math.atan2(b[0] - a[0], a[1] - b[1]), p.heading) * Math.min(1, PEDS.turnRate * 0.5 * dt);
      }
    }
    // A street act's audience keeps its own pace (`watching`).
    if (p.watch >= 0) targetSpeed = p.speed;
    // --- separation: give way to whoever is just ahead
    let turn = 0;
    // Somebody walking to their place in an act's audience is paced by `watching`, and has a place of their own to go to.
    if (targetSpeed > 0 && p.state !== 'alarmed' && p.watch < 0) {
      targetSpeed = this.roundOthers(i, p, targetSpeed, dt);
      turn = this.turnTo;
      this.roundStairs(p);
    } else p.sideGoal = 0;
    p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 6);
    // The step sideways is walked: never faster than a share of the pace they are going at.
    const most = Math.min(PEDS.round.rate, p.speed * PEDS.round.share) * dt;
    p.side += Math.max(-most, Math.min(most, p.sideGoal - p.side));
    p.turn += (turn - p.turn) * Math.min(1, dt * PEDS.round.turnRate);

    // --- a street act: stop and watch it, or carry on watching
    if (p.watch === -1 && this.ring > 0 && !p.offPath && (p.state === 'walk' || p.state === 'using_phone')) this.recruit(p, i, dt);
    if (p.watch !== -1) {
      this.watching(p, dt, player);
      p.pushX -= p.pushX * Math.min(1, PEDS.knockPushDecay * dt);
      p.pushZ -= p.pushZ * Math.min(1, PEDS.knockPushDecay * dt);
      return;
    }

    // --- move along the pavement
    if (p.speed > 0.01 && p.waitFor < 0) this.advance(p, p.speed * dt);
    p.pushX -= p.pushX * Math.min(1, PEDS.knockPushDecay * dt);
    p.pushZ -= p.pushZ * Math.min(1, PEDS.knockPushDecay * dt);
    if (!p.offPath) this.place(p, dt, false);
    p.phase += (p.speed + p.shift) * dt * PEDS.strideRate;
  }

  /** The bike meets somebody. True if they went down. */
  private struck(p: Ped, i: number, player: PlayerProbe, playerSpeed: number, dxp: number, dzp: number): boolean {
    if (p.state === 'knocked' || dxp * dxp + dzp * dzp >= PEDS.knockRadius * PEDS.knockRadius || playerSpeed <= PEDS.knockMinSpeed || (player.air ?? 0) >= STUNTS.over.people) return false;
    p.state = 'knocked';
    p.timer = PEDS.knockedTime;
    // Off the pavement there is no path to run along when they are up: away from the trouble, and then home (`watching`).
    if (p.offPath && p.watch === -1) p.watch = -2;
    // Shove them along the bike's travel and a little off to their side of it.
    const ux = player.vx / playerSpeed;
    const uz = player.vz / playerSpeed;
    const side = dxp * -uz + dzp * ux >= 0 ? 1 : -1;
    p.pushX = (ux * 0.6 + -uz * side * 0.8) * PEDS.knockPush;
    p.pushZ = (uz * 0.6 + ux * side * 0.8) * PEDS.knockPush;
    this.hits.push({ index: i, x: p.x, z: p.z, rider: player.who ?? 0 });
    return true;
  }

  /** ITEMS: a queue has formed, and people are needed for it. */
  join(line: Line): void {
    this.leave();
    this.line = line;
    // Each faces the one in front, and the first of them the sign.
    line.places.forEach((q, i) => this.spots.push({ act: { ...(line.places[i - 1] ?? line), h: 0 }, x: q.x, z: q.z, who: -1 }));
    this.recruitLine();
  }

  /** It has served its purpose. */
  leave(): void {
    if (!this.line) return;
    for (const p of this.peds) {
      if (!p.active || p.watch < this.ring) continue;
      p.watch = -1;
      if (p.state === 'idle') p.timer = 0;
      this.goHome(p);
    }
    this.spots.length = this.ring;
    this.line = null;
  }

  /** Whoever is nearest and not otherwise engaged takes the next place. Running away is not an engagement. */
  private recruitLine(): void {
    const Q = ITEMS.queue;
    const line = this.line!;
    this.joinIn = Q.every;
    let count = 0;
    line.places.forEach((q, i) => {
      const p = this.peds[q.ped];
      if (p && !(p.active && p.watch === this.ring + i)) q.ped = -1;
      if (q.ped >= 0) count++;
    });
    if (count >= Q.most) return;
    const near: { i: number; d2: number }[] = [];
    this.peds.forEach((p, i) => {
      const d2 = (p.x - line.x) ** 2 + (p.z - line.z) ** 2;
      if (p.active && p.watch === -1 && p.robbed < 0 && p.state !== 'knocked' && p.state !== 'return' && d2 < Q.people ** 2) near.push({ i, d2 });
    });
    near.sort((a, b) => a.d2 - b.d2);
    for (const { i } of near) {
      const k = line.places.findIndex((q) => q.ped < 0 && q.unit < 0);
      if (k < 0 || count >= Q.most) return;
      const p = this.peds[i]!;
      const q = line.places[k]!;
      if (!this.los(p.x, p.z, line.x, line.z) || !this.los(p.x, p.z, q.x, q.z)) continue;
      count++;
      q.ped = i;
      p.watch = this.ring + k;
      // Until it breaks up (`leave`).
      p.watchT = Infinity;
      p.offPath = p.queue = true;
      p.alarmIn = 0;
      p.act = p.brush = p.brushT = 0;
      p.offX = p.offZ = p.goalX = p.goalZ = p.offSpeed = p.shift = 0;
      p.state = p.hasPhone ? 'using_phone' : 'idle';
      p.timer = Infinity;
    }
  }

  /** Passing an act with room in its ring: some stop. */
  private recruit(p: Ped, i: number, dt: number): void {
    let best = -1;
    let bd: number = ACTS.reach;
    for (let k = 0; k < this.ring; k++) {
      const q = this.spots[k]!;
      if (Math.abs(q.act.x - p.x) > ACTS.reach || Math.abs(q.act.z - p.z) > ACTS.reach) continue;
      if (q.who >= 0 && this.peds[q.who]!.active && this.peds[q.who]!.watch === k) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) [best, bd] = [k, d];
    }
    if (best < 0 || this.watchRng.next() > ACTS.chance * dt) return;
    this.spots[best]!.who = i;
    p.watch = best;
    p.watchT = this.watchRng.range(ACTS.time.min, ACTS.time.max);
    p.offPath = true;
    // Those without a phone just stand; the rest film it, screens up, minds elsewhere.
    if (p.state === 'walk') {
      p.state = 'idle';
      p.timer = p.watchT + 60;
    }
  }

  /** Walk to the spot, face the act, watch; leave when bored or frightened. */
  private watching(p: Ped, dt: number, player: PlayerProbe): void {
    if (p.state === 'return' || p.state === 'chase' || p.state === 'film') {
      p.watch = -1;
      return;
    }
    if (p.state === 'alarmed' || p.state === 'knocked') {
      p.watch = -2;
      // Off the path there is no pavement to run along: straight away from the trouble.
      if (p.state === 'alarmed' && p.flinch === 0) {
        const d = Math.hypot(p.x - player.x, p.z - player.z) || 1;
        p.x += ((p.x - player.x) / d) * p.speed * dt;
        p.z += ((p.z - player.z) / d) * p.speed * dt;
        p.phase += p.speed * dt * PEDS.strideRate;
      }
      return;
    }
    if (p.watch === -2) {
      p.watch = -1;
      this.goHome(p);
      return;
    }
    const q = this.spots[p.watch]!;
    p.watchT -= dt;
    if (p.watchT <= 0) {
      p.watch = -1;
      q.who = -1;
      if (p.state === 'idle') p.timer = 0;
      this.goHome(p);
      return;
    }
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    const want = d > 0.3 ? Math.atan2(q.x - p.x, -(q.z - p.z)) : Math.atan2(q.act.x - p.x, -(q.act.z - p.z));
    p.heading += angleDelta(want, p.heading) * Math.min(1, PEDS.turnRate * dt);
    const target = d > 0.3 ? (p.queue ? ITEMS.queue.walk : ACTS.walk) : 0;
    p.speed += (target - p.speed) * Math.min(1, dt * 6);
    if (d > 0.05) {
      const step = Math.min(d, p.speed * dt);
      p.x += ((q.x - p.x) / d) * step;
      p.z += ((q.z - p.z) / d) * step;
    }
    p.phase += p.speed * dt * PEDS.strideRate;
  }

  /**
   * GFX-LIFE: react to the bike coming past, and take whatever step that asks for. A step is walked: it gathers speed,
   * slows to a stop, and `shift` tells the legs how fast the ground is going by.
   */
  private brushed(p: Ped, i: number, dt: number, player: PlayerProbe, dxp: number, dzp: number): void {
    const B = PEDS.brush;
    const free = p.watch === -1 && !p.offPath && (p.state === 'walk' || p.state === 'idle' || p.state === 'using_phone');
    const level = free ? brushLevel(dxp, dzp, player.vx, player.vz, p.state === 'using_phone') : 0;
    if (level > p.brush) {
      p.brushIn += dt;
      // A jump is a reflex; a look or a step aside takes each person their own moment.
      if (level === 3 || p.brushIn >= p.nerve) {
        p.brush = level;
        p.brushT = level === 3 ? B.jump.watch : B.hold;
        if (level >= 2) {
          const speed = Math.hypot(player.vx, player.vz);
          const ux = player.vx / speed;
          const uz = player.vz / speed;
          // Off the bike's line, to the side they are already on.
          const side = dxp * -uz + dzp * ux >= 0 ? 1 : -1;
          let reach: number = level === 3 ? B.jump.step : B.give.step;
          // Not off the far edge of the pavement: measured from the middle of it.
          const e = this.paths.graph.edges[p.edge]!;
          if (e.kind !== 'street') {
            const pt = this.paths.pointAt(p.edge, p.dist, this.pt);
            const nx = -pt.tz * p.dir;
            const nz = pt.tx * p.dir;
            const across = (-uz * nx + ux * nz) * side;
            const room = across >= 0 ? B.maxFromCentre - p.lane : B.maxFromCentre + p.lane;
            if (Math.abs(across) > 1e-3) reach = Math.min(reach, Math.max(0, room) / Math.abs(across));
          }
          p.goalX = -uz * side * reach;
          p.goalZ = ux * side * reach;
        }
        if (level === 3) {
          p.state = 'alarmed';
          p.flinch = 4;
          p.timer = PEDS.dodgeTime;
          this.jumped.push({ index: i, x: p.x, z: p.z, rider: player.who ?? 0 });
        }
      }
    } else if (level === 0) p.brushIn = 0;
    else if (level === p.brush && p.brush < 3) p.brushT = Math.max(p.brushT, B.hold * 0.5);

    if (p.brush > 0) {
      p.gazeX = player.x;
      p.gazeZ = player.z;
      p.brushT -= dt;
      if (p.brushT <= 0) {
        p.brush = 0;
        p.goalX = p.goalZ = 0;
      }
    }
    // Take the step, there or back.
    const gx = p.goalX - p.offX;
    const gz = p.goalZ - p.offZ;
    const left = Math.hypot(gx, gz);
    if (left < 1e-4) {
      p.offX = p.goalX;
      p.offZ = p.goalZ;
      p.offSpeed = p.shift = 0;
      return;
    }
    const fast = p.brush === 3;
    const s = stepToward(0, left, p.offSpeed, fast ? B.jump.speed : B.give.speed2, fast ? B.jump.accel : B.give.accel, dt);
    p.offX += (gx / left) * s.off;
    p.offZ += (gz / left) * s.off;
    p.offSpeed = s.speed;
    p.shift = s.off / dt;
  }

  private turnTo = 0;

  private signals: Lights | null = null;
  /** For each crossing with signals, which. */
  private readonly held = new Map<number, number[]>();
  /** Step 218: the traffic signals, which people wait for too. */
  set lights(lights: Lights) {
    this.signals = lights;
    this.held.clear();
    this.paths.graph.edges.forEach((e, i) => {
      if (e.kind !== 'crossing') return;
      const over = lights.over(e.points[0]!, e.points.at(-1)!);
      if (over.length) this.held.set(i, over);
    });
  }

  /** Whether the lights let somebody at `speed` over crossing `edge` now. */
  private mayCross(edge: number, speed: number): boolean {
    const by = this.held.get(edge);
    return by === undefined || by.every((h) => this.signals!.walk(h, this.paths.lengths[edge]!, speed));
  }

  /** On to `next`, from the end of it that is at `node`. */
  private enter(p: Ped, next: number, node: number): void {
    p.edge = next;
    const from = this.paths.graph.edges[next]!.a === node;
    p.dist = from ? 0 : this.paths.lengths[next]!;
    p.dir = from ? 1 : -1;
  }

  /** The stair heads of the Deep Line: walked round, like anybody standing still (GFX-MAP). */
  stairs: readonly StairBlock[] = [];

  /** Step 223: everything else that stands on the pavement, by place. */
  private readonly standing = new Map<number, StairBlock[]>();
  set things(all: readonly StairBlock[]) {
    const { cell, ahead } = STAIRS.things;
    this.standing.clear();
    for (const b of all) {
      const r = ahead + Math.max(b.hx, b.hz);
      for (let i = Math.floor((b.x - r) / cell); i <= Math.floor((b.x + r) / cell); i++)
        for (let j = Math.floor((b.z - r) / cell); j <= Math.floor((b.z + r) / cell); j++) {
          const k = (i + 4096) * 8192 + j + 4096;
          const l = this.standing.get(k);
          if (l) l.push(b);
          else this.standing.set(k, [b]);
        }
    }
  }

  /** Whether a stair head is in the way: step round its nearer side, and stay out until past it. */
  private roundStairs(p: Ped): void {
    if (p.offPath) return;
    const fx = Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    // The nearest one in the way decides.
    let near = Infinity;
    let step = 0;
    for (const b of this.stairs) {
      if (Math.abs(b.x - p.x) > STAIRS.ahead + 4 || Math.abs(b.z - p.z) > STAIRS.ahead + 4) continue;
      const s = roundBlock(b, p.x, p.z, fx, fz, p.side);
      const d = (b.x - p.x) * fx + (b.z - p.z) * fz;
      if (s === null || d >= near) continue;
      near = d;
      step = s;
    }
    const { cell } = STAIRS.things;
    const small = this.standing.get((Math.floor(p.x / cell) + 4096) * 8192 + Math.floor(p.z / cell) + 4096);
    if (small)
      for (let i = 0; i < small.length; i++) {
        const b = small[i]!;
        const s = roundBlock(b, p.x, p.z, fx, fz, p.side, STAIRS.things);
        const d = (b.x - p.x) * fx + (b.z - p.z) * fz;
        if (s === null || d >= near) continue;
        near = d;
        step = s;
      }
    if (near === Infinity) return;
    if (step !== 0) p.sideGoal = p.side + step;
    p.sideHold = PEDS.round.hold;
  }

  /**
   * GFX-LIFE: whoever is in the way ahead: step round them, pass shoulder to shoulder, or fall in behind.
   * Returns the pace to walk at; sets `sideGoal` and `turnTo`. The audience of an act, people on crossings and
   * anyone off the path only ease off, as before.
   */
  private roundOthers(i: number, p: Ped, target: number, dt: number): number {
    const R = PEDS.round;
    this.turnTo = 0;
    const fx = Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    let who = -1;
    let near: number = R.ahead;
    let side = 0;
    let apart = 0;
    let passing = false;
    const n = this.grid.near(p.x, p.z);
    for (let k = 0; k < n; k++) {
      const j = this.grid.found[k]!;
      if (j === i) continue;
      const o = this.peds[j]!;
      const dx = o.x - p.x;
      const dz = o.z - p.z;
      const along = dx * fx + dz * fz;
      if (along >= R.ahead || along < -R.clear) continue;
      const lat = dx * -fz + dz * fx;
      // Still alongside somebody being passed: stay out until past them.
      if (Math.abs(lat) < R.clear + R.margin) passing = true;
      if (Math.abs(lat) >= R.clear) continue;
      if (along <= 0.05 || (along < R.beside && o.speed > 0.2 && Math.sin(o.heading) * fx - Math.cos(o.heading) * fz > 0.5)) {
        // Level with them and going the same way: away from each other, half each (the lower number to the right if dead level).
        apart = (lat < 0 || (lat === 0 && i < j) ? 1 : -1) * (R.clear - Math.abs(lat)) * 0.5;
        continue;
      }
      if (along >= near) continue;
      who = j;
      near = along;
      side = lat;
    }
    const e = this.paths.graph.edges[p.edge]!;
    const free = p.watch === -1 && !p.offPath && p.robbed < 0 && e.kind !== 'crossing' && (p.state === 'walk' || p.state === 'using_phone');
    // Room each side: on a pavement from its middle; on a street given over to people, from their own line.
    const lane = this.laneOf(p, e);
    let roomLeft = lane + p.side + Math.min(R.left, e.room ?? Infinity);
    let roomRight = Math.min(R.right, e.room ?? Infinity) - lane - p.side;
    if (e.kind === 'street') {
      // Their own side of the street: not into the slot kept for the bike, nor past the edge.
      const at = acrossStreet(p.wide, e.width ?? 0) + p.side;
      const out = (e.width ?? 0) / 2 - PEOPLE_STREET.shy;
      roomRight = Math.min(R.right, p.wide >= 0 ? out - at : -PEOPLE_STREET.slot - at);
      roomLeft = Math.min(R.right, p.wide >= 0 ? at - PEOPLE_STREET.slot : at + out);
    }
    if (who < 0) {
      if (free && apart !== 0) {
        p.sideGoal = p.side + Math.max(-Math.max(0, roomLeft), Math.min(Math.max(0, roomRight), apart));
        p.sideHold = R.hold;
      } else if (passing && p.sideGoal !== 0) p.sideHold = R.hold;
      else if (p.sideHold > 0) p.sideHold -= dt;
      else p.sideGoal = 0;
      return target;
    }
    const o = this.peds[who]!;
    const their = o.state === 'knocked' ? 0 : o.speed * (Math.sin(o.heading) * fx - Math.cos(o.heading) * fz);
    const headOn = their < -0.2;
    // Somebody going the same way at much the same pace is followed, not passed.
    const pass = free && (headOn || their < target - R.slower);
    let step: number | null = null;
    if (pass) {
      step = sidestep(side, headOn, roomLeft, roomRight);
      if (step !== null) {
        p.sideGoal = p.side + step;
        p.sideHold = R.hold;
        if (headOn && near < R.shoulderAt) this.turnTo = step >= 0 ? 1 : -1;
      }
    }
    // Still in the way and close: ease off until the step is made; with no way round, fall in behind (or squeeze by, head-on).
    if (near < PEDS.separation && (step === null || near < R.close)) return headOn ? target * (step === null ? R.creep : 0.5) : Math.min(target, Math.max(target * R.creep, their));
    return target;
  }

  /** Walk on, or turn round if that would go through a closure. */
  private advance(p: Ped, step: number): void {
    const near = this.area !== null && Math.abs(this.area.depth(p.x, p.z)) <= 6;
    const depth = (x: number, z: number): number => (near ? this.area!.depth(x, z) : edgeDepth(this.edge!, x, z));
    if (!near && (this.edge === null || Math.abs(depth(p.x, p.z)) > 6)) {
      this.walk(p, step);
      return;
    }
    const { edge, dist, dir } = p;
    const a = this.paths.pointAt(edge, dist, this.pt);
    const d0 = depth(a.x, a.z);
    this.walk(p, step);
    const b = this.paths.pointAt(p.edge, p.dist, this.pt);
    const d1 = depth(b.x, b.z);
    if (!edgeStops(d0, d1, EDGE.people)) return;
    p.edge = edge;
    p.dist = dist;
    p.dir = dir > 0 ? -1 : 1;
  }

  /** Walk `step` metres along the graph, choosing a new edge at each junction. */
  private walk(p: Ped, step: number): void {
    let left = step;
    for (let guard = 0; guard < 4 && left > 0; guard++) {
      const len = this.paths.lengths[p.edge]!;
      const room = p.dir > 0 ? len - p.dist : p.dist;
      if (left < room) {
        p.dist += left * p.dir;
        return;
      }
      left -= room;
      const e = this.paths.graph.edges[p.edge]!;
      const node = p.dir > 0 ? e.b : e.a;
      const next = this.pickNext(node, p.edge);
      if (next < 0) {
        // Dead end: turn round.
        p.dist = p.dir > 0 ? len : 0;
        p.dir = p.dir > 0 ? -1 : 1;
        continue;
      }
      if (this.held.has(next) && e.kind !== 'crossing' && (p.state === 'walk' || p.state === 'using_phone') && !inHurry(p.look) && !this.mayCross(next, p.baseSpeed)) {
        p.dist = p.dir > 0 ? len : 0;
        p.waitFor = next;
        return;
      }
      this.enter(p, next, node);
    }
  }

  private pickNext(node: number, current: number): number {
    const options = this.paths.edgesAt(node);
    let total = 0;
    const weight = (o: number): number => (this.paths.graph.edges[o]!.kind === 'crossing' ? PEDS.crossingWeight : 1) * (this.busy?.[o] && !this.area ? PEDS.busyTurn : 1);
    for (const o of options) if (o !== current) total += weight(o);
    if (total === 0) return -1;
    let r = this.rng.next() * total;
    for (const o of options) {
      if (o === current) continue;
      r -= weight(o);
      if (r <= 0) return o;
    }
    return -1;
  }

  /** How far to the right of their line somebody walks: less on a narrow pavement. */
  private laneOf(p: Ped, e: PavementEdge): number {
    return e.room === undefined ? p.lane : Math.min(p.lane, e.room);
  }

  /** Step 220: the carriageways, for those whose way goes over one. */
  roads: Surface | null = null;
  private readonly under = blankSurface();
  private inRoad(x: number, z: number): boolean {
    const at = this.roads?.at(x, z, this.under);
    return !!at && at.edge >= 0 && !at.alley && this.roads!.within(x, z, at.edge);
  }

  /** Graph position -> world position and facing. */
  private place(p: Ped, dt: number, snap: boolean): void {
    const pt = this.paths.pointAt(p.edge, p.dist, this.pt);
    const dx = pt.tx * p.dir;
    const dz = pt.tz * p.dir;
    // Keep to the right of the direction of travel.
    const e = this.paths.graph.edges[p.edge]!;
    const lane = e.kind === 'street' ? acrossStreet(p.wide, e.width ?? 0) : this.laneOf(p, e);
    const targetX = pt.x - dz * (lane + p.side) + p.offX;
    const targetZ = pt.z + dx * (lane + p.side) + p.offZ;
    if (snap) {
      p.x = targetX;
      p.z = targetZ;
    } else {
      // Ease towards the lane so junctions and shoves do not teleport anyone.
      // GFX-LIFE: and only as fast as they are walking, so nobody standing is drawn sideways across the pavement.
      const k = Math.min(1, dt * 5) * Math.min(1, (p.speed + p.shift) / PEDS.round.settle);
      p.x += (targetX - p.x) * k + p.pushX * dt;
      p.z += (targetZ - p.z) * k + p.pushZ * dt;
    }
    // Step 94: down a dropped kerb, over, and up the other side.
    if (e.kind === 'street' || (e.low && this.inRoad(p.x, p.z))) p.y = 0;
    else if (this.drops) p.y = this.drops.at(p.x, p.z, e.kind === 'crossing');
    else p.y = e.kind === 'crossing' ? 0 : this.kerbHeight;
    if (p.state !== 'knocked' && (p.speed > 0.05 || snap)) {
      const want = Math.atan2(dx, -dz);
      p.heading = snap ? want : p.heading + angleDelta(want, p.heading) * Math.min(1, PEDS.turnRate * dt);
    }
  }

  /** With the rider at a street given over to people, many of those who turn up do so there, on the road or beside it. */
  private toStreet(player: PlayerProbe, minDist: number): PathSample | null {
    const { draw, reach, road } = PEOPLE_STREET.crowd;
    if (this.street.length === 0 || this.wideRng.next() >= draw) return null;
    const close = reach * reach;
    if (!this.street.some((c) => (c.x - player.x) ** 2 + (c.z - player.z) ** 2 < close)) return null;
    let pick: PathSample | null = null;
    let n = 0;
    for (const c of this.wideRng.next() < road ? this.street : this.beside) {
      const d2 = (c.x - player.x) ** 2 + (c.z - player.z) ** 2;
      if (d2 > minDist * minDist && d2 < PEDS.spawnMax ** 2 && this.wideRng.next() < 1 / ++n) pick = c;
    }
    if (!pick) return null;
    // Not in ranks: anywhere along this stretch of it.
    const half = PEDS.sampleSpacing / 2;
    const dist = Math.max(0, Math.min(this.paths.lengths[pick.edge]!, pick.dist + this.wideRng.range(-half, half)));
    const at = this.paths.pointAt(pick.edge, dist, this.pt);
    return { edge: pick.edge, dist, x: at.x, z: at.z };
  }

  /** With the rider near a grand street, a share of those who turn up do so on its pavements, somewhere in range. */
  private toGrand(player: PlayerProbe, minDist: number): PathSample | null {
    const { draw, reach } = PEDS.grand;
    if (this.grand.length === 0) return null;
    const close = reach * reach;
    if (!this.grand.some((c) => (c.x - player.x) ** 2 + (c.z - player.z) ** 2 < close)) return null;
    if (this.grandRng.next() >= draw) return null;
    let pick: PathSample | null = null;
    let n = 0;
    for (const c of this.grand) {
      const d2 = (c.x - player.x) ** 2 + (c.z - player.z) ** 2;
      if (d2 > minDist * minDist && d2 < PEDS.spawnMax ** 2 && this.grandRng.next() < 1 / ++n) pick = c;
    }
    if (!pick) return null;
    const half = PEDS.sampleSpacing / 2;
    const dist = Math.max(0, Math.min(this.paths.lengths[pick.edge]!, pick.dist + this.grandRng.range(-half, half)));
    const at = this.paths.pointAt(pick.edge, dist, this.pt);
    return { edge: pick.edge, dist, x: at.x, z: at.z };
  }

  /** VERSUS: at the start of a match, a good many are in the streets it is ridden in, the small ones as much as the big. */
  private toArea(): PathSample | null {
    if (this.filled || this.inside.length === 0 || this.areaRng.next() >= VERSUS.area.crowd) return null;
    const pick = this.inside[this.placed++ % this.inside.length]!;
    const half = PEDS.sampleSpacing / 2;
    const dist = Math.max(0, Math.min(this.paths.lengths[pick.edge]!, pick.dist + this.areaRng.range(-half, half)));
    const at = this.paths.pointAt(pick.edge, dist, this.pt);
    return { edge: pick.edge, dist, x: at.x, z: at.z };
  }

  private trySpawn(p: Ped, player: PlayerProbe, minDist: number, playerSpeed: number): void {
    const { rng } = this;
    let angle = rng.next() * Math.PI * 2;
    if (playerSpeed > 3 && rng.next() < PEDS.spawnAheadBias) angle = Math.atan2(player.vx, -player.vz) + rng.range(-0.9, 0.9);
    const r = rng.range(minDist, PEDS.spawnMax);
    const own = this.toArea();
    let s = own ?? this.toStreet(player, minDist) ?? this.toGrand(player, minDist);
    if (!s) {
      const cell = this.paths.samplesNear(player.x + Math.sin(angle) * r, player.z - Math.cos(angle) * r);
      if (cell.length === 0) return;
      s = cell[rng.int(cell.length)]!;
    }
    if (!own && this.busy && !this.busy[s.edge] && rng.next() > PEDS.quietChance) return;
    const d = Math.hypot(s.x - player.x, s.z - player.z);
    if (d < minDist || (!own && d > PEDS.despawn - 6)) return;
    p.active = true;
    p.waitFor = -1;
    p.edge = s.edge;
    p.dist = s.dist;
    p.dir = rng.next() < 0.5 ? 1 : -1;
    p.lane = PEDS.laneOffset + rng.range(-PEDS.laneJitter, PEDS.laneJitter);
    p.wide = this.wideRng.range(-1, 1);
    p.look = rng.int(1 << 16);
    p.offPath = false;
    p.watch = -1;
    p.queue = false;
    p.react = rollReaction(this.reactRng);
    if (this.area && p.react === 'hero') p.react = 'filmer';
    p.robbed = p.bare = -1;
    p.act = 0;
    p.side = p.sideGoal = p.sideHold = p.turn = 0;
    p.nerve = this.nerveRng.range(PEDS.brush.nerve.min, PEDS.brush.nerve.max);
    p.brush = p.brushT = p.brushIn = 0;
    p.offX = p.offZ = p.goalX = p.goalZ = p.offSpeed = p.shift = 0;
    p.alarmIn = 0;
    p.pace = 1;
    // In a match they are dealt out (`deal`).
    p.hasPhone = rng.next() < PEDS.phoneFraction && !this.area;
    p.tier = rollTier(this.phoneRng);
    p.baseSpeed = rng.range(PEDS.walkSpeed.min, PEDS.walkSpeed.max);
    if (p.hasPhone && rng.next() < PEDS.phoneStandingFraction) p.baseSpeed = 0;
    p.state = this.restState(p);
    p.timer = 0;
    p.speed = p.state === 'using_phone' ? p.baseSpeed * PEDS.phoneSpeedFactor : p.baseSpeed;
    p.phase = rng.next() * 6.28;
    p.pushX = p.pushZ = 0;
    p.down = 0;
    p.kneel = 0;
    this.place(p, 0, true);
    if (p.baseSpeed === 0) p.heading = rng.next() * Math.PI * 2;
    // GFX-LIFE: not on top of somebody who is already there: a little further along instead (no dice thrown, so nothing else changes).
    for (let tries = 0; tries < PEDS.spawnTries && this.taken(p); tries++) {
      p.dist = Math.min(this.paths.lengths[p.edge]!, p.dist + PEDS.spawnClear * 1.5);
      this.place(p, 0, true);
    }
    p.px = p.x;
    p.py = p.y;
    p.pz = p.z;
    p.pheading = p.heading;
  }
}

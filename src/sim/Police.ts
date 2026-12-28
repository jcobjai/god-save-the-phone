import type { Streets } from '../map/streets';
import { STUNTS, EDGE, EVADE, ITEMS, PATROL, PEOPLE_STREET, POLICE } from '../config';
import { isPeopleStreet } from '../map/peopleStreet';
import type { Rng } from '../core/rng';
import type { RoadEdge } from '../map/types';
import { angleDelta } from './bikeModel';
import type { GraphPaths } from './PavementPaths';
import { brakesOn } from './brakes';
import { type Flock, type Line, screened } from './items';
import { ANY_EDGE, type LosTest, type Mover, RoadMover, RouteField, VEHICLE_EDGE } from './RoadMover';

export type { LosTest } from './RoadMover';

export type UnitKind = 'foot' | 'moped' | 'car' | 'dog';
/** `post`: scenery at a tea point. `tea`: gave up for a while and is doing something else. `queue`: there is a sign (ITEMS). */
export type UnitState = 'spawn' | 'chase' | 'search' | 'tea' | 'post' | 'queue' | 'despawn';
/** How the unit is moving: along the road graph, straight at the player, or back to the road. */
export type UnitMode = 'graph' | 'direct' | 'rejoin';
/** What an officer is doing instead of policing. */
export type Vignette = 'tea' | 'biscuit' | 'chips' | 'selfie' | 'notebook' | 'traffic' | 'dance' | 'radio';

/** Somewhere an officer would rather be. */
export interface PatrolPost {
  x: number;
  y: number;
  z: number;
  heading: number;
  vignette: Vignette;
  /** Passing units may stop here for a break. */
  tea: boolean;
}

export interface PoliceUnit extends Mover {
  active: boolean;
  kind: UnitKind;
  state: UnitState;
  mode: UnitMode;
  y: number;
  px: number;
  py: number;
  pz: number;
  pheading: number;
  /** State timer (spawn delay, despawn age, tea left). */
  timer: number;
  /** Seconds left stunned (rammed / knocked down). */
  stun: number;
  /** This unit has line of sight to the player (as of its last check). */
  sees: boolean;
  /** Roster slot this unit fills (-1: none). */
  slot: number;
  /** Seconds of looking left before it packs up, once it has lost the player or reached the scene. */
  patience: number;
  losing: boolean;
  /** Slowing down: its brake lamps are on (view only). */
  braking: boolean;
  /** Step 232: its wheels slide (view only), and for how much longer they do. */
  slides: boolean;
  slideFor: number;
  /** ITEMS: how much longer it goes round on a banana skin; its place in a queue. */
  spin: number;
  place: number;
  /** One number to each that is sent out; places in the pool are used again. */
  who: number;
  /** Stopped where the road stops: it has said its piece about the alley. */
  mouth: boolean;
  mouthTime: number;
  /** Corners taken in this chase, and which way it was going after the last. */
  turns: number;
  turnFrom: number;
  vignette: Vignette;
  /** Index of the post it stands at, or of the last tea point it stopped at. */
  post: number;
  /** Animation phase (distance travelled). */
  phase: number;
}

export interface PolicePlayer {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** On a pavement, in a park or down an alley: nowhere a patrol vehicle will follow. */
  offRoad?: boolean;
  /** Inside an arcade: out of everyone's sight. */
  covered?: boolean;
  /** STUNTS: how high off the ground the wheels are (m). */
  air?: number;
}

export type PatrolNote = 'tea' | 'lost' | 'spotted' | 'stall' | 'offroad' | 'dog' | 'mouth' | 'packed';

export interface PoliceTick {
  /** Some unit can see the player this tick. */
  seen: boolean;
  /** Player was caught this tick. */
  busted: boolean;
  /** The nearest unit pressing the player at the moment of the catch (FB-1211-11). */
  caughtBy: UnitKind;
  /** Units the player rode into at speed this tick. */
  rams: { kind: UnitKind; x: number; z: number }[];
  /** Things worth saying on the radio. */
  notes: PatrolNote[];
  /** Where units packed up this tick. */
  gaveUp: { x: number; z: number }[];
}

const byStar = (list: readonly number[], stars: number): number => list[Math.min(stars, list.length - 1)]!;

function blankUnit(): PoliceUnit {
  return {
    active: false, kind: 'foot', state: 'spawn', mode: 'graph', x: 0, y: 0, z: 0, heading: 0, px: 0, py: 0, pz: 0, pheading: 0,
    speed: 0, braking: false, slides: false, slideFor: 0, spin: 0, place: -1, who: 0, edge: 0, dist: 0, dir: 1, timer: 0, stun: 0, sees: false, slot: 0, patience: 0, losing: false, mouth: false, mouthTime: 0, turns: 0, turnFrom: NaN, vignette: 'tea', post: -1, rejoinX: 0, rejoinZ: 0, rejoinEdge: 0, rejoinDist: 0, phase: 0,
  };
}

/**
 * Police pursuit. Units normally travel the baked road centre-lines, steered by a shortest-path
 * field towards where the player was last seen, so they cannot cut through buildings. With a clear
 * line of sight at close range they leave the road and come straight at the player; when the line
 * breaks they head back to the nearest visible bit of road.
 *
 * How hard they try is `PATROL.effort` for the star level: below five stars they tire, stop for tea, and will not take
 * a vehicle anywhere that is not a road.
 */
export class Police {
  readonly units: PoliceUnit[];
  roads: GraphPaths<RoadEdge>;
  readonly result: PoliceTick = { seen: false, busted: false, caughtBy: 'foot', rams: [], notes: [], gaveUp: [] };
  /** Where the player was last seen (what searching units converge on). */
  lastKnownX = 0;
  lastKnownZ = 0;
  /** Seconds since any unit saw the player. */
  sinceSeen = Infinity;
  /** 0..1 progress towards being busted. */
  bustMeter = 0;
  /** The player is somewhere no vehicle goes. */
  tucked = false;

  private sent = 0;
  /** ITEMS: a sign to queue at; an anthem to stand for; birds in the way. */
  line: Line | null = null;
  still = false;
  flock: Flock | null = null;

  /** VERSUS: every `of`-th post is this force's, from `at` on, so that two riders' officers never stand in one spot. */
  readonly share = { of: 1, at: 0 };

  /** Sight range multiplier (a marked rider is easier to spot). */
  sightScale = 1;
  private stars = 0;
  vehicleField: RouteField;
  footField: RouteField;
  private mover: RoadMover;
  /** VERSUS: the few streets it keeps to, and who is sent at each star (no dog there). */
  area: Streets | null = null;
  private roster: readonly (readonly UnitKind[])[] = POLICE.roster;
  private postsFilled = false;
  private wasSeen = false;
  private fieldTimer = 0;
  private spawnTimer = 0;
  private tick = 0;

  constructor(
    roads: GraphPaths<RoadEdge>,
    private readonly rng: Rng,
    private readonly los: LosTest,
    private readonly posts: readonly PatrolPost[] = [],
  ) {
    this.roads = roads;
    // The last slot is the dog unit's.
    this.units = Array.from({ length: POLICE.maxUnits + 1 }, blankUnit);
    this.mover = new RoadMover(roads, rng, los);
    this.vehicleField = new RouteField(roads, VEHICLE_EDGE);
    this.footField = new RouteField(roads, ANY_EDGE);
  }

  /** VERSUS: from here on only these streets, with so many officers; or (null) the whole map again. */
  keepTo(area: Streets | null, roads: GraphPaths<RoadEdge>, roster: readonly (readonly UnitKind[])[] = POLICE.roster): void {
    this.clear();
    this.area = area;
    this.roster = roster;
    if (roads === this.roads) return;
    this.roads = roads;
    this.mover = new RoadMover(roads, this.rng, this.los);
    this.vehicleField = new RouteField(roads, VEHICLE_EDGE);
    this.footField = new RouteField(roads, ANY_EDGE);
  }

  /** Step 724: how high the ground is off the roads, where there are steps (`src/map/steps.ts`). */
  floor: (x: number, z: number) => number = () => 0;

  private fieldFor(u: PoliceUnit): RouteField {
    return u.kind === 'car' || u.kind === 'moped' ? this.vehicleField : this.footField;
  }

  get activeCount(): number {
    let n = 0;
    for (const u of this.units) if (u.active) n++;
    return n;
  }

  /** Remove everyone (busted, restart). */
  clear(): void {
    for (const u of this.units) u.active = false;
    this.bustMeter = 0;
    this.sinceSeen = Infinity;
    this.spawnTimer = 0;
    this.postsFilled = false;
    this.wasSeen = false;
  }

  /** Something other than a unit (the helicopter) has the player in view. */
  track(x: number, z: number): void {
    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.sinceSeen = 0;
  }

  /** A crime was reported at (x, z): everyone heads there as if the player had just been seen. */
  report(x: number, z: number): void {
    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.sinceSeen = 0;
    this.fieldTimer = 0;
    for (const u of this.units) {
      u.losing = false;
      // A fresh crime interrupts the tea, but only for those who can be bothered.
      if (u.active && u.state === 'tea') u.timer = Math.min(u.timer, PATROL.teaFinish);
    }
  }

  /** TUTORIAL: unless somebody within `reach` of (x, z) is at it already, the nearest one standing about there, with a clear view, takes it up. */
  rouse(x: number, z: number, reach: number): void {
    let best: PoliceUnit | null = null;
    let bestD = reach;
    for (const u of this.units) {
      const d = Math.hypot(u.x - x, u.z - z);
      if (!u.active || d >= reach) continue;
      if (u.state === 'chase' || u.state === 'search') return;
      if ((u.state !== 'post' && u.state !== 'tea') || d >= bestD || !this.los(u.x, u.z, x, z)) continue;
      best = u;
      bestD = d;
    }
    if (!best) return;
    if (best.state === 'post') {
      best.mode = 'direct';
      best.y = 0;
    }
    best.state = 'chase';
  }

  /** Keep new units off the street for a while (the breather after a bust). */
  holdSpawns(seconds: number): void {
    this.spawnTimer = Math.max(this.spawnTimer, seconds);
  }

  step(dt: number, player: PolicePlayer, stars: number): PoliceTick {
    const res = this.result;
    res.seen = false;
    res.busted = false;
    res.rams.length = 0;
    res.notes.length = 0;
    res.gaveUp.length = 0;
    this.tick++;
    this.stars = stars;
    const playerSpeed = Math.hypot(player.vx, player.vz);

    this.manageRoster(dt, player, stars);
    if (this.tick % 12 === 0) this.tucked = player.offRoad === true && !this.roads.nearestSample(player.x, player.z, (s) => VEHICLE_EDGE(this.roads.graph.edges[s.edge]!) && (s.x - player.x) ** 2 + (s.z - player.z) ** 2 < EVADE.mouthClear ** 2);

    // --- sight (staggered ray casts)
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i]!;
      if (!u.active) continue;
      if ((this.tick + i) % POLICE.losInterval === 0) u.sees = u.stun <= 0 && u.state !== 'spawn' && this.canSee(u, player);
      if (u.sees && stars > 0 && u.state !== 'despawn') res.seen = true;
    }
    if (res.seen) {
      this.sinceSeen = 0;
      this.lastKnownX = player.x;
      this.lastKnownZ = player.z;
      if (!this.wasSeen) res.notes.push('spotted');
      this.wasSeen = true;
    } else {
      this.sinceSeen += dt;
      if (this.wasSeen && this.sinceSeen > this.effort(stars).searchAfter) {
        this.wasSeen = false;
        if (stars > 0) res.notes.push(player.offRoad && stars < 5 ? 'offroad' : 'lost');
      }
    }

    // --- route field towards the last known position
    this.fieldTimer -= dt;
    if (this.fieldTimer <= 0 && stars > 0) {
      this.fieldTimer = POLICE.fieldInterval;
      this.vehicleField.rebuild(this.lastKnownX, this.lastKnownZ);
      this.footField.rebuild(this.lastKnownX, this.lastKnownZ);
    }

    if (this.line && !this.still && this.tick % POLICE.losInterval === 0) this.fallIn(this.line);

    // --- units
    let pressure = false;
    let pressNear = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i]!;
      if (!u.active) continue;
      u.px = u.x;
      u.py = u.y;
      u.pz = u.z;
      u.pheading = u.heading;
      if (!this.still) this.updateState(u, dt, player, stars);
      if (!u.active) continue;
      if (u.stun > 0) {
        u.stun -= dt;
        u.speed = 0;
        // All the way round, slower and slower.
        if (u.spin > 0) {
          const S = ITEMS.banana.spin;
          u.heading += ((Math.PI * 4 * u.spin) / (S * S)) * dt;
          u.spin = Math.max(0, u.spin - dt);
          u.slides = u.spin > 0;
        }
      } else if (this.still) {
        u.speed = 0;
        u.braking = false;
      } else {
        const [heading, speed] = [u.heading, u.speed];
        this.move(u, i, dt, player, stars);
        this.slide(u, heading, speed, dt);
      }

      // --- contact with the player
      const d = Math.hypot(u.x - player.x, u.z - player.z);
      const reach = POLICE.radius[u.kind];
      if (u.state === 'chase' && u.stun <= 0 && (player.air ?? 0) < STUNTS.over.people) {
        if (!this.still && d < reach + POLICE.catchRadius && playerSpeed < byStar(POLICE.catchSpeed, stars)) {
          if (!pressure || d < pressNear) {
            pressNear = d;
            res.caughtBy = u.kind;
          }
          pressure = true;
        }
        if (d < reach && playerSpeed >= byStar(POLICE.catchSpeed, stars)) {
          u.stun = u.kind === 'foot' || u.kind === 'dog' ? POLICE.officerKnockTime : POLICE.ramStun;
          u.speed = 0;
          res.rams.push({ kind: u.kind, x: u.x, z: u.z });
        }
      }
    }

    // --- busted meter
    if (pressure && stars > 0) this.bustMeter = Math.min(1, this.bustMeter + dt / byStar(POLICE.bustTime, stars));
    else this.bustMeter = Math.max(0, this.bustMeter - (dt / byStar(POLICE.bustTime, stars)) * byStar(POLICE.bustDecay, stars));
    if (this.bustMeter >= 1) {
      res.busted = true;
      this.bustMeter = 0;
    }
    return res;
  }

  private canSee(u: PoliceUnit, player: PolicePlayer): boolean {
    if (player.covered || this.still || u.state === 'queue') return false;
    if (this.flock && screened(this.flock, u.x, u.z, player.x, player.z)) return false;
    const dx = player.x - u.x;
    const dz = player.z - u.z;
    const d = Math.hypot(dx, dz);
    // Nobody on a break is looking very hard.
    const range = (u.state === 'post' || u.state === 'tea' ? PATROL.idleSight : byStar(POLICE.sightByStar, this.stars)) * this.sightScale;
    if (d > range) return false;
    if (d > POLICE.nearSight) {
      const bearing = Math.atan2(dx, -dz);
      if (Math.abs(angleDelta(bearing, u.heading)) > POLICE.sightHalfAngle) return false;
    }
    return this.los(u.x, u.z, player.x, player.z);
  }

  /** ITEMS: over it goes. */
  slip(u: PoliceUnit): void {
    const B = ITEMS.banana;
    u.stun = B.down[u.kind];
    u.speed = 0;
    u.sees = false;
    if (u.kind === 'car' || u.kind === 'moped') u.spin = B.spin;
  }

  /** Officers on foot who can see the sign, and a place in the line, take it. It is how they were brought up. */
  private fallIn(line: Line): void {
    line.places.forEach((q, i) => {
      const u = this.units[q.unit];
      if (u && !(u.active && u.state === 'queue' && u.place === i)) q.unit = -1;
    });
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i]!;
      if (!u.active || u.kind !== 'foot' || u.stun > 0 || (u.state !== 'chase' && u.state !== 'search')) continue;
      if ((u.x - line.x) ** 2 + (u.z - line.z) ** 2 > ITEMS.queue.officers ** 2 || !this.los(u.x, u.z, line.x, line.z)) continue;
      const k = line.places.findIndex((q) => q.ped < 0 && q.unit < 0);
      if (k < 0) return;
      const q = line.places[k]!;
      if (!this.los(u.x, u.z, q.x, q.z)) continue;
      q.unit = i;
      u.place = k;
      u.state = 'queue';
      u.mode = 'direct';
      u.sees = false;
    }
  }

  /** To their place, and then face the front. */
  private queueing(u: PoliceUnit, dt: number): void {
    const line = this.line!;
    const q = line.places[u.place]!;
    const d = Math.hypot(q.x - u.x, q.z - u.z);
    const arrived = d < ITEMS.queue.there;
    const front = line.places[u.place - 1] ?? line;
    const to = arrived ? front : q;
    this.mover.steer(u, Math.atan2(to.x - u.x, -(to.z - u.z)), POLICE.turnRate.foot * dt);
    u.speed = arrived ? 0 : Math.min(ITEMS.queue.march, u.speed + POLICE.accel.foot * dt, ITEMS.queue.settle.least + d * ITEMS.queue.settle.per);
    const step = Math.min(d, u.speed * dt);
    if (d > 0.01) {
      u.x += ((q.x - u.x) / d) * step;
      u.z += ((q.z - u.z) / d) * step;
    }
    u.phase += step;
    u.y = this.floor(u.x, u.z);
  }

  /** Everyone loses the player at once (gone underground). The search starts where they vanished. */
  drop(x: number, z: number): void {
    this.lastKnownX = x;
    this.lastKnownZ = z;
    this.sinceSeen = 60;
    this.wasSeen = false;
    this.fieldTimer = 0;
    for (const u of this.units) u.sees = false;
  }

  /** Radius of the area they are searching, or 0 when they can see the player or are not looking. */
  searchRadius(stars: number): number {
    if (stars === 0 || this.sinceSeen < 0.4 || !Number.isFinite(this.sinceSeen)) return 0;
    return Math.min(EVADE.searchMax, EVADE.searchStart + this.sinceSeen * EVADE.searchGrow);
  }

  private effort(stars: number): (typeof PATROL.effort)[number] {
    return PATROL.effort[Math.min(stars, PATROL.effort.length - 1)]!;
  }

  /** Spawn towards the roster for this star level; send everyone home at zero stars. */
  private manageRoster(dt: number, player: PolicePlayer, stars: number): void {
    const roster = this.roster[Math.min(stars, this.roster.length - 1)]!;
    for (const u of this.units) {
      if (!u.active) continue;
      const d = Math.hypot(u.x - player.x, u.z - player.z);
      if (u.state === 'post') {
        if (d > POLICE.leash + 6 || (stars > PATROL.postMaxStars && (d > POLICE.openSpawnMin || !this.los(u.x, u.z, player.x, player.z)))) u.active = false;
        continue;
      }
      if (stars === 0 && u.state !== 'despawn') {
        u.state = 'despawn';
        u.mode = u.mode === 'direct' ? 'rejoin' : u.mode;
        u.timer = 0;
        if (u.mode === 'rejoin') this.planRejoin(u);
      }
      if (d > POLICE.leash) u.active = false;
    }
    if (stars <= PATROL.postMaxStars) this.managePosts(player);
    if (stars === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    const dog = this.units[POLICE.maxUnits]!;
    if (stars >= PATROL.dogStars && !this.area && !dog.active) {
      if (this.trySpawn(dog, 'dog', PATROL.dogSlot, player)) {
        this.spawnTimer = POLICE.spawnInterval;
        this.result.notes.push('dog');
      }
      return;
    }
    for (let slot = 0; slot < roster.length; slot++) {
      if (this.units.some((u) => u.active && u.slot === slot && u.state !== 'despawn')) continue;
      const free = this.freeUnit(player);
      if (!free) return;
      if (this.trySpawn(free, roster[slot]!, slot, player)) this.spawnTimer = POLICE.spawnInterval;
      return; // one attempt per tick
    }
  }

  /** An unused unit, taking one off scenery duty if nobody would notice. */
  private freeUnit(player: PolicePlayer): PoliceUnit | null {
    let spare: PoliceUnit | null = null;
    for (let i = 0; i < POLICE.maxUnits; i++) {
      const u = this.units[i]!;
      if (!u.active) return u;
      if (u.state === 'post' && (Math.hypot(u.x - player.x, u.z - player.z) > POLICE.openSpawnMin || !this.los(u.x, u.z, player.x, player.z))) spare = u;
    }
    return spare;
  }

  /** Officers at cafes and street corners: civic scenery until somebody makes them run. */
  private managePosts(player: PolicePlayer): void {
    if (this.posts.length === 0 || (this.postsFilled && this.tick % PATROL.postCheck !== 0)) return;
    let staffed = 0;
    for (const u of this.units) if (u.active && u.state === 'post') staffed++;
    for (let i = 0; i < this.posts.length && staffed < PATROL.postMax; i++) {
      if (i % this.share.of !== this.share.at) continue;
      const p = this.posts[i]!;
      if (this.area && this.area.depth(p.x, p.z) < EDGE.patrol) continue;
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      // Same rule as any arrival: in the haze, or behind a building. The first fill may be closer.
      if (d > POLICE.leash || d < (this.postsFilled ? POLICE.spawnMin : PATROL.postNear)) continue;
      if (this.postsFilled && d < POLICE.openSpawnMin && this.los(p.x, p.z, player.x, player.z)) continue;
      if (this.units.some((u) => u.active && u.state === 'post' && u.post === i)) continue;
      const u = this.units.slice(0, POLICE.maxUnits).find((q) => !q.active);
      if (!u) break;
      Object.assign(u, blankUnit());
      u.active = true;
      u.who = ++this.sent;
      u.kind = 'foot';
      u.state = 'post';
      u.slot = -1;
      u.post = i;
      u.vignette = p.vignette;
      u.x = u.px = p.x;
      u.y = u.py = p.y;
      u.z = u.pz = p.z;
      u.heading = u.pheading = p.heading;
      staffed++;
    }
    this.postsFilled = true;
  }

  private planRejoin(u: PoliceUnit): void {
    if (!this.mover.planRejoin(u, this.fieldFor(u).canEnter)) u.active = false;
  }

  private trySpawn(u: PoliceUnit, kind: UnitKind, slot: number, player: PolicePlayer): boolean {
    const { rng } = this;
    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = rng.next() * Math.PI * 2;
      const r = rng.range(POLICE.spawnMin, POLICE.spawnMax);
      const cell = this.roads.samplesNear(player.x + Math.sin(angle) * r, player.z - Math.cos(angle) * r);
      if (cell.length === 0) continue;
      const s = cell[rng.int(cell.length)]!;
      if ((kind === 'car' || kind === 'moped') && !VEHICLE_EDGE(this.roads.graph.edges[s.edge]!)) continue;
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (d < POLICE.spawnMin || d > POLICE.spawnMax + 20) continue;
      // Off-camera: either deep in the fog or behind a building.
      if (d < POLICE.openSpawnMin && this.los(s.x, s.z, player.x, player.z)) continue;

      Object.assign(u, blankUnit());
      u.active = true;
      u.who = ++this.sent;
      u.kind = kind;
      u.slot = slot;
      u.state = 'spawn';
      u.timer = POLICE.spawnDelay;
      u.mode = 'graph';
      u.edge = s.edge;
      u.dist = s.dist;
      this.mover.faceToward(u, player.x, player.z);
      this.mover.place(u, 0, POLICE.laneOffset[kind], 0, true);
      u.px = u.x;
      u.py = u.y;
      u.pz = u.z;
      u.pheading = u.heading;
      return true;
    }
    return false;
  }

  private updateState(u: PoliceUnit, dt: number, player: PolicePlayer, stars: number): void {
    const effort = this.effort(stars);
    switch (u.state) {
      case 'spawn':
        u.timer -= dt;
        if (u.timer <= 0) u.state = this.sinceSeen < effort.searchAfter ? 'chase' : 'search';
        break;
      case 'chase':
        u.patience = effort.giveUp;
        if (this.sinceSeen > effort.searchAfter) {
          u.state = 'search';
          u.losing = true;
        }
        break;
      case 'search':
        if (this.sinceSeen < effort.searchAfter && this.canJoin(u, player)) {
          u.state = 'chase';
          break;
        }
        if (!u.losing && Math.hypot(u.x - this.lastKnownX, u.z - this.lastKnownZ) < PATROL.sceneRadius) {
          u.losing = true;
          u.patience = effort.giveUp;
        }
        if (u.losing && Number.isFinite(effort.giveUp)) {
          u.patience -= dt;
          if (u.patience <= 0 || this.atTeaPoint(u)) this.startTea(u, stars);
        }
        break;
      case 'tea':
        u.timer -= dt;
        // Packed up means packed up: while nobody has seen anything, low-star units pour another.
        if (u.timer <= 0 && stars <= PATROL.oneTurnStars && this.sinceSeen > effort.searchAfter && !u.sees) u.timer = PATROL.teaTime.min;
        // At five stars tea is cancelled. Otherwise only someone right in front of them ends the break early.
        if (u.timer <= 0 || stars >= 5 || (u.sees && Math.hypot(u.x - player.x, u.z - player.z) < PATROL.teaInterrupt)) {
          u.state = 'search';
          u.losing = true;
          u.patience = effort.giveUp;
        }
        break;
      case 'queue':
        // It was not a queue for anything. They have lost their place in the chase as well.
        if (this.line?.places[u.place]?.unit !== this.units.indexOf(u)) {
          u.state = 'search';
          u.losing = true;
          u.patience = effort.giveUp;
        }
        break;
      case 'post':
        // Scenery until the trouble is in plain view.
        if (stars > 0 && u.sees) {
          u.state = 'chase';
          u.mode = 'direct';
          u.y = 0;
        }
        break;
      case 'despawn':
        u.timer += dt;
        if (stars > 0) {
          u.state = 'search';
          break;
        }
        // Leave once out of the player's sight (far off, or after a while round a corner).
        if (Math.hypot(u.x - player.x, u.z - player.z) > POLICE.despawnDistance || (u.timer > 6 && !this.los(u.x, u.z, player.x, player.z))) u.active = false;
        break;
    }
  }

  /** At low effort only units that can see for themselves, or are close, take up a chase. */
  private canJoin(u: PoliceUnit, player: PolicePlayer): boolean {
    return u.sees || Math.hypot(u.x - player.x, u.z - player.z) < POLICE.leash;
  }

  private atTeaPoint(u: PoliceUnit): boolean {
    for (let i = 0; i < this.posts.length; i++) {
      const p = this.posts[i]!;
      if (!p.tea || i === u.post || Math.hypot(p.x - u.x, p.z - u.z) > PATROL.teaReach) continue;
      u.post = i;
      return true;
    }
    return false;
  }

  private startTea(u: PoliceUnit, stars: number): void {
    u.state = 'tea';
    u.mode = u.mode === 'direct' ? 'rejoin' : u.mode;
    if (u.mode === 'rejoin') this.planRejoin(u);
    u.timer = this.rng.range(PATROL.teaTime.min, PATROL.teaTime.max);
    const pool = stars <= 2 ? PATROL.vignettes.low : PATROL.vignettes.high;
    u.vignette = u.kind === 'car' ? 'tea' : pool[this.rng.int(pool.length)]!;
    u.sees = false;
    this.result.notes.push('tea');
    this.result.gaveUp.push({ x: u.x, z: u.z });
    // The last of them.
    if (!this.units.some((o) => o.active && o !== u && (o.state === 'chase' || o.state === 'search' || o.state === 'spawn' || o.state === 'queue'))) this.result.notes.push('packed');
  }

  private move(u: PoliceUnit, index: number, dt: number, player: PolicePlayer, stars: number): void {
    const dxp = player.x - u.x;
    const dzp = player.z - u.z;
    const dp = Math.hypot(dxp, dzp);

    if (u.state === 'post') {
      u.speed = 0;
      return;
    }
    if (u.state === 'queue') {
      this.queueing(u, dt);
      return;
    }
    // --- choose how to move
    const vehicle = u.kind === 'car' || u.kind === 'moped';
    if (u.state === 'chase' && u.sees && dp < POLICE.directRange && !(vehicle && player.offRoad)) {
      u.mode = 'direct';
    } else if (u.mode === 'direct') {
      u.mode = 'rejoin';
      this.planRejoin(u);
      if (!u.active) return;
    }

    const effort = this.effort(stars);
    let top = POLICE.speed[u.kind] * (1 + POLICE.speedPerStar * Math.max(0, stars - 1)) * (u.state === 'despawn' ? 1 : effort.speed);
    if (u.state === 'search' || u.state === 'despawn') top *= POLICE.searchSpeedFactor;
    if (u.state === 'spawn' || (u.state === 'tea' && u.mode === 'graph')) top = 0;
    if (this.flock && (u.x - this.flock.x) ** 2 + (u.z - this.flock.z) ** 2 < ITEMS.feed.radius ** 2) top *= ITEMS.feed.slow;
    // Gone where a vehicle will not: pull up at the mouth and explain why.
    const stuck = vehicle && this.tucked && (u.state === 'chase' || u.state === 'search') && dp < EVADE.mouthRange;
    if (stuck) {
      top = 0;
      if (!u.mouth) this.result.notes.push('mouth');
    }
    u.mouth = stuck;
    // Cars will do one corner for this. Not two.
    if (u.kind === 'car' && stars <= PATROL.oneTurnStars && u.state === 'chase') {
      if (Number.isNaN(u.turnFrom)) u.turnFrom = u.heading;
      if (Math.abs(angleDelta(u.heading, u.turnFrom)) > PATROL.turnAngle) {
        u.turnFrom = u.heading;
        u.turns++;
        if (u.turns >= 2) {
          u.turns = 0;
          u.turnFrom = NaN;
          this.startTea(u, stars);
          if (!u.active) return;
        }
      }
    }
    u.mouthTime = stuck ? u.mouthTime + dt : 0;
    if (stuck && u.mouthTime > byStar(EVADE.mouthPatience, stars)) {
      u.mouthTime = 0;
      this.startTea(u, stars);
      if (!u.active) return;
    }
    // The moped that keeps stalling.
    if (u.kind === 'moped' && u.state === 'chase' && effort.stall > 0) {
      if (u.timer > 0) {
        u.timer -= dt;
        top = 0;
      } else if (this.rng.next() < effort.stall * dt) {
        u.timer = PATROL.stallTime;
        this.result.notes.push('stall');
      }
    }
    if (u.kind === 'car' && u.mode === 'graph' && stars <= PEOPLE_STREET.patrol.stars && isPeopleStreet(this.roads.graph.edges[u.edge]!)) top *= PEOPLE_STREET.patrol.speed;
    if (u.mode === 'direct') {
      // Ease off right on top of the player rather than orbiting through them.
      top = Math.min(top, Math.max(0, (dp - POLICE.radius[u.kind] * 0.6) * 4));
    } else if (this.blockedAhead(u, index)) {
      top *= 0.25;
    }
    u.braking = brakesOn(u.speed, top);
    const pull = POLICE.accel[u.kind] * Math.min(1, effort.speed);
    u.speed += Math.max(-POLICE.accel[u.kind] * 2 * dt, Math.min(pull * dt, top - u.speed));
    const step = u.speed * dt;
    u.phase += step;

    const turn = POLICE.turnRate[u.kind] * dt;
    const field = this.fieldFor(u);
    if (u.mode === 'direct') {
      this.mover.steer(u, Math.atan2(dxp, -dzp), turn);
      u.x += Math.sin(u.heading) * step;
      u.z -= Math.cos(u.heading) * step;
    } else if (u.mode === 'rejoin') {
      if (this.mover.rejoin(u, step, turn * 2, field)) u.mode = 'graph';
    } else {
      const ahead = this.roads.graph.edges[u.edge]!;
      const hunting = u.state === 'chase' || (u.state === 'search' && Math.min(field.cost[ahead.a]!, field.cost[ahead.b]!) > 25);
      this.mover.advance(u, step, hunting, field);
      this.mover.place(u, dt, POLICE.laneOffset[u.kind], turn * 1.6, false);
      u.y = 0;
    }
    if (u.mode !== 'graph') u.y = this.floor(u.x, u.z);
  }

  /** Step 232: whether it asked more of its tyres this tick than they have: round a corner, or on its brakes. */
  private slide(u: PoliceUnit, heading: number, speed: number, dt: number): void {
    const S = POLICE.slides;
    const across = (Math.abs(angleDelta(u.heading, heading)) / dt) * u.speed;
    const hard = (u.kind === 'car' || u.kind === 'moped') && speed > S.from && (across > S.across || (speed - u.speed) / dt > S.brake);
    u.slideFor = hard ? S.hold : Math.max(0, u.slideFor - dt);
    u.slides = u.slideFor > 0 && u.speed > S.from * 0.7;
  }

  private blockedAhead(u: PoliceUnit, index: number): boolean {
    const fx = Math.sin(u.heading);
    const fz = -Math.cos(u.heading);
    for (let j = 0; j < this.units.length; j++) {
      if (j === index) continue;
      const o = this.units[j]!;
      if (!o.active) continue;
      const dx = o.x - u.x;
      const dz = o.z - u.z;
      if (dx * dx + dz * dz < POLICE.separation * POLICE.separation && dx * fx + dz * fz > 0.3) return true;
    }
    return false;
  }
}

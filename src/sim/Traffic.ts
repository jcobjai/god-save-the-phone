import type { LocalRect } from '../map/projection';
import type { Streets } from '../map/streets';
import type { Line } from './items';
import { edgeDepth, edgeStops } from '../map/edge';
import { STUNTS, EDGE, LIGHTS, TRAFFIC, TRAFFIC_MODEL } from '../config';
import type { Lights } from './lights';
import type { Rng } from '../core/rng';
import type { VehicleKind } from '../map/tiles';
import type { RoadEdge } from '../map/types';
import { angleDelta } from './bikeModel';
import { GraphPaths, type PathPoint } from './PavementPaths';

export interface Car {
  active: boolean;
  x: number;
  z: number;
  heading: number;
  px: number;
  pz: number;
  pheading: number;
  speed: number;
  /** Stopping, or held, for something ahead: the brake lamps are on (view only). */
  braking: boolean;
  /** Step 212: standing on its brakes, its wheels sliding (view only). */
  slides: boolean;
  /** How long it has stood on them (s). */
  stood: number;
  /** Which way it is about to turn, or is turning: -1 left, 1 right, 0 straight on (view only), and for how long it has said so (s). */
  signal: -1 | 0 | 1;
  blink: number;
  /** The roads it takes after this one, as far as they are chosen (-1: none, it turns round), and which way each turns it. */
  readonly route: number[];
  readonly turns: (-1 | 0 | 1)[];
  edge: number;
  dist: number;
  dir: 1 | -1;
  /** Appearance seed. */
  look: number;
  kind: VehicleKind;
  /** The bike is against it (a hit is told once). */
  touching: boolean;
  /** VERSUS: the same for each of the others, a bit apiece. */
  against: number;
  /** Seconds stopped behind somebody not going the same way. */
  waited: number;
  /** Step 219: how long it has stood for somebody in the road (s). */
  stopped: number;
  /** Step 217: stopping, or stopped, at a signal. */
  held: boolean;
}

/** Which way the bike has to go to be outside a vehicle: unit normal, and how far. */
export interface Contact {
  nx: number;
  nz: number;
  depth: number;
}

export interface TrafficPlayer {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** STUNTS: how high off the ground the wheels are (m). */
  air?: number;
  /** VERSUS: which rider this is (0, the player, if left out). */
  who?: number;
}

/** Somebody on foot, as far as traffic goes. */
export interface Walker {
  active: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
}

function blankCar(): Car {
  return { active: false, x: 0, z: 0, heading: 0, px: 0, pz: 0, pheading: 0, speed: 0, edge: 0, dist: 0, dir: 1, look: 0, kind: 'car', touching: false, against: 0, waited: 0, stopped: 0, held: false, braking: false, slides: false, stood: 0, signal: 0, blink: 0, route: [], turns: [] };
}

/**
 * A handful of civilian cars pottering along the main roads on the road graph.
 * Like the pedestrians they are pooled and are not physics bodies: riding into one is a box test, and `contact` says how to get out.
 */
export class Traffic {
  readonly cars: Car[];
  readonly roads: GraphPaths<RoadEdge>;
  /** Cars the bike ran into this tick. */
  readonly crashes: { x: number; z: number; kind: VehicleKind; rider?: number }[] = [];
  /** The vehicle the bike is most inside this tick, if any. */
  contact: Contact | null = null;
  /** The same for each rider (VERSUS). */
  private readonly outs: (Contact | undefined)[] = [{ nx: 0, nz: 0, depth: 0 }];
  /** How many of the pool may be about. */
  limit: number;
  private readonly pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };
  /** Spawn attempts left that may appear close by (start of a run, while the screen is elsewhere). */
  private fresh = 0;
  private readonly isMain: (e: RoadEdge) => boolean;

  /** Step 219: those it stops for if they are in the road. */
  people: readonly Walker[] = [];
  /** ITEMS: a queue. Whoever has a place in it is waited for, however long it takes. */
  line: Line | null = null;

  /** The signals it heeds, if there are any. */
  lights: Lights | null = null;
  /** VERSUS: streets shut for a match: nothing drives in them. */
  area: Streets | null = null;
  /** ITEMS: an anthem; everything stops for it. */
  still = false;

  constructor(
    graph: GraphPaths<RoadEdge>['graph'],
    private readonly rng: Rng,
    count: number = TRAFFIC.count,
    /** The edge of the map: nobody drives through the barriers, from either side. */
    private readonly edge: LocalRect | null = null,
    /** Roads traffic may not use (1), by index. */
    private readonly shut: Uint8Array | null = null,
  ) {
    this.limit = count;
    this.isMain = (e) => TRAFFIC.classes.includes(e.class);
    const closed = new Set(graph.edges.filter((_, i) => shut?.[i]));
    this.roads = new GraphPaths(graph, TRAFFIC.sampleSpacing, TRAFFIC.cellSize, (e) => !this.isMain(e) || closed.has(e));
    this.cars = Array.from({ length: count }, blankCar);
    this.fresh = count * 2;
  }

  get activeCount(): number {
    let n = 0;
    for (const c of this.cars) if (c.active) n++;
    return n;
  }

  clear(): void {
    for (const c of this.cars) c.active = false;
    this.fresh = this.limit * 2;
  }

  /** What rider `who` is most inside this tick, if anything. */
  contactOf(who: number): Contact | null {
    return who === 0 ? this.contact : (this.outs[who]?.depth ?? 0) > 0 ? this.outs[who]! : null;
  }

  /** `riders`: everybody who is riding, when that is more than `player` (VERSUS). */
  step(dt: number, player: TrafficPlayer, riders: readonly TrafficPlayer[] = [player]): void {
    this.crashes.length = 0;
    this.contact = null;
    for (const o of this.outs) if (o) o.depth = 0;
    let spawned = false;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i]!;
      if (!c.active) {
        if (!spawned && i < this.limit) {
          spawned = true;
          this.trySpawn(c, riders.length > 1 ? this.loneliest(riders) : player, riders);
        }
        continue;
      }
      if (!riders.some((r) => Math.hypot(r.x - c.x, r.z - c.z) <= TRAFFIC.despawn)) {
        c.active = false;
        continue;
      }
      c.px = c.x;
      c.pz = c.z;
      c.pheading = c.heading;

      // --- stop for whatever is just ahead
      const fx = Math.sin(c.heading);
      const fz = -Math.cos(c.heading);
      const half = TRAFFIC_MODEL.kinds[c.kind].length / 2;
      // Where it is drawn trails where it is on the road, so it rolls on that much further than the brakes say.
      const gap = TRAFFIC.followDistance - 2 + half + c.speed / TRAFFIC.settle;
      const hw = TRAFFIC_MODEL.kinds[c.kind].width / 2;
      // The rider always comes first.
      let blocked = this.still;
      let standoff = false;
      // Step 212: what is further ahead and going the same way is come up to gently: as fast as still stops, eased, where it has to.
      const near = TRAFFIC.followDistance - 2 + half;
      let target: number = TRAFFIC.speed;
      const comeUpTo = (room: number, going: number): void => {
        if (room < TRAFFIC.sees) target = Math.min(target, Math.max(0, going) + Math.sqrt(2 * TRAFFIC.ease * Math.max(0, room)));
      };
      for (const r of riders) {
        const dx = r.x - c.x;
        const dz = r.z - c.z;
        if (dx * fx + dz * fz <= 0 || Math.abs(dz * fx - dx * fz) >= hw + TRAFFIC.roomRider) continue;
        const d = Math.hypot(dx, dz);
        if (d < gap) blocked = true;
        comeUpTo(d - near, r.vx * fx + r.vz * fz);
      }
      for (let j = 0; j < this.cars.length && !blocked; j++) {
        if (j === i) continue;
        const o = this.cars[j]!;
        if (!o.active) continue;
        const dx = o.x - c.x;
        const dz = o.z - c.z;
        // As wide and as long as the other one is from here, whichever way it is pointing.
        const k = TRAFFIC_MODEL.kinds[o.kind];
        const turn = Math.abs(Math.cos(o.heading - c.heading));
        const cross = Math.sqrt(1 - turn * turn);
        const long = (k.length * turn + k.width * cross) / 2;
        const wide = (k.width * turn + k.length * cross) / 2;
        const ahead = dx * fx + dz * fz;
        if (ahead < 1 || ahead > gap + long - 2 + TRAFFIC.sees || Math.abs(dz * fx - dx * fz) > hw + wide + TRAFFIC.roomCar) continue;
        if (Math.cos(o.heading - c.heading) >= 0.7) {
          const room = ahead - near - long + 2;
          comeUpTo(room, o.speed + Math.min(0, room));
          // One that rolls on ahead is followed; only one it would otherwise run into is braked hard for.
          if (room > Math.max(0, c.speed - o.speed) / TRAFFIC.settle - TRAFFIC.hardGap) continue;
        } else if (ahead > gap + long - 2) continue;
        if (Math.cos(o.heading - c.heading) < 0.7) {
          standoff = true;
          if (c.waited > TRAFFIC.patience + i * 0.35) continue;
        }
        blocked = true;
      }
      // Step 217: and along the way it will go, which is not always where its nose points: the queue round the corner, and whoever comes into the same road first.
      const merging = c.waited > TRAFFIC.patience + i * 0.35;
      if (!blocked && this.leader(c, i, merging)) {
        const o = this.cars[this.first.by]!;
        const room = this.first.room - half - TRAFFIC_MODEL.kinds[o.kind].length / 2 - TRAFFIC.behind - c.speed / TRAFFIC.settle;
        comeUpTo(room, o.speed);
        if (room < 0 && c.speed > o.speed) blocked = true;
        if (this.first.merge && room < 1) standoff = true;
      }
      // Step 219: somebody crossing in front of it, or about to.
      const F = TRAFFIC.foot;
      let foot = false;
      for (const p of this.people) {
        if (!p.active || p.y > F.kerb) continue;
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const ahead = dx * fx + dz * fz;
        if (ahead < half - 0.5 || ahead > half + TRAFFIC.sees) continue;
        const beside = dz * fx - dx * fz;
        // Where they will be by the time it gets there, or so.
        const over = (-Math.cos(p.heading) * fx - Math.sin(p.heading) * fz) * p.speed * Math.min(F.think, (ahead - half) / Math.max(1, c.speed) + F.clear);
        const wide = hw + F.room;
        if (Math.min(beside, beside + over) > wide || Math.max(beside, beside + over) < -wide) continue;
        // Past it already and walking away.
        if (Math.abs(beside) > hw + 0.2 && beside * over > 0) continue;
        foot = true;
        if (c.stopped > F.patience && p.speed < 0.2) continue;
        const room = ahead - half - F.gap - c.speed / TRAFFIC.settle;
        comeUpTo(room, 0);
        if (room < 0) blocked = true;
      }
      for (const p of this.line?.places ?? []) {
        if (p.ped < 0 && p.unit < 0) continue;
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const ahead = dx * fx + dz * fz;
        if (ahead < half - 0.5 || ahead > half + TRAFFIC.sees || Math.abs(dz * fx - dx * fz) > hw + F.room) continue;
        const room = ahead - half - F.gap - c.speed / TRAFFIC.settle;
        comeUpTo(room, 0);
        if (room < 0) blocked = true;
      }
      c.stopped = !foot ? 0 : c.speed < 0.3 ? c.stopped + dt : c.stopped;
      c.waited = standoff ? c.waited + dt : 0;
      if (blocked) target = 0;
      else {
        const turn = this.toTurn(c);
        if (turn < TRAFFIC.sees) target = Math.min(target, Math.sqrt(TRAFFIC.corner ** 2 + 2 * TRAFFIC.ease * turn));
      }
      // Step 217: a signal against it.
      c.held = false;
      const line = this.lights?.ahead(c.x, c.z, fx, fz, TRAFFIC.sees + half) ?? Infinity;
      if (line < Infinity) {
        const room = line - LIGHTS.line - half;
        const late = this.lights!.aspect === 'amber' && c.speed ** 2 > 2 * LIGHTS.amberStop * Math.max(0.01, room);
        // Over the line already, it goes on.
        if (room > -LIGHTS.short && !late) {
          comeUpTo(room - LIGHTS.short - c.speed / TRAFFIC.settle, 0);
          c.held = room < 4;
        }
      }
      c.braking = blocked || c.held || target < c.speed - 0.2;
      c.stood = blocked && c.speed > TRAFFIC.slides ? c.stood + dt : 0;
      c.slides = c.stood > TRAFFIC.slidesAfter;
      c.speed += Math.max(-(blocked ? TRAFFIC.brake : TRAFFIC.ease * 1.3) * dt, Math.min(TRAFFIC.accel * dt, target - c.speed));

      this.plan(c);
      this.drive(c, c.speed * dt, half);
      this.place(c, dt, false);

      // --- the bike rode into it, or it into the bike (an oriented box, so a bus is as long as it looks)
      for (const r of riders) this.touch(c, r, Math.hypot(r.vx, r.vz), half);
    }
  }

  /** VERSUS: the rider with the fewest vehicles about. */
  private loneliest(riders: readonly TrafficPlayer[]): TrafficPlayer {
    let best = riders[0]!;
    let least = Infinity;
    for (const r of riders) {
      let n = 0;
      for (const c of this.cars) if (c.active && Math.hypot(c.x - r.x, c.z - r.z) < TRAFFIC.despawn) n++;
      if (n >= least) continue;
      least = n;
      best = r;
    }
    return best;
  }

  private touch(c: Car, player: TrafficPlayer, playerSpeed: number, half: number): void {
    // Over the roof of it.
    const who = player.who ?? 0;
    const bit = 1 << who;
    if ((player.air ?? 0) > TRAFFIC_MODEL.kinds[c.kind].height - STUNTS.over.roof) return;
    const fx = Math.sin(c.heading);
    const fz = -Math.cos(c.heading);
    const dx = player.x - c.x;
    const dz = player.z - c.z;
    const ahead = dx * fx + dz * fz;
    // To the vehicle's right.
    const beside = -dx * fz + dz * fx;
    const end = half + TRAFFIC.contactEnd - Math.abs(ahead);
    const side = TRAFFIC_MODEL.kinds[c.kind].width / 2 + TRAFFIC.contactMargin - Math.abs(beside);
    if (end <= 0 || side <= 0) {
      if (end < -0.3 || side < -0.3) {
        if (who === 0) c.touching = false;
        else c.against &= ~bit;
      }
      return;
    }
    if (!(who === 0 ? c.touching : c.against & bit) && playerSpeed > TRAFFIC.crashMinSpeed) {
      this.crashes.push({ x: c.x, z: c.z, kind: c.kind, rider: who });
      c.speed = 0;
    }
    if (who === 0) c.touching = true;
    else c.against |= bit;
    const depth = Math.min(end, side) - TRAFFIC.solid;
    // Nobody drives on over a rider in front of them, or one they have against a wall.
    if ((ahead > 0 && end < side) || depth > 0.3) c.speed = 0;
    const out = (this.outs[who] ??= { nx: 0, nz: 0, depth: 0 });
    if (depth <= out.depth) return;
    // Out by the nearest face.
    const s = end < side ? Math.sign(ahead) || 1 : Math.sign(beside) || 1;
    out.nx = end < side ? fx * s : -fz * s;
    out.nz = end < side ? fz * s : fx * s;
    out.depth = depth;
    if (who === 0) this.contact = out;
  }

  /** Move on, or turn round if that would take the vehicle through a closure. */
  private drive(c: Car, step: number, half: number): void {
    // (Beside a match's barriers from the outside only.)
    const near = this.area !== null && Math.abs(this.area.depth(c.x, c.z)) <= EDGE.vehicles + half * 3;
    const depth = (x: number, z: number): number => (near ? this.area!.depth(x, z) : edgeDepth(this.edge!, x, z));
    if (!near && (this.edge === null || Math.abs(depth(c.x, c.z)) > EDGE.beyond + half * 2)) {
      this.advance(c, step);
      return;
    }
    const was = { edge: c.edge, dist: c.dist, dir: c.dir };
    const a = this.roads.pointAt(c.edge, c.dist, this.pt);
    const d0 = depth(a.x, a.z);
    this.advance(c, step);
    const b = this.roads.pointAt(c.edge, c.dist, this.pt);
    const d1 = depth(b.x, b.z);
    if (!edgeStops(d0, d1, (d0 > 0 || near ? EDGE.vehicles : EDGE.beyond) + half)) return;
    Object.assign(c, was);
    c.dir = c.dir > 0 ? -1 : 1;
    c.route.length = c.turns.length = 0;
  }

  private readonly first = { by: -1, room: 0, merge: false };
  /**
   * Who is next in front of `c` along the way it has chosen (`first`), as far as it sees: on the same road the same way, or coming into a road it will
   * take from another one, and nearer to it. One held at a signal is not coming. `pushing`: it has waited long enough for those that only merge.
   */
  private leader(c: Car, index: number, pushing: boolean): boolean {
    const { first, cars } = this;
    const { edges } = this.roads.graph;
    first.by = -1;
    first.room = TRAFFIC.sees + 12;
    let edge = c.edge;
    let dir: 1 | -1 = c.dir;
    // How far on the road looked at begins: behind it, for its own.
    let from = dir > 0 ? -c.dist : c.dist - this.roads.lengths[edge]!;
    for (let i = 0; from < first.room; i++) {
      const len = this.roads.lengths[edge]!;
      for (let j = 0; j < cars.length; j++) {
        const o = cars[j]!;
        if (j === index || !o.active) continue;
        let at = -Infinity;
        let merge = false;
        if (o.edge === edge && o.dir === dir) at = from + (dir > 0 ? o.dist : len - o.dist);
        else if (i > 0 && !o.held && !pushing) {
          let far = o.dir > 0 ? this.roads.lengths[o.edge]! - o.dist : o.dist;
          for (let q = 0; q < o.route.length && far < from; q++) {
            const next = o.route[q]!;
            if (next < 0) break;
            if (next === edge) {
              // Into it from the same end.
              const before = q ? o.route[q - 1]! : o.edge;
              const node = dir > 0 ? edges[edge]!.a : edges[edge]!.b;
              if (edges[before]!.a === node || edges[before]!.b === node) {
                at = from - far;
                merge = true;
              }
              break;
            }
            far += this.roads.lengths[next]!;
          }
        }
        if (at <= 0 || at >= first.room) continue;
        first.by = j;
        first.room = at;
        first.merge = merge;
      }
      const next = c.route[i];
      if (next === undefined) break;
      from += len;
      if (next < 0) dir = dir > 0 ? -1 : 1;
      else {
        dir = edges[next]!.a === (dir > 0 ? edges[edge]!.b : edges[edge]!.a) ? 1 : -1;
        edge = next;
      }
    }
    return first.by >= 0;
  }

  /** How far on it next turns (m): 0 while its body is still coming round, Infinity where nothing is told yet. */
  private toTurn(c: Car): number {
    let far = c.dir > 0 ? this.roads.lengths[c.edge]! - c.dist : c.dist;
    for (let i = 0; i < c.turns.length; i++) {
      if (c.turns[i]) return far;
      if (c.route[i]! >= 0) far += this.roads.lengths[c.route[i]!]!;
    }
    return c.signal ? 0 : Infinity;
  }

  /** Choose the way on as far as `ahead` m from here: before many a junction there are a few roads of two or three metres. */
  private plan(c: Car): void {
    const { edges } = this.roads.graph;
    let edge = c.edge;
    let dir: 1 | -1 = c.dir;
    let far = dir > 0 ? this.roads.lengths[edge]! - c.dist : c.dist;
    for (let i = 0; far < TRAFFIC.signal.ahead && i < 6; i++) {
      const node = dir > 0 ? edges[edge]!.b : edges[edge]!.a;
      if (i === c.route.length) {
        const next = this.pickNext(node, edge, c.kind === 'bus');
        c.route.push(next);
        c.turns.push(next < 0 ? 0 : this.turnOf(node, edge, dir, next));
      }
      const next = c.route[i]!;
      if (next < 0) return;
      dir = edges[next]!.a === node ? 1 : -1;
      edge = next;
      far += this.roads.lengths[edge]!;
    }
  }

  /** Which way going from one road to the next at `node` turns. Where a road only bends there is nothing to tell. */
  private turnOf(node: number, from: number, dir: 1 | -1, to: number): -1 | 0 | 1 {
    if (this.roads.edgesAt(node).length < 3) return 0;
    const S = TRAFFIC.signal;
    const len = this.roads.lengths[from]!;
    const p = this.roads.pointAt(from, dir > 0 ? len - S.reach : S.reach, this.pt);
    const [ax, az] = [p.x, p.z];
    this.roads.pointAt(from, dir > 0 ? len : 0, this.pt);
    const [bx, bz] = [p.x, p.z];
    this.roads.pointAt(to, this.roads.graph.edges[to]!.a === node ? S.reach : this.roads.lengths[to]! - S.reach, this.pt);
    const by = angleDelta(Math.atan2(p.x - bx, bz - p.z), Math.atan2(bx - ax, az - bz));
    return by > S.angle ? 1 : by < -S.angle ? -1 : 0;
  }

  private advance(c: Car, step: number): void {
    let left = step;
    for (let guard = 0; guard < 4 && left > 0; guard++) {
      const len = this.roads.lengths[c.edge]!;
      const room = c.dir > 0 ? len - c.dist : c.dist;
      if (left < room) {
        c.dist += left * c.dir;
        return;
      }
      left -= room;
      const e = this.roads.graph.edges[c.edge]!;
      const node = c.dir > 0 ? e.b : e.a;
      if (!c.route.length) this.plan(c);
      const next = c.route.shift()!;
      c.turns.shift();
      if (next < 0) {
        c.dist = c.dir > 0 ? len : 0;
        c.dir = c.dir > 0 ? -1 : 1;
        continue;
      }
      const ne = this.roads.graph.edges[next]!;
      c.edge = next;
      if (ne.a === node) {
        c.dist = 0;
        c.dir = 1;
      } else {
        c.dist = this.roads.lengths[next]!;
        c.dir = -1;
      }
    }
  }

  /** Prefer staying on main roads; never U-turn unless it is a dead end. */
  private pickNext(node: number, current: number, mainOnly: boolean): number {
    const options = this.roads.edgesAt(node);
    const weight = (o: number): number => (this.roads.graph.edges[o]!.alley || this.shut?.[o] ? 0 : this.isMain(this.roads.graph.edges[o]!) ? 1 : mainOnly ? 0 : TRAFFIC.minorRoadWeight);
    let total = 0;
    for (const o of options) if (o !== current) total += weight(o);
    // A bus whose road has been closed takes what there is.
    if (total === 0) return mainOnly && this.shut ? this.pickNext(node, current, false) : -1;
    let r = this.rng.next() * total;
    for (const o of options) {
      if (o === current) continue;
      r -= weight(o);
      if (r <= 0 && weight(o) > 0) return o;
    }
    return -1;
  }

  private place(c: Car, dt: number, snap: boolean): void {
    const pt = this.roads.pointAt(c.edge, c.dist, this.pt);
    const dx = pt.tx * c.dir;
    const dz = pt.tz * c.dir;
    const width = this.roads.graph.edges[c.edge]!.width;
    const lane = Math.min(TRAFFIC.laneOffset, Math.max(0, width / 2 - 1.1));
    // Drive on the left.
    const tx = pt.x + dz * lane;
    const tz = pt.z - dx * lane;
    const want = Math.atan2(dx, -dz);
    if (snap) {
      c.x = tx;
      c.z = tz;
      c.heading = want;
    } else {
      const k = Math.min(1, dt * TRAFFIC.settle);
      c.x += (tx - c.x) * k;
      c.z += (tz - c.z) * k;
      c.heading += angleDelta(want, c.heading) * Math.min(1, dt * 4);
      // Told from before the junction until it is round.
      const was = c.signal;
      const turn = c.turns.find((t) => t !== 0);
      if (turn) c.signal = turn;
      else if (Math.abs(angleDelta(want, c.heading)) < TRAFFIC.signal.done) c.signal = 0;
      c.blink = c.signal && c.signal === was ? c.blink + dt : 0;
    }
  }

  private pickKind(roadClass: string): VehicleKind {
    const r = this.rng.next();
    if (TRAFFIC.busClasses.includes(roadClass) && r < TRAFFIC.busChance) return 'bus';
    const q = this.rng.next();
    return q < TRAFFIC.mix.car ? 'car' : q < TRAFFIC.mix.car + TRAFFIC.mix.cab ? 'cab' : 'van';
  }

  private trySpawn(c: Car, player: TrafficPlayer, riders: readonly TrafficPlayer[]): void {
    const { rng } = this;
    const angle = rng.next() * Math.PI * 2;
    const min = this.fresh > 0 ? TRAFFIC.initialMin : TRAFFIC.spawnMin;
    this.fresh = Math.max(0, this.fresh - 1);
    const r = rng.range(min, TRAFFIC.spawnMax);
    const cell = this.roads.samplesNear(player.x + Math.sin(angle) * r, player.z - Math.cos(angle) * r);
    if (cell.length === 0) return;
    const s = cell[rng.int(cell.length)]!;
    const d = Math.hypot(s.x - player.x, s.z - player.z);
    if (this.area && this.area.depth(s.x, s.z) > -EDGE.beyond) return;
    if (d < min || d > TRAFFIC.despawn - 8) return;
    if (riders.length > 1 && riders.some((r) => Math.hypot(s.x - r.x, s.z - r.z) < min)) return;
    // Not on top of another car.
    for (const o of this.cars) if (o.active && Math.hypot(o.x - s.x, o.z - s.z) < TRAFFIC.followDistance * 1.5) return;
    c.active = true;
    c.touching = false;
    c.against = 0;
    c.waited = c.stopped = 0;
    c.route.length = c.turns.length = 0;
    c.signal = 0;
    c.blink = 0;
    c.edge = s.edge;
    c.dist = s.dist;
    c.dir = rng.next() < 0.5 ? 1 : -1;
    c.speed = TRAFFIC.speed;
    c.look = rng.int(1 << 16);
    c.kind = this.pickKind(this.roads.graph.edges[s.edge]!.class);
    this.place(c, 0, true);
    c.px = c.x;
    c.pz = c.z;
    c.pheading = c.heading;
  }
}

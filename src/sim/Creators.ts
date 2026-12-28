import { STUNTS, CREATORS } from '../config';
import type { Rng } from '../core/rng';
import type { RoadEdge } from '../map/types';
import type { GraphPaths } from './PavementPaths';
import { ANY_EDGE, type LosTest, type Mover, RoadMover, RouteField } from './RoadMover';

/** An invented, original parody character. Not a likeness of anyone. */
export interface Creator extends Mover {
  active: boolean;
  state: 'follow' | 'windup' | 'leave';
  mode: 'graph' | 'direct' | 'rejoin';
  px: number;
  pz: number;
  pheading: number;
  /** Has the rider in view. */
  sees: boolean;
  /** Seconds since it last did. */
  lost: number;
  timer: number;
  stun: number;
  cooldown: number;
  phase: number;
}

export interface CreatorPlayer {
  x: number;
  z: number;
  vx: number;
  vz: number;
  boosting: boolean;
  covered: boolean;
  /** STUNTS: how high off the ground the wheels are (m). */
  air?: number;
}

export interface CreatorTick {
  /** Ned has just turned up. */
  arrived: boolean;
  /** Ned let fly this tick: did it hit? */
  sprayed: 'hit' | 'miss' | null;
  /** The rider rode into Ned. */
  knocked: boolean;
}

function blank(): Creator {
  return {
    active: false, state: 'follow', mode: 'graph', x: 0, z: 0, heading: 0, px: 0, pz: 0, pheading: 0, speed: 0, edge: 0, dist: 0, dir: 1, rejoinX: 0, rejoinZ: 0, rejoinEdge: 0, rejoinDist: 0,
    sees: false, lost: 0, timer: 0, stun: 0, cooldown: 0, phase: 0,
  };
}

/** Ned Weller ("Wash This") throws red dye, and cannot bust anyone. */
export class Creators {
  readonly ned = blank();
  readonly result: CreatorTick = { arrived: false, sprayed: null, knocked: false };
  private readonly mover: RoadMover;
  private readonly field: RouteField;
  private fieldTimer = 0;
  private tick = 0;

  constructor(
    private readonly roads: GraphPaths<RoadEdge>,
    private readonly rng: Rng,
    private readonly los: LosTest,
  ) {
    this.mover = new RoadMover(roads, rng, los);
    this.field = new RouteField(roads, ANY_EDGE);
  }

  clear(): void {
    Object.assign(this.ned, blank());
  }

  /** ITEMS: an anthem. */
  still = false;

  step(dt: number, player: CreatorPlayer, stars: number, heavy = false): CreatorTick {
    const res = this.result;
    const c = this.ned;
    res.arrived = false;
    res.sprayed = null;
    res.knocked = false;
    if (this.still) {
      c.px = c.x;
      c.pz = c.z;
      c.pheading = c.heading;
      return res;
    }
    this.tick++;
    if (!c.active && stars > 0 && stars >= CREATORS.ned.stars - (heavy ? 1 : 0)) this.trySpawn(c, player);

    this.fieldTimer -= dt;
    if (this.fieldTimer <= 0 && c.active) {
      this.fieldTimer = CREATORS.fieldInterval;
      this.field.rebuild(player.x, player.z);
    }
    c.cooldown = Math.max(0, c.cooldown - dt);
    if (c.active) this.update(c, dt, player, stars);
    return res;
  }

  private update(c: Creator, dt: number, player: CreatorPlayer, stars: number): void {
    const K = CREATORS.ned;
    const res = this.result;
    c.px = c.x;
    c.pz = c.z;
    c.pheading = c.heading;
    const dx = player.x - c.x;
    const dz = player.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d > CREATORS.leash) {
      this.dismiss(c);
      return;
    }
    if (c.stun > 0) {
      c.stun -= dt;
      c.speed = 0;
      return;
    }
    if (this.tick % CREATORS.losInterval === 0) c.sees = !player.covered && d < CREATORS.sight && this.los(c.x, c.z, player.x, player.z);
    c.lost = c.sees ? 0 : c.lost + dt;
    if (c.state !== 'leave' && (stars === 0 || c.lost > K.giveUp)) {
      c.state = 'leave';
      c.timer = 0;
      if (c.mode === 'direct') this.goRejoin(c);
    }
    if (c.state === 'leave') {
      c.timer += dt;
      if (c.timer > 5 && (d > CREATORS.openSpawn || !this.los(c.x, c.z, player.x, player.z))) {
        this.dismiss(c);
        return;
      }
    }

    // Riding into Ned is possible, and a bad idea.
    const speed = Math.hypot(player.vx, player.vz);
    if (d < CREATORS.contact && speed > CREATORS.contactSpeed && (player.air ?? 0) < STUNTS.over.people) {
      c.stun = CREATORS.stunTime;
      c.state = c.state === 'windup' ? 'follow' : c.state;
      res.knocked = true;
      return;
    }

    // Close in, take a breath, let fly.
    if (c.state === 'follow' && c.sees && d < K.range && c.cooldown <= 0) {
      c.state = 'windup';
      c.timer = K.windup;
    }
    if (c.state === 'windup') {
      c.timer -= dt;
      if (c.timer <= 0) {
        const hit = c.sees && d < K.range * 1.25 && !player.boosting && this.rng.next() < K.hitChance;
        res.sprayed = hit ? 'hit' : 'miss';
        c.cooldown = hit ? K.cooldown : K.missCooldown;
        c.state = hit ? 'leave' : 'follow';
        c.timer = 0;
        if (hit && c.mode === 'direct') this.goRejoin(c);
      }
    }

    // --- movement
    const near = K.keep;
    if (c.state !== 'leave' && c.sees && d < CREATORS.directRange) c.mode = 'direct';
    else if (c.mode === 'direct') this.goRejoin(c);
    if (!c.active) return;
    let top: number = c.state === 'leave' ? K.speed * 0.7 : K.speed;
    if (c.mode === 'direct') top = Math.min(top, Math.max(0, (d - near) * 2.5));
    c.speed += Math.max(-14 * dt, Math.min(7 * dt, top - c.speed));
    const step = c.speed * dt;
    c.phase += step;
    const turn = 3.6 * dt;
    if (c.mode === 'direct') {
      this.mover.steer(c, Math.atan2(dx, -dz), turn);
      c.x += Math.sin(c.heading) * step;
      c.z -= Math.cos(c.heading) * step;
    } else if (c.mode === 'rejoin') {
      if (this.mover.rejoin(c, step, turn * 2, this.field)) c.mode = 'graph';
    } else {
      this.mover.advance(c, step, c.state !== 'leave', this.field);
      this.mover.place(c, dt, 1.5, turn * 1.6, false);
    }
  }

  private goRejoin(c: Creator): void {
    c.mode = 'rejoin';
    if (!this.mover.planRejoin(c, ANY_EDGE)) this.dismiss(c);
  }

  private dismiss(c: Creator): void {
    c.active = false;
    c.sees = false;
    c.cooldown = Math.max(c.cooldown, CREATORS.ned.rest);
  }

  private trySpawn(c: Creator, player: CreatorPlayer): void {
    if (c.cooldown > 0) return;
    const a = this.rng.next() * Math.PI * 2;
    const r = this.rng.range(CREATORS.spawnMin, CREATORS.spawnMax);
    const cell = this.roads.samplesNear(player.x + Math.sin(a) * r, player.z - Math.cos(a) * r);
    if (cell.length === 0) return;
    const s = cell[this.rng.int(cell.length)]!;
    const d = Math.hypot(s.x - player.x, s.z - player.z);
    if (d < CREATORS.spawnMin || d > CREATORS.spawnMax + 20 || (d < CREATORS.openSpawn && this.los(s.x, s.z, player.x, player.z))) return;
    Object.assign(c, blank(), { active: true, edge: s.edge, dist: s.dist });
    this.mover.faceToward(c, player.x, player.z);
    this.mover.place(c, 0, 1.5, 0, true);
    c.px = c.x;
    c.pz = c.z;
    c.pheading = c.heading;
    this.result.arrived = true;
  }
}

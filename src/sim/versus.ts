import { BLOW, HABITS, RIVAL, SIM, STUNTS, VERSUS as V } from '../config';
import { Rng } from '../core/rng';
import type { Area } from '../map/areas';
import { Streets } from '../map/streets';
import type { NavData } from '../map/types';
import type { Bike, BikeSpawn } from './Bike';
import { forwardSpeed } from './bikeModel';
import { Gameplay } from './Gameplay';
import type { GameEvent, RamKind } from './events';
import { tickMission } from './missions';
import { newProfile } from './profile';
import { Rival, type Seen } from './Rival';
import { fly, roll } from './matchItems';
import { stuntHit } from './stunts';
import type { ItemKind } from './items';
import type { LosTest } from './RoadMover';
import { bankBag, putBack, takeOut } from './score';

/** One rider in the match. `brain` is null for the player. */
export interface Entrant {
  name: string;
  color: string;
  rules: Gameplay;
  bike: Bike;
  brain: Rival | null;
  /** D-045: the stunt going on, if it would take anything: who it has gone nearest to, by how much (m), and whether it has hit anybody. */
  go: { how: RamKind; who: string; near: number; hit: boolean } | null;
  /** Seconds until a miss is said again. */
  quiet: number;
}

/** How somebody did: the list on the HUD, and the result. */
export interface Placing {
  name: string;
  color: string;
  you: boolean;
  phones: number;
  out: 'patrol' | 'hospital' | null;
}

export interface MatchResult {
  order: Placing[];
  won: boolean;
  /** What the bag came to, and what winning added. */
  cash: number;
  bonus: number;
}

/** What the player has pressed this tick. */
export interface Keys {
  snatch: boolean;
  use: boolean;
  vape: boolean;
  throw: boolean;
}

/** Most phones first; between equals, whoever is still riding, then whoever's are worth more. */
export function inOrder<T extends { phones: number; out: unknown; worth: number }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.phones - a.phones || Number(a.out !== null) - Number(b.out !== null) || b.worth - a.worth);
}

/** D-058: which way somebody hit goes: on from whoever hit them, as much as away from them, and out of their way. */
export function sent(by: { curr: { x: number; z: number }; motion: { vx: number; vz: number } }, who: { curr: { x: number; z: number } }): { x: number; z: number } {
  const unit = (x: number, z: number): { x: number; z: number } => {
    const d = Math.hypot(x, z);
    return d > 1e-3 ? { x: x / d, z: z / d } : { x: 0, z: 0 };
  };
  const on = unit(by.motion.vx, by.motion.vz);
  const off = unit(who.curr.x - by.curr.x, who.curr.z - by.curr.z);
  const way = unit(on.x + off.x, on.z + off.z);
  if (way.x === 0 && way.z === 0) return off;
  // How far off the line it is (to the right is positive), and out to that side if it is not enough.
  const line = Math.atan2(on.x * way.z - on.z * way.x, on.x * way.x + on.z * way.z);
  if (Math.abs(line) >= BLOW.aside || (on.x === 0 && on.z === 0)) return way;
  const a = line < 0 ? -BLOW.aside : BLOW.aside;
  return { x: on.x * Math.cos(a) - on.z * Math.sin(a), z: on.x * Math.sin(a) + on.z * Math.cos(a) };
}

/** What the others see of somebody who is out. */
const GONE: Seen = { x: 1e6, z: 1e6, vx: 0, vz: 0, phones: 0, exposed: false };

/**
 * VERSUS (D-041): several riders on one street. Each has rules of their own (`Gameplay`: bag, stars, Patrol, condition); the
 * player's has the street (people, traffic, lights, what lies about), and everybody rides in it. This takes them all through a
 * tick together, says what happens when two of them meet, and when it is over. Real players would be entrants without a brain.
 */
export class Versus {
  /** The player first. */
  readonly entrants: Entrant[] = [];
  result: MatchResult | null = null;
  /** Rivals made so far, kept from one match to the next. */
  private readonly pool: Entrant[] = [];

  constructor(
    private readonly nav: NavData,
    private readonly host: Gameplay,
    private readonly bike: Bike,
    private readonly makeBike: () => Bike,
    private readonly los: LosTest,
    /** Puts walls round the streets of a match, or (null) takes them away. */
    private readonly wall: (area: Area | null) => void = () => undefined,
  ) {}

  /** How many matches there have been: who starts where goes round. */
  private played = 0;

  /** The streets this one is ridden in, and what is and is not on them. */
  area: Area | null = null;
  streets: Streets | null = null;

  /** `count` rivals beside the player in `area`, all on the same ride (`VERSUS.ride`). */
  start(count: number, area: Area): void {
    const { host } = this;
    this.result = null;
    this.area = area;
    this.wall(area);
    const streets = (this.streets = new Streets(this.nav.roads, area));
    host.lent = V.ride;
    host.enter(streets);
    this.entrants.length = 0;
    this.entrants.push({ name: 'You', color: V.player, rules: host, bike: this.bike, brain: null, go: null, quiet: 0 });
    for (let i = 0; i < Math.min(count, V.rivals); i++) {
      let e = this.pool[i];
      if (!e) {
        const bike = this.makeBike();
        const rules = new Gameplay(this.nav, bike, this.los, newProfile(), host, i + 1);
        const habit = HABITS[i]!;
        e = this.pool[i] = { name: habit.name, color: habit.color, rules, bike, brain: new Rival(rules, habit, this.los, new Rng(SIM.seed + 40 + i)), go: null, quiet: 0 };
        rules.name = habit.name;
      }
      e.go = null;
      e.quiet = 0;
      e.rules.lent = V.ride;
      e.rules.enter(streets, host.roads);
      e.rules.beginMission('versus');
      e.brain!.reset();
      this.entrants.push(e);
    }
    host.beginMission('versus');
    this.played++;
    const all = this.entrants.map((e) => e.rules);
    this.entrants.forEach((e, i) => {
      e.rules.riders = all;
      e.rules.police.share.of = all.length;
      e.rules.police.share.at = i;
      const at = this.slot(i, area);
      e.bike.fence = streets;
      e.bike.setSpawn(at);
      e.bike.placeAt(at);
    });
  }

  /** D-047: everybody from a corner of their own, a different one each match; with one rival, the one across from the player's. */
  private slot(i: number, area: Area): BikeSpawn {
    const across = [0, 2, 1, 3][i]!;
    return area.starts[(this.played + across) % area.starts.length]!;
  }

  /** How wanted everybody is: by the clock, and nothing anybody does (D-043). */
  get stars(): number {
    const gone = V.time - this.host.mission.timeLeft;
    return V.wanted.filter((t) => gone >= t).length;
  }

  get riding(): Entrant[] {
    return this.entrants.filter((e) => e.rules.out === null);
  }

  /** One tick for everybody. The player's bike has had its own already, unless they are out. */
  step(dt: number, keys: Keys): void {
    if (this.result) return;
    const { host } = this;
    const riding = this.riding;
    const { stars } = this;
    for (const e of riding) {
      const { brain, bike, rules } = e;
      const { motion } = bike;
      if (!motion.boosting && motion.charge < STUNTS.turn.cost) motion.charge = Math.min(STUNTS.turn.cost, motion.charge + V.charge * dt);
      rules.shared = stars;
      rules.keeps = e === riding[0];
      if (brain) {
        brain.behind = -Infinity;
        // The one to beat is the player: another rival only when that much further ahead.
        for (const o of this.entrants) if (o !== e) brain.behind = Math.max(brain.behind, this.lead(o, e) - (o.rules === host ? 0 : RIVAL.hunger.among));
        brain.step(dt, this.seenBy(e));
        if (brain.lost) {
          brain.lost = false;
          this.rescue(e, true);
        }
        bike.step(brain.input, dt);
        rules.begin(dt, false, false, brain.use);
      } else rules.begin(dt, keys.use, keys.vape, keys.throw);
    }
    // (With nobody riding there is nobody for the street to mind.)
    if (riding.length > 0) host.stepStreet(dt, riding.map((e) => e.rules.probe));
    for (const e of riding) e.rules.finish(dt, e.brain ? e.brain.snatch : keys.snatch);
    this.meet();
    for (const e of riding) this.wide(e, dt);
    this.slip();
    this.thrown(dt);
    for (const e of riding) if (e.rules !== host) for (const ev of e.rules.drainEvents(this.heard)) this.onEvent?.(e, ev);
    const run = host.mission;
    // The player's rules keep the clock; with the player out, it is kept for them.
    if (host.out !== null && !riding.includes(this.entrants[0]!)) {
      tickMission(run, dt, { phonesSnatched: 0, phonesHeld: 0, stars: 0, busts: 0 });
    }
    if (run.timeLeft <= 0 || this.entrants.every((e) => e.rules.out !== null)) this.finish();
  }
  /** VERSUS: what the others' rules say, for whoever wants to show it. */
  onEvent: ((e: Entrant, ev: GameEvent) => void) | null = null;
  private readonly heard: Parameters<Gameplay['drainEvents']>[0] = [];

  /** How many more `o` has than `me`. Somebody who is out will have no more: there is as long as is left to catch up with them. */
  private lead(o: Entrant, me: Entrant): number {
    const n = o.rules.score.phonesHeld - me.rules.score.phonesHeld;
    return n <= 0 || o.rules.out === null ? n : n * Math.min(1, RIVAL.hunger.late / Math.max(1, this.host.mission.timeLeft));
  }

  /** The others, always in the same order (a brain remembers whom it is after by that): whoever is out is nowhere near. */
  private seenBy(me: Entrant): Seen[] {
    return this.entrants.filter((e) => e !== me).map(({ rules, bike }) => rules.out !== null ? { ...GONE } : ({ x: bike.curr.x, z: bike.curr.z, vx: bike.motion.vx, vz: bike.motion.vz, phones: rules.score.phonesHeld, exposed: rules.exposed && rules.items.vest <= 0 && bike.motion.stun <= 0 }));
  }

  /** Two riders in one place. */
  private meet(): void {
    const R = V.ram;
    const list = this.riding;
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i]!, list[j]!];
        const dx = b.bike.curr.x - a.bike.curr.x;
        const dz = b.bike.curr.z - a.bike.curr.z;
        const d = Math.hypot(dx, dz);
        this.gauge(a, b, d);
        this.gauge(b, a, d);
        if (d > R.stunt.turn.reach) continue;
        const [nx, nz] = d > 0.01 ? [dx / d, dz / d] : [1, 0];
        // How fast each is going at the other.
        const va = a.bike.motion.vx * nx + a.bike.motion.vz * nz;
        const vb = -(b.bike.motion.vx * nx + b.bike.motion.vz * nz);
        this.clash(a, b, nx, nz, d, va + vb);
        // (Somebody well off the ground goes over.)
        const depth = R.solid - d;
        if (depth <= 0 || a.bike.motion.stunt.air > 0.5 || b.bike.motion.stunt.air > 0.5) continue;
        a.bike.shove({ nx: -nx, nz: -nz, depth: depth / 2 });
        b.bike.shove({ nx, nz, depth: depth / 2 });
      }
  }

  /** D-043: `b` is (nx, nz) from `a`, and they are coming together. Who is off, and what it costs them. */
  private clash(a: Entrant, b: Entrant, nx: number, nz: number, d: number, closing: number): void {
    const R = V.ram;
    if (a.bike.motion.stun > 0 || b.bike.motion.stun > 0) return;
    const plain = d <= R.reach && closing >= R.closing;
    const [va, vb] = [a.rules.items.vest > 0, b.rules.items.vest > 0];
    if (va || vb) {
      // Nobody rides into a hi-vis vest and comes out of it well.
      if (plain && va && !vb) this.hit(a, b, 'side', 'vest');
      else if (plain && vb && !va) this.hit(b, a, 'side', 'vest');
      if (plain) for (const e of [a, b]) if (e.go) e.go.hit = true;
      return;
    }
    const [ta, tb] = [stuntHit(a.bike.motion.stunt), stuntHit(b.bike.motion.stunt)];
    // How squarely each has the other before them.
    const fa = Math.sin(a.bike.motion.heading) * nx - Math.cos(a.bike.motion.heading) * nz;
    const fb = -(Math.sin(b.bike.motion.heading) * nx - Math.cos(b.bike.motion.heading) * nz);
    // A wheel in the air has to be pointed at somebody, more or less; somebody turning over is all round.
    const rank = (t: RamKind | null, front: number): number => {
      if (t !== 'turn' && t !== 'wheelie') return 0;
      const S = R.stunt[t];
      return d <= S.reach && closing >= S.closing && front >= S.front ? (t === 'turn' ? 2 : 1) : 0;
    };
    const [ka, kb] = [rank(ta, fa), rank(tb, fb)];
    // (Further off than a plain hit, there may be a corner between them.)
    if (ka !== kb && (d <= R.reach || this.los(a.bike.curr.x, a.bike.curr.z, b.bike.curr.x, b.bike.curr.z))) {
      if (ka > kb) this.hit(a, b, ta!);
      else this.hit(b, a, tb!);
      return;
    }
    if (!plain) return;
    // Nobody rides into somebody they are flying over.
    if (a.bike.motion.stunt.air > 0 || b.bike.motion.stunt.air > 0) return;
    const [ia, ib] = [fa >= R.front, fb >= R.front];
    if (ia && ib) {
      const opposed = Math.cos(a.bike.motion.heading - b.bike.motion.heading) < -0.5;
      if (opposed || Math.abs(fa - fb) < R.even) {
        // Both at once, or neither: nobody comes out of it better for having just got up.
        if (!a.rules.exposed || !b.rules.exposed) return;
        a.rules.rammed(b.name, 'head', undefined, { x: -nx, z: -nz });
        b.rules.rammed(a.name, 'head', undefined, { x: nx, z: nz });
      } else if (fa > fb) this.hit(a, b, 'side');
      else this.hit(b, a, 'side');
    } else if (ia) this.hit(a, b, 'side');
    else if (ib) this.hit(b, a, 'side');
  }

  /** `by` has ridden into `who`, and rides on. */
  private hit(by: Entrant, who: Entrant, how: RamKind, what?: ItemKind): void {
    if (!who.rules.exposed) {
      // Up again only just now, or in the air themselves. A stunt thrown away on that is worth a word.
      if (by.go && who.bike.motion.stunt.air === 0) this.missed(by, who.name, 'up', 0);
      return;
    }
    if (by.go) by.go.hit = true;
    const taken = who.rules.rammed(by.name, how, what, sent(by.bike, who.bike));
    putBack(by.rules.score, taken);
    by.rules.emit({ type: 'ram_landed', who: who.name, how, taken: taken.length, ...(what ? { what } : {}) });
    by.bike.motion.vx *= V.ram.keep;
    by.bike.motion.vz *= V.ram.keep;
  }

  /** D-045: how near a stunt that would take something has gone to somebody. */
  private gauge(by: Entrant, who: Entrant, d: number): void {
    const how = stuntHit(by.bike.motion.stunt);
    if (how === null || who.bike.motion.stun > 0) return;
    by.go ??= { how, who: '', near: Infinity, hit: false };
    if (d >= by.go.near) return;
    by.go.near = d;
    by.go.who = who.name;
  }

  /** The stunt is over: if it hit nobody, but went close by somebody, it is said how close. */
  private wide(e: Entrant, dt: number): void {
    e.quiet = Math.max(0, e.quiet - dt);
    const { go } = e;
    if (!go || stuntHit(e.bike.motion.stunt) !== null) return;
    e.go = null;
    // (Off it, there is other news.)
    if (go.hit || go.how !== 'turn' || go.near > V.ram.close || e.bike.motion.stun > 0) return;
    this.missed(e, go.who, 'wide', Math.max(0, go.near - V.ram.stunt.turn.reach));
  }

  private missed(by: Entrant, who: string, why: 'up' | 'vest' | 'wide', m: number): void {
    if (by.go) by.go.hit = true;
    if (by.quiet > 0) return;
    by.quiet = V.ram.told;
    by.rules.emit({ type: 'ram_missed', who, why, by: m });
  }

  /** D-045: balls on their way, and pigeons. */
  private thrown(dt: number): void {
    for (const owner of this.entrants) {
      const { items } = owner.rules;
      for (let i = items.balls.length - 1; i >= 0; i--) {
        const b = items.balls[i]!;
        const to = this.entrants[b.at]!;
        roll(b, to.rules.out === null && to.bike.motion.stunt.air === 0 ? to.bike.curr : null, dt);
        // Over somebody who hops: nothing. Whoever else is in the way will do.
        const who = this.riding.find((e) => e !== owner && e.bike.motion.stunt.air === 0 && (e.bike.curr.x - b.x) ** 2 + (e.bike.curr.z - b.z) ** 2 < V.items.ball.reach ** 2);
        if (!who && b.left > 0 && this.los(b.px, b.pz, b.x + b.vx * 0.03, b.z + b.vz * 0.03)) continue;
        items.balls.splice(i, 1);
        if (!who) continue;
        if (who.rules.items.vest > 0) owner.rules.emit({ type: 'ram_missed', who: who.name, why: 'vest', by: 0 });
        else if (who.rules.exposed) this.fells(owner, who, 'ball');
      }
      const { bird } = items;
      if (!bird) continue;
      const to = this.entrants[bird.to]!;
      const home = bird.back ? owner : to;
      if (!fly(bird, home.bike.curr.x, home.bike.curr.z, dt)) continue;
      if (bird.back) {
        items.bird = null;
        putBack(owner.rules.score, bird.phones);
        owner.rules.emit({ type: 'bird_home', who: to.name, phones: bird.phones.length });
        continue;
      }
      bird.back = true;
      if (to.rules.out !== null) continue;
      if (to.rules.items.vest > 0) owner.rules.emit({ type: 'ram_missed', who: to.name, why: 'vest', by: 0 });
      else {
        bird.phones.push(...takeOut(to.rules.score, V.items.bird.takes));
        if (bird.phones.length > 0) to.rules.emit({ type: 'robbed', by: owner.name, what: 'bird', phones: bird.phones.length });
      }
    }
  }

  /** Something of `owner`'s has `who` off. */
  private fells(owner: Entrant, who: Entrant, what: ItemKind): void {
    who.rules.rammed(owner.name, 'side', what);
    owner.rules.emit({ type: 'ram_landed', who: who.name, how: 'side', taken: 0, what });
  }

  /** Whoever rides over a skin comes to grief, its owner too once clear of it. */
  private slip(): void {
    for (const owner of this.entrants)
      for (let i = owner.rules.items.skins.length - 1; i >= 0; i--) {
        const s = owner.rules.items.skins[i]!;
        const who = this.riding.find((e) => (e !== owner || s.age > V.skin.own) && e.rules.exposed && e.rules.items.vest <= 0 && (e.bike.curr.x - s.x) ** 2 + (e.bike.curr.z - s.z) ** 2 < V.skin.reach ** 2);
        if (!who) continue;
        owner.rules.items.skins.splice(i, 1);
        if (who === owner) who.rules.rammed('', 'side', 'banana');
        else this.fells(owner, who, 'banana');
      }
  }

  /** Back on the nearest road, standing. False if this is no moment for it. */
  rescue(e: Entrant, stuck = false): boolean {
    const { bike, rules } = e;
    const { x, z } = bike.curr;
    const S = V.rescue;
    if (rules.out !== null) return false;
    if (!stuck) {
      if (Math.abs(forwardSpeed(bike.motion)) > S.speed || rules.policeWatching) return false;
      if (this.riding.some((o) => o !== e && Math.hypot(o.bike.curr.x - x, o.bike.curr.z - z) < S.clear)) return false;
    }
    const { roads } = rules;
    const s = roads.nearestSample(x, z, (q) => !this.riding.some((o) => o !== e && Math.hypot(o.bike.curr.x - q.x, o.bike.curr.z - q.z) < 3) && !rules.traffic.cars.some((c) => c.active && Math.hypot(c.x - q.x, c.z - q.z) < 8));
    if (!s) return false;
    const pt = roads.pointAt(s.edge, s.dist, { x: 0, z: 0, tx: 0, tz: 0 });
    const { charge } = bike.motion;
    bike.placeAt({ x: s.x, z: s.z, heading: Math.atan2(pt.tx, -pt.tz) });
    bike.motion.charge = charge;
    return true;
  }

  /** The order as it stands, or stood. */
  standing(): Placing[] {
    if (this.result) return this.result.order;
    return inOrder(this.entrants.map(({ name, color, rules }) => ({
      name, color, you: rules === this.host, phones: rules.score.phonesHeld, out: rules.out, worth: rules.score.bag.reduce((n, p) => n + p.value, 0),
    })));
  }

  private finish(): void {
    const { host } = this;
    // A pigeon still on its way counts for whoever sent it.
    for (const { rules } of this.entrants) if (rules.items.bird) putBack(rules.score, rules.items.bird.phones.splice(0));
    const order = this.standing();
    const won = order[0]!.you;
    let cash = 0;
    let bonus = 0;
    if (host.out === null) {
      const worth = host.score.bag.reduce((n, p) => n + p.value, 0);
      bankBag(host.score);
      cash = Math.round((worth * V.pay.share) / 5) * 5;
      bonus = won ? V.pay.win : 0;
      host.profile.cash += cash + bonus;
    }
    this.result = { order, won, cash, bonus };
    host.mission.status = won ? 'won' : 'failed';
    host.emit(won ? { type: 'mission_won', id: 'versus' } : { type: 'mission_failed', id: 'versus', reason: host.out ? 'BUSTED' : 'OUTDONE' });
  }

  /** The player has seen enough: it ends as it stands. */
  stop(): void {
    if (this.on && !this.result) this.finish();
  }

  /** Put the others away: another programme is on. */
  end(): void {
    if (this.area) {
      this.wall(null);
      this.host.enter(null);
      this.host.lent = null;
      this.host.applyVehicle();
      this.bike.fence = null;
      this.area = this.streets = null;
    }
    this.entrants.length = 0;
    this.result = null;
    this.host.keeps = true;
  }

  get on(): boolean {
    return this.entrants.length > 0;
  }
}

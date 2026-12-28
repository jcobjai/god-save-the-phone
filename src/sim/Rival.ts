import { type Habit, ITEMS, PEDS, RIVAL as R, STUNTS, TRAFFIC_MODEL, VERSUS } from '../config';
import type { Rng } from '../core/rng';
import { type BikeInput, angleDelta } from './bikeModel';
import type { Gameplay } from './Gameplay';
import type { PathPoint, PathSample } from './PavementPaths';
import { ANY_EDGE, type LosTest, type Mover, RoadMover, RouteField, VEHICLE_EDGE } from './RoadMover';

/** What a rival can see of another rider: where they are, and how full the bag is. */
export interface Seen {
  x: number;
  z: number;
  vx: number;
  vz: number;
  phones: number;
  exposed: boolean;
}

type Goal =
  | { what: 'phone'; ped: number; age: number }
  | { what: 'thing'; x: number; z: number; age: number }
  | { what: 'ram'; rider: number; age: number }
  | { what: 'go'; x: number; z: number; age: number };

/** D-043: how it means to go into another rider. */
type Way = 'plain' | 'wheelie' | 'turn';

/**
 * VERSUS (D-041): a computer rider. It has the keys a player has and nothing else: its bike goes by the same physics and its
 * `Gameplay` by the same rules, and it acts on what is within sight of it. `Habit` is its judgement, never its speed.
 */
export class Rival {
  readonly input: BikeInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  /** The snatch and use keys, this tick. */
  snatch = false;
  use = false;
  goal: Goal | null = null;
  /** Getting away, rather than getting more. */
  running = false;
  /** Somebody on foot is after it: best not to hang about. */
  pressed = false;
  /** Has been going nowhere so long that it should be put back on the road (`Versus` does it). */
  lost = false;

  private field!: RouteField;
  private mover!: RoadMover;
  private readonly cursor: Mover = { x: 0, z: 0, heading: 0, speed: 0, edge: 0, dist: 0, dir: 1, rejoinX: 0, rejoinZ: 0, rejoinEdge: 0, rejoinDist: 0 };
  private readonly pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };
  private readonly aim = { x: 0, z: 0 };
  private busy: readonly { x: number; z: number }[] = [];
  private all: readonly PathSample[] = [];
  /** People given up on, and until when. */
  private readonly avoid = new Map<number, number>();
  private clock = 0;
  private thinkIn = 0;
  private routeIn = 0;
  private inReach = 0;
  private sinceSnatch = 0;
  private sinceUse = 0;
  /** How long it has had something in its hand. */
  private hadFor = 0;
  private ramIn = 0;
  private way: Way = 'plain';
  /** How long the button has been down for a wheelie (s; -1: not yet), and that it has hopped already. */
  private wheel = -1;
  private hopped = false;
  private still = 0;
  private backing = 0;
  private backSteer = 1;
  private readonly stuckAt: number[] = [];
  /** 0 to 1: how much it needs phones, by the order (`Versus` says how many it is behind the best of the others). */
  behind = 0;
  private hunger = 0;
  /** They all but have it: nobody pulls a boosting rider off. */
  private grabbed = false;
  private hopIn = 0;
  /** How near the nearest officer after it is (m). */
  private danger = Infinity;
  /** How far off the first person in its way is, whichever way it goes. */
  private crowded = Infinity;
  private readonly near: { x: number; z: number }[] = [];
  /** Means to take the next one along too. */
  private both = false;

  constructor(
    readonly rules: Gameplay,
    readonly habit: Habit,
    private readonly los: LosTest,
    private readonly rng: Rng,
  ) {
    this.learn();
  }

  /** The streets there are to ride in. */
  private learn(): void {
    const { roads } = this.rules;
    this.mover = new RoadMover(roads, this.rng, this.los);
    this.field = new RouteField(roads, (e) => (this.rules.vehicle.tight ? ANY_EDGE : VEHICLE_EDGE)(e));
    const samples = roads.samples().filter((s) => this.field.canEnter(roads.graph.edges[s.edge]!));
    this.all = samples;
    // In a match every street is worth the same (D-047).
    this.busy = this.rules.area ? samples : samples.filter((s) => {
      const e = roads.graph.edges[s.edge]!;
      return PEDS.busyClasses.includes(e.class) || e.class === 'pedestrian';
    });
  }

  reset(): void {
    if (this.mover.roads !== this.rules.roads) this.learn();
    this.goal = null;
    this.running = this.lost = this.snatch = this.use = false;
    this.avoid.clear();
    this.stuckAt.length = 0;
    this.clock = this.thinkIn = this.routeIn = this.inReach = this.sinceSnatch = this.sinceUse = this.hadFor = this.still = this.backing = this.behind = this.hunger = 0;
    this.both = false;
    this.hopIn = 0;
    this.ramIn = this.habit.ram * (0.5 + this.rng.next());
    this.wheel = -1;
    this.hopped = false;
    this.release();
  }

  private release(): void {
    Object.assign(this.input, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false, stunt: false });
  }

  private get at(): { x: number; z: number } {
    return this.rules.probe;
  }

  /** One tick: what it has its hands on. */
  step(dt: number, others: readonly Seen[]): void {
    const { rules, habit } = this;
    this.clock += dt;
    this.sinceSnatch += dt;
    this.sinceUse += dt;
    this.ramIn -= dt;
    this.hopIn -= dt;
    this.snatch = this.use = false;
    const { motion } = rules.ride;
    if (motion.stun > 0) {
      this.release();
      if (this.goal?.what === 'ram') this.over();
      this.still = 0;
      return;
    }
    const { stars } = rules.wanted;
    const H = R.hunger;
    this.hunger = Math.max(0, Math.min(1, (this.behind + H.ahead) / (H.ahead + H.behind)));
    // Nobody can shake the Patrol for good (D-043): it keeps out of the way of whoever is near.
    this.running = stars > 0 && this.danger < habit.fear * (this.running ? R.flee.gone : 1);

    if ((this.thinkIn -= dt) <= 0) {
      this.thinkIn = R.think;
      this.look(others);
    }
    this.hands(dt);
    this.stuck(dt);
    if (this.backing > 0) {
      this.backing -= dt;
      Object.assign(this.input, { throttle: 0, brake: 1, steer: this.backSteer, boost: false });
      return;
    }
    this.ride(others, dt);
  }

  // --- judgement ------------------------------------------------------------------------------

  private look(others: readonly Seen[]): void {
    const { goal, rules } = this;
    const { x, z } = this.at;
    if (goal && goal.what !== 'ram') goal.age += R.think;
    for (const [i, until] of this.avoid) if (until < this.clock) this.avoid.delete(i);
    this.danger = Infinity;
    for (const u of this.hunters()) this.danger = Math.min(this.danger, Math.hypot(u.x - x, u.z - z));
    const was = this.pressed;
    const hero = this.heroAfter();
    this.pressed = hero !== null;
    this.grabbed = hero !== null && Math.hypot(hero.x - x, hero.z - z) < R.hero.boost;
    // Somebody robbed is after it: the next phone away from them, or else a bit of road.
    if (hero && !was && !this.running) this.setGoal(this.somebody(others, hero) ?? this.rideOn(hero));
    if (this.running) {
      if (goal?.what !== 'go' || goal.age > R.flee.keep || this.reached(goal, 8) || this.cutOff(goal)) this.setGoal(this.awayFrom());
    } else {
      if (this.goal?.what === 'phone') {
        const p = rules.peds.peds[this.goal.ped]!;
        if (this.goal.age > R.giveUp) this.avoid.set(this.goal.ped, this.clock + R.avoid);
        if (!p.active || p.state !== 'using_phone' || this.goal.age > R.giveUp) this.goal = null;
      }
      if (this.goal?.what === 'thing' && (this.goal.age > 4 || this.reached(this.goal, 1.2))) this.goal = null;
      if (this.goal?.what === 'go' && (this.goal.age > 25 || this.reached(this.goal, 8))) this.goal = null;
      if (this.goal?.what !== 'ram') {
        const ram = hero ? -1 : this.somebodyToRam(others);
        if (ram >= 0) this.goFor(ram);
        else if (this.goal === null || this.goal.what === 'go') {
          const next = (hero ? null : this.something()) ?? this.somebody(others, hero);
          if (next) this.setGoal(next);
          else if (this.goal === null) this.setGoal(this.somewhere(this.prey(others)));
        }
      }
    }
    this.reckon(others);
  }

  private heroAfter(): { x: number; z: number } | null {
    const { x, z } = this.at;
    const { near } = R.hero;
    for (const p of this.rules.peds.peds) if (p.active && p.state === 'chase' && p.foe === this.rules.who && (p.x - x) ** 2 + (p.z - z) ** 2 < near * near) return p;
    return null;
  }

  /** A bit of road further on, away from whoever that is, and as much ahead as may be. */
  private rideOn(from: { x: number; z: number }): Goal {
    const { x, z } = this.at;
    const h = this.rules.ride.motion.heading;
    const away = Math.hypot(x - from.x, z - from.z) || 1;
    const [ax, az] = [(x - from.x) / away + Math.sin(h), (z - from.z) / away - Math.cos(h)];
    let best: PathSample | null = null;
    let bestS = -Infinity;
    for (const s of this.all) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < R.hero.on[0] || d > R.hero.on[1]) continue;
      const score = ((s.x - x) * ax + (s.z - z) * az) / d;
      if (score <= bestS || !this.los(x, z, s.x, s.z)) continue;
      bestS = score;
      best = s;
    }
    return best ? { what: 'go', x: best.x, z: best.z, age: 0 } : this.somewhere();
  }

  private setGoal(g: Goal): void {
    this.goal = g;
    this.routeIn = 0;
  }

  private reached(g: { x: number; z: number }, near: number): boolean {
    return Math.hypot(g.x - this.at.x, g.z - this.at.z) < near;
  }

  /** The best phone in sight: near, with more round it, ahead rather than behind, and not one somebody else will be at first. */
  private somebody(others: readonly Seen[], hero: { x: number; z: number } | null = null): Goal | null {
    const { peds } = this.rules.peds;
    const { x, z } = this.at;
    const h = this.rules.ride.motion.heading;
    const top: { i: number; s: number }[] = [];
    const prey = this.prey(others);
    const far = prey ? Math.hypot(prey.x - x, prey.z - z) || 1 : 1;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i]!;
      if (!p.active || p.state !== 'using_phone' || this.avoid.has(i)) continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d > R.sight.phone) continue;
      if (others.some((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (d * 0.5) ** 2)) continue;
      if (this.danger < Infinity && this.hunters().some((u) => Math.hypot(u.x - p.x, u.z - p.z) < this.habit.fear * 0.7)) continue;
      if (hero && (Math.hypot(p.x - hero.x, p.z - hero.z) < R.hero.clear || dx * (hero.x - x) + dz * (hero.z - z) > 0)) continue;
      const ahead = (dx * Math.sin(h) - dz * Math.cos(h)) / (d || 1);
      const wrong = prey ? 1 - (dx * (prey.x - x) + dz * (prey.z - z)) / ((d || 1) * far) : 0;
      const s = 1 / (d + 9 + (1 - ahead) * 11 + wrong * R.ram.drift);
      if (top.length === R.best && s <= top[top.length - 1]!.s) continue;
      top.push({ i, s });
      top.sort((a, b) => b.s - a.s);
      if (top.length > R.best) top.pop();
    }
    let best = -1;
    let bestS = 0;
    for (const t of top) {
      const p = peds[t.i]!;
      let round = 0;
      for (const q of peds) if (q.active && q.state === 'using_phone' && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 100) round++;
      const s = t.s * (1 + this.habit.crowd * Math.min(6, round));
      if (s <= bestS || !this.clear(x, z, p.x, p.z)) continue;
      best = t.i;
      bestS = s;
    }
    return best < 0 ? null : { what: 'phone', ped: best, age: 0 };
  }

  /** Phones on the road first, then a street item if there is a hand free. */
  private something(): Goal | null {
    const { x, z } = this.at;
    let best: { x: number; z: number } | null = null;
    let bestD: number = R.sight.loose;
    for (const l of this.rules.loose) {
      const d = Math.hypot(l.x - x, l.z - z);
      if (d >= bestD || (l.wait > 0 && l.by === this.rules.who && d < 6) || !this.clear(x, z, l.x, l.z)) continue;
      bestD = d;
      best = l;
    }
    if (!best && this.rules.items.held.length < 1) {
      bestD = R.sight.item;
      for (const s of this.rules.items.spots) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (s.wait > 0 || d >= bestD || !this.clear(x, z, s.x, s.z)) continue;
        bestD = d;
        best = s;
      }
    }
    return best && { what: 'thing', x: best.x, z: best.z, age: 0 };
  }

  /** Whoever is near with the most to lose, if it is time for that. Hardly anybody is worth waiting for. */
  private somebodyToRam(others: readonly Seen[]): number {
    const M = R.ram;
    if (this.ramIn > 0) return -1;
    const { x, z } = this.at;
    const { heading } = this.rules.ride.motion;
    let best = -1;
    let bestS = 0;
    others.forEach((o, i) => {
      const d = Math.hypot(o.x - x, o.z - z);
      if (!o.exposed || d > M.far || d < M.near) return;
      const ahead = ((o.x - x) * Math.sin(heading) - (o.z - z) * Math.cos(heading)) / d;
      const s = (3 + o.phones) / (d + 8);
      if (ahead < M.ahead || s <= bestS || !this.clear(x, z, o.x, o.z)) return;
      best = i;
      bestS = s;
    });
    return best;
  }

  /** D-047: whoever it would go for, wherever they are, once it is time for that. */
  private prey(others: readonly Seen[]): Seen | null {
    if (this.ramIn > 0) return null;
    const { x, z } = this.at;
    let best: Seen | null = null;
    let bestS = 0;
    for (const o of others) {
      const s = o.exposed ? (3 + o.phones) / (Math.hypot(o.x - x, o.z - z) + 25) : 0;
      if (s <= bestS) continue;
      best = o;
      bestS = s;
    }
    return best;
  }

  private goFor(rider: number): void {
    const { habit } = this;
    const roll = this.rng.next();
    this.way = roll < habit.turn ? 'turn' : roll < habit.turn + habit.wheelie ? 'wheelie' : 'plain';
    this.wheel = -1;
    this.hopped = false;
    this.setGoal({ what: 'ram', rider, age: 0 });
  }

  /** Done with that, one way or the other. */
  private over(): void {
    this.goal = null;
    this.wheel = -1;
    this.ramIn = this.habit.ram * (2 - this.hunger) * (0.7 + 0.6 * this.rng.next());
  }

  /** Somewhere busy, not too far; or where `prey` is. */
  private somewhere(prey: Seen | null = null): Goal {
    const at = prey && this.rules.roads.nearestSample(prey.x, prey.z, () => true);
    if (at && !this.reached(at, R.ram.far / 2)) return { what: 'go', x: at.x, z: at.z, age: 0 };
    const list = this.busy.length > 0 ? this.busy : this.all;
    let to = list[0]!;
    for (let i = 0; i < 12; i++) {
      to = list[this.rng.int(list.length)]!;
      const d = Math.hypot(to.x - this.at.x, to.z - this.at.z);
      if (d > R.roam[0]! && d < R.roam[1]!) break;
    }
    return { what: 'go', x: to.x, z: to.z, age: 0 };
  }

  private hunters(): readonly { x: number; z: number }[] {
    return this.rules.police.units.filter((u) => u.active && (u.state === 'chase' || u.state === 'search' || u.state === 'spawn'));
  }

  /** Whichever of a few places is furthest from everybody after it, and not past them. */
  private awayFrom(): Goal {
    const F = R.flee;
    const { x, z } = this.at;
    const after = this.hunters().filter((u) => Math.hypot(u.x - x, u.z - z) < F.far);
    let best = this.all[0]!;
    let bestS = -Infinity;
    for (let i = 0; i < F.tries * 3; i++) {
      const s = this.all[this.rng.int(this.all.length)]!;
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < F.near || d > F.far) continue;
      let score = 0;
      let near = 200;
      for (const u of after) {
        near = Math.min(near, Math.hypot(u.x - s.x, u.z - s.z));
        const du = Math.hypot(u.x - x, u.z - z) || 1;
        if (du < d && ((u.x - x) * (s.x - x) + (u.z - z) * (s.z - z)) / (du * d) > 0.75) score -= 80;
      }
      score += near - d * 0.2;
      const e = this.rules.roads.graph.edges[s.edge]!;
      if (e.alley || !VEHICLE_EDGE(e)) score += F.quiet;
      if (after.every((u) => !this.los(u.x, u.z, s.x, s.z))) score += F.quiet / 2;
      if (score <= bestS) continue;
      bestS = score;
      best = s;
    }
    return { what: 'go', x: best.x, z: best.z, age: 0 };
  }

  /** Somebody after it is close, and the way it is going. */
  private cutOff(g: { x: number; z: number; age: number }): boolean {
    if (g.age < 1.2) return false;
    const { x, z } = this.at;
    const h = this.rules.ride.motion.heading;
    return this.hunters().some((u) => {
      const d = Math.hypot(u.x - x, u.z - z);
      return d < R.flee.close && d > 3 && ((u.x - x) * Math.sin(h) - (u.z - z) * Math.cos(h)) / d > 0.8;
    });
  }

  // --- hands ----------------------------------------------------------------------------------

  private hands(dt: number): void {
    const { rules, habit } = this;
    this.inReach = rules.target >= 0 ? this.inReach + dt : 0;
    const by = (k: readonly [number, number]): number => k[0] + (k[1] - k[0]) * this.hunger;
    // On the run too, whatever comes to hand, unless they all but have it.
    const able = !this.running || this.danger > habit.fear * 0.5;
    if (rules.canSnatchAgain) {
      if (this.both && able && rules.cooldown <= 0) {
        this.snatch = true;
        this.both = false;
        this.sinceSnatch = this.inReach = 0;
      }
    } else if (able && this.inReach >= by(habit.react) && this.sinceSnatch >= by(habit.gap) * (this.running ? 1.5 : 1) && rules.cooldown <= 0) {
      this.snatch = true;
      this.sinceSnatch = this.inReach = 0;
      this.both = this.rng.next() < by(habit.pair);
    }
    this.hadFor = rules.items.held.length > 0 ? this.hadFor + dt : 0;
    if (this.hadFor < R.uses.after || this.sinceUse < 1.5) return;
    const { x, z } = this.at;
    const kind = rules.items.held[0]!;
    const h = rules.ride.motion.heading;
    const behind = (o: { x: number; z: number }, far: number): boolean => {
      const d = Math.hypot(o.x - x, o.z - z);
      return d < far && d > 2 && ((o.x - x) * Math.sin(h) - (o.z - z) * Math.cos(h)) / d < -0.6;
    };
    let now = false;
    const near = (far: number): boolean => rules.others(far).length > 0;
    if (kind === 'hands') now = (!this.running && rules.canSnatchNow && this.crowdHere() >= 3) || (near(ITEMS.hands.reach) && rules.itemReady() === 0);
    else if (kind === 'ball') now = near(R.uses.ball) && rules.itemReady() === 0 && rules.riders[rules.ahead()]!.exposed;
    else if (kind === 'horn') now = rules.others(VERSUS.items.horn.reach).some((r) => r.exposed && r.items.vest <= 0);
    else if (kind === 'vest') now = near(R.uses.vest);
    else if (kind === 'bird') now = this.hunger > R.uses.bird && rules.itemReady() === 0;
    else if (kind === 'banana') now = this.hunters().some((u) => behind(u, 14)) || rules.riders.some((r) => r !== rules && r.out === null && behind(r.probe, 10));
    else now = this.hunters().some((u) => Math.hypot(u.x - x, u.z - z) < 24) && rules.policeWatching;
    if (!now) return;
    this.use = true;
    this.sinceUse = 0;
  }

  private crowdHere(): number {
    const { x, z } = this.at;
    let n = 0;
    for (const p of this.rules.peds.peds) if (p.active && p.state === 'using_phone' && (p.x - x) ** 2 + (p.z - z) ** 2 < 49) n++;
    return n;
  }

  // --- riding ---------------------------------------------------------------------------------

  /** Room for a bike in a straight line, by buildings at least. */
  private clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az) || 1;
    const [ox, oz] = [((bz - az) / d) * 0.55, (-(bx - ax) / d) * 0.55];
    return this.los(ax + ox, az + oz, bx + ox, bz + oz) && this.los(ax - ox, az - oz, bx - ox, bz - oz);
  }

  /** Where to head for just now, on the way to the goal. */
  private reckon(others: readonly Seen[]): void {
    const { goal, aim, rules } = this;
    if (!goal) return;
    const { x, z } = this.at;
    let to: { x: number; z: number };
    if (goal.what === 'phone') {
      const p = rules.peds.peds[goal.ped]!;
      // By them on the side of the road they are nearest, or whichever side it is on already.
      const road = rules.roads.nearestSample(p.x, p.z);
      const [rx, rz] = road && Math.hypot(road.x - p.x, road.z - p.z) > 2.5 ? [road.x - p.x, road.z - p.z] : [x - p.x, z - p.z];
      const d = Math.hypot(rx, rz) || 1;
      to = { x: p.x + (rx / d) * R.beside, z: p.z + (rz / d) * R.beside };
      if (!this.clear(x, z, to.x, to.z)) to = p;
    } else if (goal.what === 'ram') {
      const o = others[goal.rider]!;
      to = this.meeting(o);
    } else to = goal;
    const d = Math.hypot(to.x - x, to.z - z);
    if (goal.what !== 'go' || (d < 30 && this.clear(x, z, to.x, to.z))) {
      aim.x = to.x;
      aim.z = to.z;
      return;
    }
    this.byRoad(to);
  }

  /** Where to ride for to go into the side of somebody. */
  private meeting(o: Seen): { x: number; z: number } {
    const M = R.ram;
    const { x, z } = this.at;
    const [dx, dz] = [o.x - x, o.z - z];
    const d = Math.hypot(dx, dz) || 1;
    const speed = Math.max(5, this.rules.ride.speed);
    // They come nearer by both.
    const closing = Math.max(3, speed - (o.vx * dx + o.vz * dz) / d);
    const t = Math.min(M.lead, d / closing);
    const to = { x: o.x + o.vx * t, z: o.z + o.vz * t };
    const pace = Math.hypot(o.vx, o.vz);
    // Straight at each other both would be off, but with the wheel up: past them a little, and in at the last.
    if (this.way !== 'plain' || pace < 3 || -(o.vx * dx + o.vz * dz) / (d * pace) < M.oncoming || d < M.turnIn) return to;
    const side = dx * o.vz - dz * o.vx > 0 ? 1 : -1;
    const off = { x: to.x - (dz / d) * M.aside * side, z: to.z + (dx / d) * M.aside * side };
    return this.clear(x, z, off.x, off.z) ? off : to;
  }

  /** The next bit of the way there along the roads. */
  private byRoad(to: { x: number; z: number }): void {
    const { rules, cursor, aim, pt, field } = this;
    const { roads } = rules;
    const { x, z } = this.at;
    if ((this.routeIn -= R.think) <= 0) {
      this.routeIn = R.route;
      field.rebuild(to.x, to.z);
    }
    if (!this.onRoad(x, z)) {
      const s = roads.nearestSample(x, z);
      if (s) Object.assign(aim, { x: s.x, z: s.z });
      return;
    }
    this.mover.chooseDirection(cursor, field);
    this.mover.advance(cursor, R.ahead.base + Math.abs(rules.ride.speed) * R.ahead.per, true, field);
    roads.pointAt(cursor.edge, cursor.dist, pt);
    const off = Math.min(R.lane, Math.max(0, roads.graph.edges[cursor.edge]!.width / 2 - 1));
    const [dx, dz] = [pt.tx * cursor.dir, pt.tz * cursor.dir];
    aim.x = pt.x + dz * off;
    aim.z = pt.z - dx * off;
    // Not through the corner of a building: as much of the way as can be seen.
    if (!this.clear(x, z, aim.x, aim.z)) {
      const s = roads.nearestSample((x + aim.x) / 2, (z + aim.z) / 2, (q) => this.los(x, z, q.x, q.z) && Math.hypot(q.x - x, q.z - z) > 3);
      if (s) Object.assign(aim, { x: s.x, z: s.z });
    }
  }

  /** Puts the cursor on the road it is on, or can see nearest. */
  private onRoad(x: number, z: number): boolean {
    const { roads } = this.rules;
    const s = roads.nearestSample(x, z, (c) => this.field.canEnter(roads.graph.edges[c.edge]!) && this.los(x, z, c.x, c.z));
    if (!s) return false;
    const { cursor, pt } = this;
    cursor.edge = s.edge;
    // From the sample to abreast of where it is.
    roads.pointAt(s.edge, s.dist, pt);
    cursor.dist = Math.max(0, Math.min(roads.lengths[s.edge]!, s.dist + (x - s.x) * pt.tx + (z - s.z) * pt.tz));
    return true;
  }

  private ride(others: readonly Seen[], dt: number): void {
    const { input, aim, rules, goal } = this;
    const { x, z } = this.at;
    const { motion } = rules.ride;
    const speed = Math.max(0, rules.ride.speed);
    const prey = goal?.what === 'ram' ? others[goal.rider] : undefined;
    // Somebody on the move is ridden for afresh every tick.
    if (prey) Object.assign(aim, this.meeting(prey));
    const [ax, az] = prey ? [aim.x, aim.z] : this.round(aim.x, aim.z, speed);
    const off = angleDelta(Math.atan2(ax - x, -(az - z)), motion.heading);
    const sharp = Math.abs(off);
    const far = Math.hypot(ax - x, az - z);
    const top = Math.min(R.top, rules.ride.tuning.maxSpeed);
    let want = this.running || this.pressed || prey ? top * 2 : top * this.habit.pace;
    for (const [turn, most] of R.corners) if (sharp > turn) { want = Math.min(want, most); break; }
    // Slow enough to be able to take it, and to turn after it.
    if (goal?.what === 'phone' || goal?.what === 'thing') want = Math.min(want, R.approach.base + far * R.approach.per);
    // Nobody close behind: no faster through a crowd than would only brush them.
    const wary = !prey && this.crowded < R.people.gap + speed * R.people.brake && this.danger > R.people.hurry;
    if (wary) want = Math.min(want, PEDS.knockMinSpeed * 0.95);
    input.steer = Math.max(-1, Math.min(1, off * R.steer));
    input.throttle = speed < want ? 1 : 0;
    input.brake = speed > want + (wary ? 0.1 : 1.5) ? 1 : 0;
    const chased = this.running && this.danger < 28;
    const spare = motion.charge > rules.ride.tuning.boostTank * (motion.boosting ? 0.35 : 0.95) && goal?.what === 'go' && this.habit.pace >= 1;
    // (A turn in the air takes some of it.)
    const rush = prey !== undefined && sharp < 0.5 && motion.charge > (this.way === 'turn' ? STUNTS.turn.cost * 2 : 0.2);
    input.boost = sharp < 0.35 && (chased || rush || spare) || (this.grabbed && sharp < 0.8 && motion.charge > 0.3);
    // Somebody in the way and no way round: over them, with nothing held in the air that would turn it.
    const { air } = motion.stunt;
    const O = R.over;
    input.stunt = !prey && air === 0 && this.hopIn <= 0 && goal?.what !== 'phone' && goal?.what !== 'thing' && speed > O.speed && sharp < O.sharp && this.crowded > speed * O.from && this.crowded < speed * O.to;
    if (input.stunt) this.hopIn = O.every;
    if (air > 0) input.steer = input.brake = 0;
    if (prey) this.goInto(prey, sharp, speed, dt);
  }

  /** D-043: the last of the way to another rider, by whichever way it means to. */
  private goInto(o: Seen, sharp: number, speed: number, dt: number): void {
    const M = R.ram;
    const { input, goal, rules } = this;
    const { motion } = rules.ride;
    const { x, z } = this.at;
    const [dx, dz] = [o.x - x, o.z - z];
    const d = Math.hypot(dx, dz) || 1;
    goal!.age += dt;
    const { air } = motion.stunt;
    const past = (dx * Math.sin(motion.heading) - dz * Math.cos(motion.heading)) / d < 0 && d < M.near * 2 && goal!.age > 0.5;
    const busy = air > 0 || (this.wheel >= 0 && this.wheel < M.hold);
    if (!busy && (!o.exposed || past || goal!.age > M.last || d > M.far * 1.3 || !this.los(x, z, o.x, o.z))) {
      this.over();
      return;
    }
    const closing = ((motion.vx - o.vx) * dx + (motion.vz - o.vz) * dz) / d;
    const left = closing > 1 ? Math.max(0, d - VERSUS.ram.reach) / closing : Infinity;
    if (this.way === 'wheelie') {
      if (this.wheel < 0 && left < M.up && sharp < M.sharp && speed > STUNTS.wheelie.minSpeed) this.wheel = 0;
      if (this.wheel >= 0) {
        this.wheel += dt;
        input.stunt = this.wheel < M.hold;
        if (!input.stunt && motion.stunt.mode === 'ride') this.over();
      }
      return;
    }
    if (this.way !== 'turn') return;
    if (!this.hopped) {
      if (left > M.hop || sharp > M.sharp || speed < M.speed || motion.charge < STUNTS.turn.cost) return;
      input.stunt = true;
      this.hopped = true;
    } else if (air > 0) input.steer = motion.stunt.turns === 0 && !motion.stunt.turning ? 1 : 0;
    else if (motion.stunt.mode === 'ride' && !input.stunt && motion.stunt.style > 0) this.over();
  }

  /** The same aim, but not into the side of something. */
  private round(tx: number, tz: number, speed: number): [number, number] {
    const C = R.cars;
    const { x, z } = this.at;
    const d = Math.hypot(tx - x, tz - z);
    if (d < 0.5) return [tx, tz];
    const [fx, fz] = [(tx - x) / d, (tz - z) / d];
    const look = Math.max(C.least, speed * C.look);
    let side = 0;
    let nearest = Infinity;
    for (const c of this.rules.traffic.cars) {
      if (!c.active) continue;
      const size = TRAFFIC_MODEL.kinds[c.kind];
      const along = (c.x - x) * fx + (c.z - z) * fz;
      if (along < 0 || along > look + size.length / 2 || along >= nearest) continue;
      const beside = (c.z - z) * fx - (c.x - x) * fz;
      const turn = Math.abs(Math.sin(c.heading) * fx - Math.cos(c.heading) * fz);
      const wide = (size.width * turn + size.length * Math.sqrt(Math.max(0, 1 - turn * turn))) / 2 + C.room;
      if (Math.abs(beside) > wide) continue;
      nearest = along;
      side = beside > 0 ? beside - wide : beside + wide;
    }
    if (side === 0) return this.betweenPeople(tx, tz, d, speed);
    const k = Math.max(2.5, Math.min(d, nearest));
    const at: [number, number] = [x + fx * k - fz * side, z + fz * k + fx * side];
    if (!this.los(x, z, at[0], at[1])) return [tx, tz];
    return at;
  }

  /** The same way or a little to a side of it, whichever has fewest people in it: knocking them down is a crime like any other. */
  private betweenPeople(tx: number, tz: number, d: number, speed: number): [number, number] {
    const P = R.people;
    const { x, z } = this.at;
    this.crowded = Infinity;
    if (speed < PEDS.knockMinSpeed * 0.7) return [tx, tz];
    const look = Math.min(P.most, Math.max(P.least, speed * P.look));
    const { near } = this;
    near.length = 0;
    for (const p of this.rules.peds.peds) if (p.active && p.state !== 'knocked' && (p.x - x) ** 2 + (p.z - z) ** 2 < look * look) near.push(p);
    if (near.length === 0) return [tx, tz];
    const straight = Math.atan2(tx - x, -(tz - z));
    let best = 0;
    let bestCost = Infinity;
    for (const turn of P.turns) {
      const [fx, fz] = [Math.sin(straight + turn), -Math.cos(straight + turn)];
      let cost = Math.abs(turn) * P.bend;
      let first = Infinity;
      for (const p of near) {
        // Not somebody beyond where it is going.
        const along = (p.x - x) * fx + (p.z - z) * fz;
        if (along < 0.2 || along > (turn === 0 ? Math.min(look, d + 1) : look)) continue;
        if (Math.abs((p.z - z) * fx - (p.x - x) * fz) > P.room) continue;
        cost += 1 + (1 - along / look) * 2;
        first = Math.min(first, along);
      }
      if (cost >= bestCost || (turn !== 0 && !this.los(x, z, x + fx * look * 0.7, z + fz * look * 0.7))) continue;
      bestCost = cost;
      best = turn;
      this.crowded = first;
    }
    if (best === 0) return [tx, tz];
    return [x + Math.sin(straight + best) * look, z - Math.cos(straight + best) * look];
  }

  private stuck(dt: number): void {
    const S = R.stuck;
    if (this.backing > 0) return;
    this.still = Math.abs(this.rules.ride.speed) < S.speed && this.input.throttle > 0 ? this.still + dt : 0;
    if (this.still < S.after) return;
    this.still = 0;
    this.backing = S.back;
    this.backSteer = this.rng.next() < 0.5 ? -1 : 1;
    if (this.goal?.what === 'phone') this.avoid.set(this.goal.ped, this.clock + R.avoid);
    if (this.goal?.what === 'ram') this.over();
    if (!this.running) this.goal = null;
    this.stuckAt.push(this.clock);
    while (this.stuckAt.length > 0 && this.stuckAt[0]! < this.clock - S.forget) this.stuckAt.shift();
    if (this.stuckAt.length < S.times) return;
    this.lost = true;
    this.stuckAt.length = 0;
  }
}

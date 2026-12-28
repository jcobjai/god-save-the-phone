import * as THREE from 'three';
import { BUSKERS, CLEANERS, GFX, SWEEPERS } from '../config';
import type { Outfit } from '../render/Figures';
import { pedOutfit } from '../render/wardrobe';
import { hash01 } from '../map/geom2d';
import { Person, Rig, type Stance, outfitShapes, shapes, stand } from '../people/People';
import type { Cast } from '../people/cast';
import { standingLevel } from '../people/shade';
import { Stood } from '../people/stood';
import { wiping } from './wiping';
import { type Drink, Held, type Thing, broomIn, cupIn, inHand } from './held';
import { bellows, playing, squeezed } from './playing';
import { stroke, sweeping } from './sweeping';
import type { Standing } from './kit';

/**
 * GFX-MAP, step 89: who is in the town's shops. Every room says where its staff and customers stand (`Kit.somebody`), and
 * only the hand-built street had anybody there. There are thousands of places, so a few people (`GFX.keepers.most`) are
 * whoever is in the shops nearest the camera: each stands in one until it is no longer among the nearest, then in another.
 */

export type { Standing } from './kit';

/** Dressed from the same wardrobe as everybody else, in what is worn indoors. */
export function indoors(i: number, shirt: number, staff: boolean): Outfit {
  const o = { ...pedOutfit((i * 7919 + 404) % 65536) };
  if (['hardhat', 'cyclehelmet', 'sunhat'].includes(o.hair)) o.hair = i % 2 ? 'short' : 'bob';
  return Object.assign(o, { pack: null, extra: 'none', torso: 'jacket', torsoTile: staff ? 'fig_tshirt' : (['fig_blouse', 'fig_hoodie', 'fig_denim', 'fig_tshirt'] as const)[i % 4]!, armTile: staff || i % 4 === 3 ? 'fig_shortsleeve' : 'fig_sleeve', legTile: i % 3 ? 'fig_jeans' : 'fig_trousers', top: shirt, arms: shirt });
}

const ease = (k: number): number => {
  const q = Math.max(0, Math.min(1, k));
  return q * q * (3 - 2 * q);
};
/** From one value to the next of a row picked by lot, resting at each: `every` s apart, `over` s to go from one to the other. */
export function restless(i: number, what: number, t: number, every: number, over: number): number {
  const at = t / every + hash01(i, what);
  const k = Math.floor(at);
  const [a, b] = [hash01(i * 31 + what, k), hash01(i * 31 + what, k + 1)];
  return a + (b - a) * ease(((at - k) * every) / over);
}
/** `tip`: how far what they drink from is tipped (rad). */
export interface Holding extends Stance {
  tip: number;
}
/** What stands on the ground by whoever has a thing in hand, and where. */
const BY: Partial<Record<Drink, readonly [Thing, THREE.Matrix4]>> = {
  blade: ['bucket', new THREE.Matrix4().makeTranslation(CLEANERS.bucket, 0, -0.1)],
  broom: ['barrow', new THREE.Matrix4().makeTranslation(-0.05, 0, SWEEPERS.barrow)],
  accordion: ['case', new THREE.Matrix4().makeRotationY(0.12).setPosition(0.08, 0, -BUSKERS.case)],
};
const HAND = new THREE.Vector3();
const POSE: Holding = { armL: 0, armR: 0, elbow: 0, elbowL: 0, lean: 0, turn: 0, twist: 0, sit: false, tip: 0 };

/**
 * GFX-MAP, step 102: how the `i`-th of them holds themselves at `t` s. Everybody breathes and looks about; staff see to
 * something with their hands by fits and starts; a customer shifts, or looks at what is in their hand; somebody at a table
 * drinks now and then. One object, written over at each call.
 */
export function idle(i: number, staff: boolean, sit: boolean, t: number, has?: Drink, lap = false): Holding {
  const breath = Math.sin(t * 1.5 + i * 1.7) * 0.012;
  const look = restless(i, 1, t, 3.4, 0.7) - 0.5;
  const shift = restless(i, 2, t, 6.5, 1.4) - 0.5;
  POSE.sit = sit;
  POSE.tip = 0;
  POSE.twist = shift * (sit ? 0.16 : 0.4);
  // A drink: up, a moment there, down again.
  const at = (t / 11 + hash01(i, 3)) % 1;
  const sip = ease(at / 0.08) * (1 - ease((at - 0.2) / 0.1));
  if (has) POSE.tip = 0.75 * ease((at - 0.07) / 0.05) * (1 - ease((at - 0.17) / 0.05));
  if (sit && lap) {
    POSE.armL = 0.34 + shift * 0.08;
    POSE.armR = 0.34 - shift * 0.08;
    POSE.elbow = POSE.elbowL = 0.95;
    POSE.lean = -0.04 + breath + Math.max(0, shift) * 0.25;
    POSE.turn = look * 1.4;
  } else if (sit) {
    POSE.armL = 0.6 + shift * 0.1;
    // (With something in the hand it goes all the way to the mouth.)
    POSE.armR = 0.75 + sip * (has ? 0.75 : 0.35);
    POSE.elbow = 1.15 + sip * (has ? 0.95 : 0.6);
    POSE.elbowL = 1.15 + shift * 0.1;
    POSE.lean = 0.06 + breath - sip * 0.05;
    POSE.turn = 0.1 + look * 1.1 * (1 - sip);
  } else if (has) {
    // Standing with it: held before the chest, the other arm down.
    POSE.armL = 0.08 + shift * 0.1;
    POSE.armR = 0.35 + shift * 0.06 * (1 - sip) + sip * 1.15;
    POSE.elbow = 1.45 + sip * 0.65;
    POSE.elbowL = 0.3 - shift * 0.1;
    POSE.lean = 0.02 + breath - sip * 0.06;
    POSE.turn = look * 1.3 * (1 - sip);
  } else if (staff) {
    const busy = ease((restless(i, 3, t, 4.2, 0.8) - 0.3) * 4);
    POSE.armL = 0.55 + Math.sin(t * 4.3 + i) * 0.13 * busy;
    POSE.armR = 0.6 + Math.sin(t * 5.1 + i * 2.3) * 0.16 * busy;
    POSE.elbow = 0.9 + Math.sin(t * 3.7 + i) * 0.12 * busy;
    POSE.elbowL = 0.9 + Math.sin(t * 4.1 + i * 1.3) * 0.12 * busy;
    POSE.lean = 0.05 + busy * 0.1 + breath;
    POSE.turn = look * (1.3 - busy * 0.6);
  } else {
    const holds = i % 3 === 0;
    const sees = holds ? ease((restless(i, 3, t, 5, 0.9) - 0.4) * 4) : 0;
    POSE.armL = 0.05 + shift * 0.08;
    POSE.armR = holds ? 0.45 + sees * 0.3 : 0.1 - shift * 0.08;
    POSE.elbow = holds ? 1.2 + sees * 0.35 : 0.25 + shift * 0.1;
    POSE.elbowL = 0.25 - shift * 0.1;
    POSE.lean = 0.02 + breath + sees * 0.08;
    POSE.turn = look * 1.5 * (1 - sees * 0.8);
  }
  return POSE;
}

/** Step 391: what somebody is really given: nobody whose dress may mean they take no beer holds a pint. */
export const poured = (o: Outfit, has: Drink): Drink => (has === 'pint' && reserved(o) ? 'cup' : has);
/** Step 595: whose dress may mean they would rather not be in a bar or a tattooist's. (What they wear, never who they are, is all there is to go by.) */
export const reserved = (o: Outfit): boolean => o.torso === 'robe' || o.recipe === 'thobe' || o.recipe === 'abaya' || DRY.includes(o.hair);
const DRY: readonly string[] = ['hijab', 'kufi'];
/** Step 606: who is dressed for some other work than a shop's: a builder sold theatre tickets. */
export const onAnotherJob = (o: Outfit): boolean => ['builder', 'rider', 'cyclist'].includes(o.recipe ?? '');

/** How much (0..1) the `i`-th of them minds what happened `since` s ago, `far` m away: each in their own time, those outside from further. */
export function heed(i: number, since: number, far: number, out: boolean): number {
  const H = GFX.keepers.heed;
  if (since < 0 || far > (out ? H.out : H.glass)) return 0;
  const from = H.lag[0]! + (H.lag[1]! - H.lag[0]!) * hash01(i, 41);
  const last = H.last[0]! + (H.last[1]! - H.last[0]!) * hash01(i, 42);
  return ease((since - from) / H.turn) * (1 - ease((since - from - last) / (H.turn * 1.6)));
}

/** That pose turned `k` of the way to look at (x, z) from the place `at`: the waist a little, the head the rest, neither further than it goes. */
export function attend(p: Holding, at: readonly number[], x: number, z: number, k: number): Holding {
  const [dx, dz] = [x - at[12]!, z - at[14]!];
  // Into their own frame: they face -z.
  const want = Math.atan2(-(dx * at[0]! + dz * at[2]!), -(dx * at[8]! + dz * at[10]!));
  const twist = Math.max(-0.6, Math.min(0.6, want * 0.35));
  const turn = Math.max(-1.1, Math.min(1.1, want - twist));
  p.twist += (twist - p.twist) * k;
  p.turn += (turn - p.turn) * k;
  return p;
}

/** Who is there and how much of them: `now` gives way to `want` over `fade` s each, or at once where nobody can see it. */
export function swap(s: { now: Standing | null; there: number }, want: Standing | null, seen: boolean, dt: number, fade: number): { now: Standing | null; there: number } {
  if (!seen) return { now: want, there: want ? 1 : 0 };
  if (s.now === want) return { now: want, there: want ? Math.min(1, s.there + dt / fade) : 0 };
  const there = s.now ? s.there - dt / fade : 0;
  return there > 1e-6 ? { now: s.now, there } : { now: want, there: 0 };
}

/**
 * Which place each of `held.length` people has: the nearest places within `reach` of (x, z), a place already held counting
 * as `keep` m nearer than it is. Whoever keeps a place keeps the same one.
 */
export function seat(places: readonly Standing[], held: readonly (Standing | null)[], x: number, z: number, reach: number, keep: number, minds: (i: number) => boolean = () => false, busy: (i: number) => boolean = () => false): (Standing | null)[] {
  const fits = (q: Standing, i: number): boolean => !(q.wary && minds(i)) && !(q.apron && busy(i));
  const had = new Set(held);
  const near: { q: Standing; d: number }[] = [];
  for (const q of places) {
    const d = Math.hypot(q.at[12]! - x, q.at[14]! - z) - (had.has(q) ? keep : 0) - (q.out ? GFX.keepers.out : 0);
    if (d < reach) near.push({ q, d });
  }
  near.sort((a, b) => a.d - b.d);
  near.length = Math.min(near.length, held.length);
  const wanted = new Set(near.map((n) => n.q));
  const out = held.map((q, i) => (q && fits(q, i) && wanted.delete(q) ? q : null));
  // Whoever is free, by the place and not in turn: the first of them would be at every shop one comes to.
  const free = out.flatMap((q, i) => (q ? [] : [i]));
  // (Those not everybody goes to choose first.)
  const picky = (q: Standing): number => (q.wary ? 2 : 0) + (q.apron ? 1 : 0);
  for (const q of [...wanted].sort((a, b) => picky(b) - picky(a))) {
    const may = free.filter((i) => fits(q, i));
    if (!may.length) continue;
    const i = may[Math.floor(hash01(Math.round(q.at[12]! * 10), Math.round(q.at[14]! * 10)) * may.length)]!;
    free.splice(free.indexOf(i), 1);
    out[i] = q;
  }
  return out;
}

const SHOP = (i: number): Outfit => indoors(i, 0x2f4f6a, false);

export class Keepers {
  readonly root = new THREE.Group();
  /** PEOPLE-REAL: they are the cast's to draw (`draw`), if it is there. */
  cast: Cast | null = null;
  private readonly people: (Person | Stood)[] = [];
  /** Of those the cast draws: where they are this frame, how they hold themselves. */
  private readonly shown: { q: Standing | null; pose: Holding }[] = [];
  /** The place each is wanted in, and the one they are in, which is another while they come or go. */
  private held: (Standing | null)[] = [];
  private readonly here: { now: Standing | null; there: number }[] = [];
  /** What each has in their hand, where it was last put. */
  private readonly drinks: THREE.Matrix4[] = [];
  private readonly base = new THREE.Matrix4();
  private time = 0;
  private frame = 0;
  private readonly rig = new Rig();
  private readonly last = new THREE.Vector3(Infinity, 0, 0);
  private readonly look = new THREE.Vector3();
  private stale = true;

  private readonly glasses: Held;
  /** Shop people, not builders or sweepers: those are dressed for what they do. */
  private readonly shop: boolean;
  private readonly event = { x: 0, z: 0, at: -99 };

  /** `most` people, taking the places within `reach` m, each dressed by `dress`: shop people, unless told otherwise (step 378). */
  constructor(private readonly most: number = GFX.keepers.most, private readonly reach: number = GFX.keepers.reach, private readonly dress: (i: number) => Outfit = SHOP) {
    this.shop = dress === SHOP;
    this.glasses = new Held(most);
    this.root.name = 'keepers';
    this.root.add(this.glasses.root);
  }

  /** Something happened at (x, z) worth looking at. */
  notice(x: number, z: number): void {
    Object.assign(this.event, { x, z, at: this.time });
  }

  /** The places have changed: a cell has come or gone. */
  changed(): void {
    this.stale = true;
  }

  /** One more of them, once their shapes are made; one a frame at most. */
  private hire(): void {
    const i = this.people.length;
    if (i >= this.most) return;
    const o = this.dress(i);
    if (this.cast) {
      this.people.push(new Stood(o));
      this.shown.push({ q: null, pose: { ...POSE } });
    } else {
      if (!outfitShapes(o, [2]).every(([key, level]) => shapes.has(key, level))) return;
      const p = new Person(o, GFX.keepers.fill);
      p.root.visible = false;
      p.root.traverse((m) => (m.castShadow = false));
      this.people.push(p);
      this.root.add(p.root);
    }
    this.held.push(null);
    this.here.push({ now: null, there: 0 });
    this.drinks.push(new THREE.Matrix4());
    this.stale = true;
  }

  /** `time`: a clock in seconds. */
  update(camera: THREE.Camera, places: () => readonly Standing[], time: number): void {
    this.hire();
    const C = GFX.keepers;
    const dt = Math.max(0, Math.min(0.1, time - this.time));
    this.time = time;
    this.frame++;
    const e = camera.matrixWorld.elements;
    const [x, z] = [e[12]!, e[14]!];
    if (this.stale || Math.hypot(x - this.last.x, z - this.last.z) > C.step) {
      this.stale = false;
      this.last.set(x, 0, z);
      this.held = seat(places(), this.held, x, z, this.reach, C.keep, (i) => reserved(this.people[i]!.outfit), (i) => this.shop && onAnotherJob(this.people[i]!.outfit));
    }
    this.look.set(-e[8]!, 0, -e[10]!).normalize();
    if (!this.cast) this.glasses.clear();
    this.people.forEach((p, i) => {
      const was = this.here[i]!;
      const want = this.held[i]!;
      // (They are never culled by the renderer: their bones are not where their mesh is.)
      const ahead = (q: Standing | null): boolean => q !== null && (q.at[12]! - x) * this.look.x + (q.at[14]! - z) * this.look.z > -1.5;
      const is = was.now === want && was.there === (want ? 1 : 0) ? was : swap(was, want, ahead(was.now) || ahead(want), dt, C.fade);
      this.here[i] = is;
      const q = is.now;
      const seen = ahead(q) && is.there > 0;
      if (p instanceof Stood) {
        const s = this.shown[i]!;
        s.q = seen ? q : null;
        if (s.q) Object.assign(s.pose, this.holding(i, s.q, x, z));
        return;
      }
      const fresh = was.now !== q || !p.root.visible;
      if (q && was.now !== q) {
        p.setTop(q.shirt);
        // Behind glass, under the shop's own ceiling, no shadow of theirs reaches anywhere it could be seen; on the pavement it does.
        p.root.traverse((m) => (m.castShadow = q.out === true));
      }
      p.root.visible = seen;
      if (!q || !p.root.visible) return;
      p.there = is.there;
      const d = Math.hypot(q.at[12]! - x, q.at[14]! - z);
      p.detail(standingLevel(d, p.detailLevel), true);
      const still = !fresh && d > C.slow && (this.frame + i) % 3 > 0;
      const cup = this.drinks[i]!;
      if (!still) {
        const pose = this.holding(i, q, x, z);
        stand(this.rig, this.base.fromArray(q.at), p.outfit, pose);
        p.pose(this.rig);
        if (fresh) p.grip(false, q.has !== undefined);
        if (q.has) cup.copy(this.inIt(i, q, inHand(this.rig, this.base, pose.tip), pose.twist));
      }
      if (q.has) this.glasses.add(poured(p.outfit, q.has), cup, is.there);
      this.beside(q, is.there);
    });
  }

  /** Steps 387, 390: a window cleaner's bucket, a sweeper's barrow. */
  private beside(q: Standing, there: number): void {
    const by = q.has && BY[q.has];
    if (by) this.glasses.add(by[0], this.by.fromArray(q.at).multiply(by[1]), there);
  }
  /** What the `i`-th holds, a drink being at `cup`: a broom stands on the ground, an accordion is before the chest. */
  private inIt(i: number, q: Standing, cup: THREE.Matrix4, twist: number): THREE.Matrix4 {
    if (q.has === 'accordion') return squeezed(HAND.setFromMatrixPosition(cup), this.base, twist, 1 + 0.07 * bellows(i, this.time));
    if (q.has !== 'broom') return cup;
    const { side, up } = stroke(i, this.time);
    return broomIn(HAND.setFromMatrixPosition(cup), this.base, side, up);
  }
  private readonly by = new THREE.Matrix4();

  /** How the `i`-th holds themselves at `q`, seen from (x, z). */
  private holding(i: number, q: Standing, x: number, z: number): Holding {
    const { event, look, time } = this;
    const pose = q.has === 'blade' ? wiping(i, time, POSE) : q.has === 'broom' ? sweeping(i, time, POSE) : q.has === 'accordion' ? playing(i, time, POSE) : idle(i, q.apron !== 0, q.sit, time, q.has, q.lap);
    const k = heed(i, time - event.at, Math.hypot(q.at[12]! - event.x, q.at[14]! - event.z), q.out === true);
    // At whoever did it, who is a little before the camera, and not at where it was.
    const ahead = GFX.keepers.heed.ahead;
    return k > 0 ? attend(pose, q.at, x + look.x * ahead, z + look.z * ahead, k) : pose;
  }

  /** PEOPLE-REAL: the cast draws them, between `figures.begin` and `figures.end`. */
  draw(dt: number): void {
    const { cast } = this;
    if (!cast) return;
    this.glasses.clear();
    if (!cast.on) return;
    this.shown.forEach(({ q, pose }, i) => {
      const p = this.people[i];
      if (!q || !(p instanceof Stood)) return;
      this.base.fromArray(q.at);
      // Whoever has no place left in the crowd is not in the shop either.
      if (!cast.wants(p.outfit, this.base)) return;
      // First: what they wear, and how much of them is there, goes to the card with them.
      cast.retop(p.outfit, q.shirt);
      cast.there(p.outfit, this.here[i]!.there);
      p.draw(cast, this.base, pose, dt, q.out ? 0 : GFX.cast.indoors, q.has !== undefined, pose.tip);
      if (q.has) this.glasses.add(poured(p.outfit, q.has), this.inIt(i, q, cupIn(cast.rightHand, this.base, pose.tip), pose.twist), this.here[i]!.there);
      this.beside(q, this.here[i]!.there);
    });
  }
}

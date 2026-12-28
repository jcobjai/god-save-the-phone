import { type Thread, share } from '../core/share';
import type { ShapeDone, ShapeJob } from './shapeJob';
import * as THREE from 'three';
import { BODY } from '../render/bodyKit';
import type { Outfit } from '../render/Figures';
import * as P from './parts';
import { GFX } from '../config';
import { type Dye, type Stuff, dyed, dyedWhole, heldLight, holdScreen, levelFor, wholeOf } from './shade';
import { HEAD_SCALE, HEAD_UP, JOINT, JOINTS, SHOULDER, bindMatrices } from './skeleton';

/** Where the joints are for one pose, as `Figures` works them out. */
export class Rig {
  readonly at = Array.from({ length: JOINTS }, () => new THREE.Matrix4());
}

const BIND_INVERSE = bindMatrices().map((m) => m.invert());
const FEMININE = new Set(['long', 'bob', 'bun', 'hijab']);
const EYES = [0x3a2412, 0x2a1a0e, 0x4a3018, 0x5a4a22, 0x3f5a3a, 0x4a6a7a, 0x2f4a6a];
const HAIR_STUFF: Partial<Record<string, Stuff>> = { beanie: 'knit', cap: 'cap', sunhat: 'straw', hijab: 'scarf', flatcap: 'tweed', kufi: 'knit', hardhat: 'shell', cyclehelmet: 'shell', helmet: 'shell', hood: 'hood' };

interface TopSpec {
  shape: P.Top;
  stuff: Stuff;
}
const TOPS: Record<string, TopSpec> = {
  fig_hoodie: { shape: 'hoodie', stuff: 'hoodie' }, fig_denim: { shape: 'jacket', stuff: 'denim' }, fig_suit: { shape: 'suit', stuff: 'suit' }, fig_dress: { shape: 'dress', stuff: 'dress' }, fig_coat: { shape: 'coat', stuff: 'coat' },
  fig_tshirt: { shape: 'tee', stuff: 'tee' }, fig_windbreaker: { shape: 'jacket', stuff: 'windbreaker' }, fig_puffer: { shape: 'puffer', stuff: 'puffer' }, fig_blouse: { shape: 'shirt', stuff: 'blouse' }, fig_hivis: { shape: 'jacket', stuff: 'hivis' },
  fig_lycra: { shape: 'lycra', stuff: 'lycra' }, fig_thobe: { shape: 'robe', stuff: 'thobe' }, fig_kurta: { shape: 'kurta', stuff: 'kurta' }, fig_patrol: { shape: 'jacket', stuff: 'patrol' }, fig_overall: { shape: 'jacket', stuff: 'overall' },
};
const LEGS: Record<string, { shape: P.Legs; stuff: Stuff }> = {
  fig_jeans: { shape: 'jeans', stuff: 'jeans' }, fig_trousers: { shape: 'trousers', stuff: 'trousers' }, fig_shorts: { shape: 'shorts', stuff: 'shorts' }, fig_tights: { shape: 'tights', stuff: 'tights' }, fig_barelegs: { shape: 'bare', stuff: 'skin' },
  fig_patrolleg: { shape: 'trousers', stuff: 'patrolLeg' }, fig_hivisleg: { shape: 'trousers', stuff: 'hivisLeg' }, fig_overallleg: { shape: 'trousers', stuff: 'overall' },
};

/**
 * Shapes, made once each. Making one is a big piece of work (most of a second for a fine head), so those asked for mid-ride
 * are made on another thread and turn up a few frames later; whoever needs them is drawn the old way until then.
 */
class Shapes {
  private readonly made = new Map<string, THREE.BufferGeometry>();
  private readonly queue = new Map<string, P.Recipe>();
  private readonly out = new Map<number, string>();
  private worker: Worker | null | undefined;
  private next = 1;
  /** Longest single shape made here, on this thread (ms). */
  worst = 0;
  has(key: string, level: number): boolean {
    return this.made.has(`${key}@${level}`);
  }
  /** Level 0 is for close up; 1 for across the street; 2 for further. Made here and now if need be. */
  get(key: string, level: number, recipe: P.Recipe): THREE.BufferGeometry {
    const k = `${key}@${level}`;
    let g = this.made.get(k);
    if (!g) {
      const t0 = performance.now();
      g = P.at(COARSE[level]!, () => P.shapeOf(recipe));
      this.worst = Math.max(this.worst, performance.now() - t0);
      this.made.set(k, g);
      this.queue.delete(k);
    }
    return g;
  }
  /** Ask for a shape to be made when there is time. */
  want(key: string, level: number, recipe: P.Recipe): void {
    const k = `${key}@${level}`;
    if (!this.made.has(k) && !this.queue.has(k)) this.queue.set(k, recipe);
  }
  get waiting(): number {
    return this.queue.size + this.out.size;
  }
  /** Make everything asked for, here and now (the scene harness, which never gives the other thread a turn). */
  settle(): void {
    for (const [k, recipe] of [...this.queue]) {
      const at = k.lastIndexOf('@');
      this.get(k.slice(0, at), Number(k.slice(at + 1)), recipe);
    }
    this.out.clear();
  }
  /** Send what was asked for to the other thread (or, without one, make it here until `ms` have gone). */
  work(ms: number): void {
    if (this.worker === undefined) this.worker = this.spawn();
    const t0 = performance.now();
    for (const [k, recipe] of this.queue) {
      const at = k.lastIndexOf('@');
      if (this.worker) {
        if (this.out.size >= 2) return;
        if ([...this.out.values()].includes(k)) continue;
        const id = this.next++;
        this.out.set(id, k);
        this.worker.postMessage({ id, recipe, coarse: COARSE[Number(k.slice(at + 1))]! });
      } else {
        if (performance.now() - t0 > ms) return;
        this.get(k.slice(0, at), Number(k.slice(at + 1)), recipe);
      }
    }
  }
  /**
   * GFX-MAP, step 54: make these on `threads` other threads while the game loads. Resolves when they are in; what is
   * missing then is made by whoever needs it, as before.
   */
  prepare(list: readonly ShapeWanted[], threads: number, spawn: () => Thread<ShapeJob, ShapeDone> | null = () => shapeThread() as unknown as Thread<ShapeJob, ShapeDone> | null): Promise<void> {
    const todo = list.filter(([key, level]) => !this.has(key, level));
    return share(todo.length, threads, spawn, (id) => ({ id, recipe: todo[id]![2], coarse: COARSE[todo[id]![1]]! }), (d) => this.keep(`${todo[d.id]![0]}@${todo[d.id]![1]}`, d));
  }
  /** A shape back from another thread, unless it has been made here meanwhile. */
  private keep(k: string, d: ShapeDone): void {
    if (this.made.has(k)) return;
    const g = new THREE.BufferGeometry();
    for (const a of d.attributes) g.setAttribute(a.name, new THREE.BufferAttribute(a.array, a.itemSize));
    if (d.index) g.setIndex(new THREE.BufferAttribute(d.index, 1));
    this.made.set(k, g);
    this.queue.delete(k);
  }
  private spawn(): Worker | null {
    try {
      const w = shapeThread();
      if (!w) return null;
      w.onmessage = (e: MessageEvent<ShapeDone>) => {
        const k = this.out.get(e.data.id);
        this.out.delete(e.data.id);
        if (k) this.keep(k, e.data);
      };
      w.onerror = () => {
        // Make them here instead.
        this.worker = null;
        this.out.clear();
      };
      return w;
    } catch {
      return null;
    }
  }
}
/** Shapes to make ahead: key, level, recipe. */
export type ShapeWanted = readonly [key: string, level: number, recipe: P.Recipe];
export type { ShapeDone, ShapeJob } from './shapeJob';
const shapeThread = (): Worker | null => (typeof Worker === 'undefined' ? null : new Worker(new URL('./shapeWorker.ts', import.meta.url), { type: 'module' }));
/** `?nomerge` gives a mesh a part again, to compare. */
const WHOLE = GFX.people.on && !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('nomerge'));
const COARSE = [1, 2.1, 3.6] as const;
/** Time a frame may spend making shapes (ms). */
const WORK_MS = 4;
export const shapes = new Shapes();

/** Small stream of rolls from whatever tells two people apart. */
function roller(o: Outfit): () => number {
  let a = Math.imul((Math.round(o.build * 9973) ^ Math.round(o.height * 7919131) ^ o.skin ^ (o.top << 3) ^ (o.hairColor << 1)) + 77, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Part {
  key: string;
  recipe: P.Recipe;
  dye: Dye;
  hand?: 'open' | 'closed';
}
const plans = new WeakMap<Outfit, Part[]>();
/** What somebody is made of: shapes, and how each is dyed. The same rolls every time for the same outfit. */
function plan(outfit: Outfit): Part[] {
  const got = plans.get(outfit);
  if (got) return got;
  const roll = roller(outfit);
  const o = outfit;
  const seed = roll() * 10;
  const shape: P.Shape = FEMININE.has(o.hair) || o.torso === 'dress' ? 'f' : 'm';
  const ti = (d: Dye): Dye => ({ seed, skin: o.skin, fill: 0, ...d });
  const out: Part[] = [];
  const put = (key: string, recipe: P.Recipe, dye: Dye, hand?: 'open' | 'closed'): void => void out.push({ key, recipe, dye, hand });
  const grey = ((o.hairColor >> 16) & 255) > 95 && Math.abs(((o.hairColor >> 16) & 255) - (o.hairColor & 255)) < 30;
  const hat = HAIR_STUFF[o.hair] !== undefined;
  // Under a hat the hair is whatever goes with the brows.
  const hairTint = hat ? [0x1c1512, 0x2a1d16, 0x4a3020, 0x17120f][Math.floor(roll() * 4)]! : o.hairColor;
  const fi = Math.floor(roll() * P.FACES.length);
  const beard = o.faceTile === 'fig_face_beard';

  const short = o.armTile === 'fig_shortsleeve';
  const t = TOPS[o.torsoTile] ?? TOPS.fig_hoodie!;
  const robe = o.torso === 'robe' ? 'robe' : t.shape;
  const longArms = !short && (robe === 'tee' || robe === 'dress' || robe === 'lycra');
  put(`top_${robe}_${shape}_${longArms}`, ['top', robe, shape, longArms], ti({ stuff: t.stuff, tint: o.top, tint2: o.hairColor }));
  const bareArms = !longArms && (robe === 'tee' || robe === 'dress' || robe === 'lycra');
  put(`skin_${shape}_${bareArms}`, ['skin', shape, bareArms], ti({ stuff: 'skin', tint: 0xffffff }));
  const l = LEGS[o.legTile] ?? LEGS.fig_jeans!;
  const legTint = l.stuff === 'tights' ? (o.recipe === 'cyclist' ? 0x141416 : [0x18181b, 0x2a2420, 0x1c2230][Math.floor(roll() * 3)]!) : o.legs;
  put(`leg_${l.shape}_${shape}`, ['leg', l.shape, shape], ti({ stuff: l.stuff, tint: legTint }));
  if (l.shape === 'shorts') put(`leg_bare_${shape}`, ['leg', 'bare', shape], ti({ stuff: 'skin', tint: 0xffffff }));
  const formal = o.recipe === 'suit' || o.recipe === 'office' || o.recipe === 'mayfair' || o.recipe === 'elder' || o.recipe === 'thobe' || o.recipe === 'abaya' || o.recipe === 'kurta';
  const boots = o.recipe === 'builder' || o.torsoTile === 'fig_patrol' || (o.torsoTile === 'fig_coat' && roll() < 0.5);
  const shoe: P.Shoe = boots ? 'boot' : formal ? 'leather' : 'trainer';
  put(`shoe_${shoe}`, ['shoe', shoe], ti({ stuff: shoe === 'trainer' ? 'trainer' : 'leather', tint: shoe === 'trainer' ? [0xe9e6de, 0x1c1c1f, 0xb8b4ac, 0x7a2f2a, 0x2f4a6a][Math.floor(roll() * 5)]! : [0x17110d, 0x3a2416, 0x0f0f10, 0x5a3a22][Math.floor(roll() * 4)]!, tint2: [0xc0392b, 0x22242a, 0x2f6a8a, 0xe9b23a][Math.floor(roll() * 4)]! }));

  if (o.mask) {
    put('balaclava', ['balaclava'], ti({ stuff: 'knit', tint: 0x16171b, tint2: 0x16171b }));
    put('brow', ['brow'], ti({ stuff: 'skin', tint: 0xffffff }));
  } else put(`head_${fi}`, ['head', fi], ti({ stuff: 'face', tint: o.skin, tint2: hairTint, stubble: shape === 'm' ? (beard ? 0.7 : roll() * 0.75) : 0, old: grey ? 1 : 0 }));
  put('eyes', ['eyes'], ti({ stuff: 'eye', tint: EYES[Math.floor(roll() * EYES.length)]! }));
  const hair = o.hair === 'short' && roll() < 0.4 ? 'crop' : o.hair;
  put(`hair_${hair}`, ['hair', hair], ti({ stuff: o.torsoTile === 'fig_patrol' && o.hair === 'cap' ? 'patrolCap' : HAIR_STUFF[o.hair] ?? 'hair', tint: o.hairColor, tint2: hairTint }));
  if (beard && !o.mask) put(`beard_${fi}`, ['beard', fi], ti({ stuff: 'hair', tint: hat ? hairTint : o.hairColor }));
  if (o.faceTile === 'fig_face_glasses' && !o.mask) put('glasses', ['glasses'], ti({ stuff: 'metal', tint: [0x0c0c0e, 0x3a2416, 0x8a6a34, 0x22304a][Math.floor(roll() * 4)]! }));
  if (o.pack !== null) {
    const big = o.packTile === 'fig_bag';
    put(`pack_${big}`, ['pack', big], ti({ stuff: 'pack', tint: o.pack, tint2: big ? 0xffffff : 0x000000 }));
  }
  const glove = ti({ stuff: 'skin', tint: 0xffffff });
  for (const s of [-1, 1] as const) {
    put(`hand_${s}_0`, ['hand', s, 0.12], glove, 'open');
    put(`hand_${s}_1`, ['hand', s, 0.82], glove, 'closed');
  }
  plans.set(outfit, out);
  return out;
}

/** Every shape `plan` can ask for, by its key. */
function everyShape(): [string, P.Recipe][] {
  const out: [string, P.Recipe][] = [];
  const robes = [...new Set([...Object.values(TOPS).map((t) => t.shape), 'robe' as const])];
  for (const shape of ['m', 'f'] as const) {
    for (const robe of robes) for (const longArms of [false, true]) if (!longArms || robe === 'tee' || robe === 'dress' || robe === 'lycra') out.push([`top_${robe}_${shape}_${longArms}`, ['top', robe, shape, longArms]]);
    for (const bare of [false, true]) out.push([`skin_${shape}_${bare}`, ['skin', shape, bare]]);
    for (const l of [...new Set(Object.values(LEGS).map((q) => q.shape)), 'bare' as const]) out.push([`leg_${l}_${shape}`, ['leg', l, shape]]);
  }
  for (const shoe of ['trainer', 'leather', 'boot'] as const) out.push([`shoe_${shoe}`, ['shoe', shoe]]);
  P.FACES.forEach((_, fi) => {
    out.push([`head_${fi}`, ['head', fi]]);
    out.push([`beard_${fi}`, ['beard', fi]]);
  });
  out.push(['eyes', ['eyes']], ['glasses', ['glasses']], ['pack_true', ['pack', true]], ['pack_false', ['pack', false]]);
  for (const hair of ['short', 'crop', 'bob', 'long', 'bun', 'afro', 'beanie', 'cap', 'flatcap', 'sunhat', 'hijab', 'kufi', 'hardhat', 'cyclehelmet', 'helmet', 'hood'] as const) out.push([`hair_${hair}`, ['hair', hair]]);
  for (const s of [-1, 1] as const) out.push([`hand_${s}_0`, ['hand', s, 0.12]], [`hand_${s}_1`, ['hand', s, 0.82]]);
  return out;
}

/** Everything anybody in the crowd can be made of, at the distance most people are seen from. */
export const crowdShapes = (): ShapeWanted[] => everyShape().map(([key, recipe]) => [key, 2, recipe]);
/** What one outfit is made of, at each of these levels. */
export const outfitShapes = (o: Outfit, levels: readonly number[]): ShapeWanted[] => levels.flatMap((level) => plan(o).map((part): ShapeWanted => [part.key, level, part.recipe]));

/** Everybody who is in parts and finer than the plainest shape, for `coarseShadows`. */
const finer = new Set<Person>();
/**
 * GFX-MAP, step 117: shadows are drawn from the plainest shape there is of somebody (a pixel of the shadow map is 4 cm).
 * On just before the shadow map is drawn, off just after; the picture's own list of what to draw has been made by then.
 */
export function coarseShadows(on: boolean): void {
  for (const p of finer) p.plain(on);
}
/** Nothing of anybody is further from their hips than this (m), at their own height. */
const REACH = 1.5;

/** Somebody: a set of skinned parts on one skeleton. */
export class Person {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[];
  readonly skeleton: THREE.Skeleton;
  used = 0;
  private readonly parts: { mesh: THREE.SkinnedMesh; key: string; recipe: P.Recipe; own: THREE.BufferGeometry; low: THREE.BufferGeometry }[] = [];
  /** Where they are, for leaving them out of a picture they are not in (`pose` moves it). */
  private readonly reach = new THREE.Sphere(new THREE.Vector3(), REACH);
  private level = 2;
  get detailLevel(): number {
    return this.level;
  }
  private readonly open: THREE.SkinnedMesh[] = [];
  private readonly closed: THREE.SkinnedMesh[] = [];
  /**
   * GFX-MAP: the whole of them as one mesh, drawn instead of the parts from `GFX.people.wholeFrom` out (one draw a pass, not
   * ten). Its geometry is theirs alone, made again when the level changes; the parts' geometries are shared.
   */
  private readonly whole: THREE.SkinnedMesh;
  private readonly hide: number[];
  private readonly topSlot: number;
  private asWhole = false;
  private waiting = false;
  /** Of somebody who stands about: the whole of them at each level they have been, so that changing back makes nothing. */
  private readonly kept: (THREE.BufferGeometry | undefined)[] = [];
  /** Standing about and never posed again (step 51): joined from `wholeStill` out, as those made while loading are. */
  private still = false;
  /** People joined into one mesh this frame (`People.begin` clears it). */
  static spent = 0;
  private gripped: [boolean, boolean] = [false, false];
  /** How much of them is gone, the same for every material of theirs. */
  private readonly gone = { value: 0 };
  /** The phone in their hand, by night. */
  readonly held = heldLight();

  constructor(readonly outfit: Outfit, fill = 0) {
    this.bones = Array.from({ length: JOINTS }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
      return b;
    });
    this.skeleton = new THREE.Skeleton(this.bones, BIND_INVERSE.map((m) => m.clone()));
    for (const part of plan(outfit)) {
      const low = shapes.get(part.key, 2, part.recipe);
      const mesh = new THREE.SkinnedMesh(low, dyed({ ...part.dye, fill: fill || part.dye.fill }));
      this.parts.push({ mesh, key: part.key, recipe: part.recipe, own: low, low });
      mesh.bind(this.skeleton, new THREE.Matrix4());
      mesh.bindMode = THREE.DetachedBindMode;
      mesh.boundingSphere = this.reach;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      if (part.hand === 'open') this.open.push(mesh);
      if (part.hand === 'closed') this.closed.push(mesh);
    }
    const parts = plan(outfit);
    const material = dyedWhole(parts.map((part) => ({ ...part.dye, fill: fill || part.dye.fill })));
    this.hide = (material.userData.u as { uHide: { value: number[] } }).uHide.value;
    this.topSlot = parts.findIndex((part) => part.key.startsWith('top_'));
    this.whole = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material);
    this.whole.bind(this.skeleton, new THREE.Matrix4());
    this.whole.bindMode = THREE.DetachedBindMode;
    this.whole.boundingSphere = this.reach;
    this.whole.matrixAutoUpdate = false;
    this.whole.castShadow = true;
    this.whole.receiveShadow = true;
    this.whole.visible = false;
    this.root.add(this.whole);
    for (const m of this.root.children) Object.assign(((m as THREE.Mesh).material as THREE.Material).userData.u, { uGone: this.gone, ...this.held });
    this.form(true);
    this.grip(false, false);
  }

  /** How much of them is there, 0 to 1: the rest is left out a pixel at a time. */
  set there(k: number) {
    this.gone.value = 1 - k;
  }

  /**
   * Parts or the whole, for the level they are at now. Joining the parts makes a geometry (most of a megabyte far off), so
   * mid-ride it is done for `GFX.people.perFrame` people a frame and only from `wholeFrom` out; the rest stay parts, which
   * look the same, until their turn. `now`: while loading, whatever it takes, from `wholeStill` out.
   */
  private form(now: boolean): void {
    const old = this.whole.geometry;
    const wants = WHOLE && this.level >= (now || this.still ? GFX.people.wholeStill : GFX.people.wholeFrom);
    const had = wants && this.still ? this.kept[this.level] : undefined;
    this.waiting = wants && !now && !had && Person.spent >= GFX.people.perFrame;
    if (wants && !this.waiting && !now && !had) Person.spent++;
    const g = had ?? (wants && !this.waiting ? wholeOf(this.parts.map((p) => p.mesh.geometry)) : null);
    if (g && this.still) this.kept[this.level] = g;
    this.asWhole = g !== null;
    this.whole.geometry = g ?? new THREE.BufferGeometry();
    if (!this.kept.includes(old)) old.dispose();
    this.whole.visible = this.asWhole;
    if (this.asWhole || this.level === 2) finer.delete(this);
    else finer.add(this);
    this.grip(this.gripped[0], this.gripped[1]);
  }

  /** Their plainest shape, or their own back (`coarseShadows`). */
  plain(on: boolean): void {
    for (const p of this.parts) p.mesh.geometry = on ? p.low : p.own;
  }

  /** Colour the whole of them (paint). */
  setTint(color: number): void {
    for (const p of this.parts) (p.mesh.material as THREE.MeshStandardMaterial).color.set(color);
    (this.whole.material as THREE.MeshStandardMaterial).color.set(color);
  }

  /** Dye the garment on the body (hoodie, jacket) and nothing else; the mask, skin and trousers keep theirs. */
  setTop(color: number): void {
    for (const p of this.parts) if (p.key.startsWith('top_')) ((p.mesh.material as THREE.MeshStandardMaterial).userData.u as { uTint: { value: THREE.Color } }).uTint.value.set(color);
    if (this.topSlot >= 0) ((this.whole.material as THREE.MeshStandardMaterial).userData.u as { uTints: { value: THREE.Color[] } }).uTints.value[this.topSlot]!.set(color);
  }

  grip(left: boolean, right: boolean): void {
    this.gripped[0] = left;
    this.gripped[1] = right;
    const W = this.asWhole;
    for (const p of this.parts) p.mesh.visible = !W;
    if (W) {
      // Both hands of each side are in the whole: the one not in use is put away by the shader.
      this.parts.forEach((p, i) => {
        const o = this.open.indexOf(p.mesh);
        const c = this.closed.indexOf(p.mesh);
        this.hide[i] = (o >= 0 && (o === 0 ? left : right)) || (c >= 0 && !(c === 0 ? left : right)) ? 1 : 0;
      });
      return;
    }
    this.open[0]!.visible = !left;
    this.closed[0]!.visible = left;
    this.open[1]!.visible = !right;
    this.closed[1]!.visible = right;
  }

  /**
   * Finer or coarser, once every shape for that level has been made (they are asked for here). `still`: somebody who
   * stands where they are, to be joined into one mesh closer to than a walker is.
   */
  detail(level: number, still = false): void {
    this.still = still;
    if (level === this.level) {
      if (this.waiting) this.form(false);
      return;
    }
    let all = true;
    for (const p of this.parts)
      if (!shapes.has(p.key, level)) {
        shapes.want(p.key, level, p.recipe);
        all = false;
      }
    if (!all) return;
    for (const p of this.parts) p.mesh.geometry = p.own = shapes.get(p.key, level, p.recipe);
    this.level = level;
    this.form(false);
  }

  /** Ask for their shapes at `level`, for when they will be wanted. */
  ahead(level: number): void {
    for (const p of this.parts) if (!shapes.has(p.key, level)) shapes.want(p.key, level, p.recipe);
  }

  /** Finer or coarser now, making whatever it takes (while loading, not mid-ride). */
  detailNow(level: number): void {
    for (const p of this.parts) p.mesh.geometry = p.own = shapes.get(p.key, level, p.recipe);
    this.level = level;
    this.form(true);
  }

  pose(rig: Rig): void {
    for (let i = 0; i < JOINTS; i++) this.bones[i]!.matrixWorld.copy(rig.at[i]!);
    const hips = rig.at[JOINT.pelvis]!;
    this.reach.center.setFromMatrixPosition(hips);
    this.reach.radius = REACH * Math.max(1, hips.getMaxScaleOnAxis());
  }

  dispose(): void {
    finer.delete(this);
    this.skeleton.dispose();
    this.whole.geometry.dispose();
    for (const g of this.kept) g?.dispose();
    for (const m of this.root.children) ((m as THREE.Mesh).material as THREE.Material).dispose();
    this.root.removeFromParent();
  }
}

/** How somebody standing or sitting about holds themselves (rad); `turn` is the head's, `twist` the chest's. */
export interface Stance {
  armL: number;
  armR: number;
  /** The right one, and the left. */
  elbow: number;
  elbowL: number;
  lean: number;
  turn: number;
  twist: number;
  sit: boolean;
}

const STEP = new THREE.Matrix4();
/** `out` = `from`, moved on by (x, y, z). */
const moved = (out: THREE.Matrix4, from: THREE.Matrix4, x: number, y: number, z: number): THREE.Matrix4 => out.multiplyMatrices(from, STEP.makeTranslation(x, y, z));

/** Somebody standing about (shopkeepers, customers): joints straight into the rig. Makes nothing: it is called every frame. */
export function stand(rig: Rig, base: THREE.Matrix4, o: Outfit, pose: Stance): void {
  const pelvis = rig.at[JOINT.pelvis]!.multiplyMatrices(base, STEP.makeScale(o.height, o.height, o.height));
  moved(pelvis, pelvis, 0, pose.sit ? 0.56 : BODY.hip, 0);
  const chest = rig.at[JOINT.chest]!.multiplyMatrices(pelvis, STEP.makeRotationY(pose.twist)).multiply(STEP.makeRotationX(-pose.lean));
  moved(rig.at[JOINT.head]!, chest, 0, HEAD_UP, 0).multiply(STEP.makeRotationY(pose.turn)).multiply(STEP.makeRotationX(-pose.lean * 0.3)).multiply(STEP.makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE));
  for (let R = 0; R < 2; R++) {
    const s = R ? 1 : -1;
    const thigh = moved(rig.at[JOINT.thighL + R]!, pelvis, s * BODY.hipHalf, 0, 0).multiply(STEP.makeRotationX(pose.sit ? 1.5 : 0));
    moved(rig.at[JOINT.shinL + R]!, thigh, 0, -BODY.thigh, 0).multiply(STEP.makeRotationX(pose.sit ? -1.5 : -0.04));
    const up = moved(rig.at[JOINT.upperL + R]!, chest, s * SHOULDER[0], SHOULDER[1] - BODY.hip, SHOULDER[2]).multiply(STEP.makeRotationZ(s * 0.1)).multiply(STEP.makeRotationX(R ? pose.armR : pose.armL));
    moved(rig.at[JOINT.foreL + R]!, up, 0, -BODY.upperArm, 0).multiply(STEP.makeRotationX(R ? pose.elbow : pose.elbowL));
  }
  finish(rig, pose.sit ? -1.5 : -0.04, pose.sit ? -1.5 : -0.04, pose.sit ? 1.5 : 0, pose.sit ? 1.5 : 0, STEP);
}

/** Fill in feet and hands, which the old figures did not have, from the rest. */
export function finish(rig: Rig, kneeL: number, kneeR: number, thighL: number, thighR: number, tmp: THREE.Matrix4): void {
  for (const [R, knee, thigh] of [[0, kneeL, thighL], [1, kneeR, thighR]] as const) {
    // The foot stays near level, and peels off the toe behind.
    const tilt = -(thigh + knee) * (thigh + knee < 0 ? 0.55 : 0.85);
    rig.at[JOINT.footL + R]!.copy(rig.at[JOINT.shinL + R]!).multiply(tmp.makeTranslation(0, -BODY.shin + 0.085, 0)).multiply(tmp.makeRotationX(tilt));
    rig.at[JOINT.handL + R]!.copy(rig.at[JOINT.foreL + R]!).multiply(tmp.makeTranslation(0, -0.235, 0));
  }
}

/**
 * Everybody near the camera, finely. `Figures` offers each figure here first; whoever is taken is not drawn the old way.
 */
export class People {
  readonly root = new THREE.Group();
  readonly rig = new Rig();
  private readonly people = new Map<Outfit, Person>();
  private readonly eye = new THREE.Vector3();
  private frame = 0;
  private count = 0;
  private built = 0;
  on = true;

  constructor(
    private readonly camera: THREE.Camera,
    /** False: only for whoever the cast has no room for, so nothing is made ahead. */
    ahead = true,
    readonly range = 42,
    readonly most = 70,
  ) {
    this.root.name = 'people';
    this.root.matrixAutoUpdate = false;
    // Everything anybody can be made of, at the distance most people are seen from: made on the other thread while the
    // title is up, so the first crowd of the ride is already fine.
    if (ahead) for (const [key, recipe] of everyShape()) shapes.want(key, 2, recipe);
  }

  /** Shapes still being made. */
  get waiting(): number {
    return shapes.waiting;
  }
  /** Finish them all now (scene harness only). */
  settle(): void {
    shapes.settle();
  }

  begin(): void {
    // Shapes still to make: a little each frame.
    shapes.work(WORK_MS);
    this.frame++;
    Person.spent = 0;
    this.count = 0;
    this.built = 0;
    this.eye.setFromMatrixPosition(this.camera.matrixWorld);
  }

  /** Is somebody standing here drawn finely? Once they are, they stay so a little further out. */
  wants(o: Outfit, base: THREE.Matrix4): boolean {
    if (!this.on || this.count >= this.most) return false;
    const e = base.elements;
    const d = Math.hypot(e[12]! - this.eye.x, e[14]! - this.eye.z);
    const have = this.people.get(o);
    if (d > (have && have.used === this.frame - 1 ? this.range + 4 : this.range)) return false;
    if (have) return true;
    // Nobody new until their shapes are made; they are drawn the old way until then.
    let ready = true;
    for (const part of plan(o))
      if (!shapes.has(part.key, 2)) {
        shapes.want(part.key, 2, part.recipe);
        ready = false;
      }
    // A few new people a frame, unless they are right here.
    return ready && (this.built < 4 || d < 12);
  }

  draw(o: Outfit, gripLeft: boolean, gripRight: boolean): void {
    let p = this.people.get(o);
    if (!p) {
      p = new Person(o);
      this.built++;
      this.people.set(o, p);
      this.root.add(p.root);
    }
    p.used = this.frame;
    p.root.visible = true;
    const e = this.rig.at[JOINT.pelvis]!.elements;
    const d = Math.hypot(e[12]! - this.eye.x, e[14]! - this.eye.z);
    // The level they have is kept a little past the line, so that nobody standing on it is made over every frame.
    p.detail(levelFor(d, p.detailLevel, GFX.people));
    p.pose(this.rig);
    p.grip(gripLeft, gripRight);
    p.held.uScreen.value.w = 0;
    this.count++;
  }

  /** Step 189: somebody drawn this frame holds a phone, `at` (its screen to +z), as bright as `level`. */
  screen(o: Outfit, at: THREE.Matrix4, color: THREE.Color, level: number): void {
    const p = this.people.get(o);
    if (p?.used === this.frame) holdScreen(p.held, at, color, level);
  }

  end(): void {
    for (const [o, p] of this.people) {
      if (p.used === this.frame) continue;
      p.root.visible = false;
      if (this.frame - p.used > 900 && this.people.size > this.most) {
        p.dispose();
        this.people.delete(o);
      }
    }
  }

  get drawn(): number {
    return this.count;
  }
}

import * as THREE from 'three';
import { GFX } from '../config';
import { marketRect, PAV } from '../map/marketPlan';
import { STAGE } from '../map/stage';
import type { NavData } from '../map/types';
import { dissolveWhole, setDissolve } from '../render/dissolve';
import { lampLitAll } from '../render/lampMap';
import { once } from '../render/onePass';
import { type FrontDone, type FrontJob, buildFronts } from './frontJob';
import { HALL_BOARD, HALL_MATERIALS, HALL_PARTS, STALLS } from './hall';
import { Kit, type Standing } from './kit';
import { clockFace } from './landmarks';
import type { MergePlan } from './merge';
import { turner } from './pieceForms';
import { free, spend } from './slim';

/** Every pixel held back: it is given to the graphics card and not seen. */
const HELD = 1e9;
const { late: H } = GFX.market;

type Sign = (text: string, board: number, ink: number, serif: boolean) => string;
/** How a worker is asked; none where there are no workers. */
export type Ask = ((job: Omit<FrontJob, 'id'>, done: (d: FrontDone) => void) => void) | null;

const NOBODY: readonly Standing[] = [];
interface Part {
  state: 'none' | 'asked' | 'made';
  /** In full, and lighter. */
  forms: THREE.Group[];
  tick: ((at: THREE.Vector3) => void) | null;
  people: readonly Standing[];
}

/**
 * GFX-MAP, step 723: the market hall was built on the main thread while the game loaded: two thirds of a second and over 200 MB of
 * shapes, for a rider who starts 1.3 km from it as well. Now the workers that build street fronts are asked for its five parts when the
 * rider comes within `ask` m; the graphics card is given them so many points a frame, unseen; and then all of it comes in a pixel at
 * a time, long before it is in sight. Beyond `drop` m it is let go of. If a programme of this page starts by it, it is asked for at once
 * and kept.
 */
export class LateHall {
  readonly root = new THREE.Group();
  private readonly parts: Part[];
  /** What the graphics card has yet to be given, the lighter forms first. */
  private queue: THREE.Mesh[] = [];
  private giving: THREE.Mesh[] = [];
  /** Counts up whenever all is thrown away: an answer to an older question is no longer wanted. */
  private turn = 0;
  private near = false;
  private readonly kept: boolean;

  private constructor(
    private readonly rect: { c: readonly [number, number]; u: readonly [number, number]; L: number; W: number },
    private readonly frame: THREE.Matrix4,
    private readonly mats: ReadonlyMap<string, THREE.Material>,
    private readonly plan: MergePlan | undefined,
    starts: readonly { x: number; z: number }[],
  ) {
    this.root.name = 'lmk_market';
    this.parts = Array.from({ length: HALL_PARTS }, () => ({ state: 'none', forms: [], tick: null, people: [] }));
    this.kept = starts.some((s) => this.off(s.x, s.z) < H.ask);
  }

  static on(nav: NavData, mats: Map<string, THREE.Material>, plan: MergePlan | undefined, sign: Sign, starts: readonly string[] = STAGE.spawns): LateHall | null {
    const r = marketRect(nav);
    if (!r) return null;
    // Its boards and its clock are painted now, with every other sign, and its materials are as everybody else's are.
    for (const [name] of STALLS) sign(name, HALL_BOARD.fascia, HALL_BOARD.gilt, true);
    sign(HALL_BOARD.name, HALL_BOARD.fascia, HALL_BOARD.gilt, true);
    clockFace(mats);
    const all = new THREE.Group();
    for (const name of HALL_MATERIALS) {
      const m = mats.get(plan?.get(name)?.to ?? name);
      if (m) all.add(new THREE.Mesh(undefined, m));
      if (m) once(m);
    }
    lampLitAll(all, 'wall');
    // The east end (+x of its own) has the clock: so -x faces the church.
    const [x, z] = [-r.u[0], -r.u[1]];
    const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-z, 0, x)).setPosition(r.c[0], 0, r.c[1]);
    return new LateHall(r, frame, mats, plan, nav.spawns.filter((s) => starts.includes(s.name)));
  }

  private off(x: number, z: number): number {
    return Math.hypot(x - this.rect.c[0], z - this.rect.c[1]);
  }

  /** Step 729: who keeps its shops and barrows and who is buying, once it is there to stand in: another list whenever they are others. */
  people: readonly Standing[] = NOBODY;

  /** Near enough to be seen, and not there yet. */
  get waited(): boolean {
    return this.near && this.parts.some((p) => !p.tick);
  }

  /** Once a frame: where the camera is. */
  update(at: THREE.Vector3, ask: Ask): void {
    const d = this.off(at.x, at.z);
    this.near = d < H.see;
    if (d > H.drop && !this.kept) {
      if (this.parts.some((p) => p.state !== 'none')) this.again();
      return;
    }
    if (d < H.ask || this.kept) this.want(ask);
    this.root.visible = d < H.ask;
    if (!this.root.visible) return;
    this.give();
    if (this.queue.length || this.giving.length || this.parts.some((p) => p.state !== 'made')) return;
    this.root.visible = this.near;
    for (const [i, p] of this.parts.entries()) if (this.near) (p.tick ??= turner(p.forms, this.far(i), H.reach, true))(at);
    if (this.near && this.people === NOBODY) this.people = this.parts.flatMap((p) => p.people);
  }

  /** All of it away: the graphics card has lost it, the workers are gone, or the rider is. */
  again(): void {
    this.turn++;
    this.people = NOBODY;
    this.queue = [];
    this.giving = [];
    for (const p of this.parts) {
      for (const g of p.forms) {
        this.root.remove(g);
        for (const o of g.children) free((o as THREE.Mesh).geometry);
      }
      Object.assign(p, { state: 'none', forms: [], tick: null, people: [] });
    }
  }

  private want(ask: Ask): void {
    const { L, W } = this.rect;
    for (const [part, p] of this.parts.entries()) {
      if (p.state !== 'none') continue;
      const job = { lite: GFX.fronts, plan: this.plan ? [...this.plan] : [], fronts: [], hall: { frame: this.frame.toArray(), L, W, part } };
      p.state = 'asked';
      const { turn } = this;
      if (ask) ask(job, (d) => void (turn === this.turn && this.take(p, d)));
      else {
        // (No workers: here, a part a frame.)
        this.take(p, buildFronts({ ...job, id: 0 }));
        return;
      }
    }
  }

  private take(p: Part, d: FrontDone): void {
    p.state = 'made';
    p.people = d.people;
    p.forms = [d.full, d.lite].map((of) => Kit.meshes(of, this.mats, true));
    for (const [i, g] of p.forms.entries()) {
      for (const o of g.children as THREE.Mesh[]) {
        o.geometry = dissolveWhole(o.geometry);
        spend(o.geometry);
        setDissolve(o.geometry, HELD, 1);
        o.userData.casts = o.castShadow;
        o.castShadow = o.visible = false;
        if (i) this.queue.unshift(o);
        else this.queue.push(o);
      }
      this.root.add(g);
    }
  }

  /** The next of it to the graphics card: drawn once with every pixel held back. */
  private give(): void {
    for (const o of this.giving) {
      o.visible = false;
      o.frustumCulled = true;
      o.castShadow = o.userData.casts === true;
    }
    if (this.giving.length && !this.queue.length) for (const p of this.parts) for (const g of p.forms) {
      g.visible = false;
      for (const o of g.children) o.visible = true;
    }
    this.giving = [];
    for (let n = 0; this.queue.length && n < H.points; ) {
      const o = this.queue.shift()!;
      n += o.geometry.getAttribute('position').count;
      o.visible = true;
      o.frustumCulled = false;
      this.giving.push(o);
    }
  }

  /** How far the camera is from a part: from the strip a side stands on, or from the halls between. */
  private far(part: number): (at: THREE.Vector3) => number {
    const { L, W } = this.rect;
    const back = this.frame.clone().invert();
    const p = new THREE.Vector3();
    const [x, z] = [[L / 2 - PAV / 2, 0], [0, PAV / 2 - W / 2], [PAV / 2 - L / 2, 0], [0, W / 2 - PAV / 2], [0, 0]][part]! as [number, number];
    const [hx, hz] = part === 4 ? [L / 2 - PAV, W / 2 - PAV] : part % 2 ? [L / 2, PAV / 2] : [PAV / 2, W / 2];
    return (at) => {
      p.copy(at).applyMatrix4(back);
      return Math.hypot(Math.max(0, Math.abs(p.x - x) - hx), Math.max(0, Math.abs(p.z - z) - hz));
    };
  }
}

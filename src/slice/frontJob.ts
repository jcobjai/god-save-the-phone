import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { type Building, building } from './front';
import { Kit, type Packed, type Standing, type Vent } from './kit';
import type { MergeTo } from './merge';
import { joined, madeOver, slim } from './slim';
import type { Chain } from '../gfx/arc';
import { quadrant } from '../gfx/quadrants';
import { type HallPart, hallPart } from './hall';

/**
 * GFX-MAP: a block of street fronts built off the main thread. Building one front is 5 to 40 ms of sums, and on the main
 * thread that was 6 to 8 ms out of every frame while riding into streets not yet built, with a front now and then holding
 * a frame for 40. Everything here is plain data in and plain numbers out.
 */
export interface FrontJob {
  id: number;
  lite: Kit['lite'];
  /** MOBILE: the lite form only; the full one is never drawn there. */
  only?: boolean;
  /** The merge plan as it stands (`MergePlan`, as pairs). */
  plan: readonly (readonly [string, MergeTo])[];
  fronts: readonly { frame: readonly number[]; length: number; spec: Building; seed: number }[];
  /** Step 210: the curved corners of the circus. */
  curves?: readonly Curve[];
  /** Step 723: one part of the market hall. */
  hall?: HallPart;
}
/** A curved corner: which fronts it stands for, its foot (m) and its own stream. */
export interface Curve {
  chain: Chain;
  kerb: number;
  seed: number;
}
export interface FrontDone {
  id: number;
  full: Packed[];
  lite: Packed[];
  /** Who is in the shops (`keepers.ts`). */
  people: Standing[];
  /** Where its kitchens blow out. */
  vents: Vent[];
}

export function buildFronts(job: FrontJob): FrontDone {
  const kit = new Kit();
  kit.lean = true;
  kit.lite = job.lite;
  const m = new THREE.Matrix4();
  for (const f of job.fronts) kit.at(m.clone().fromArray(f.frame), () => building(kit, f.length, f.spec, new Rng(f.seed)));
  for (const c of job.curves ?? []) quadrant(kit, c.chain, c.kerb, new Rng(c.seed));
  if (job.hall) hallPart(kit, job.hall);
  const plan = new Map(job.plan);
  const lite = kit.pack(true, plan).map((p) => madeOver(p, slim));
  return { id: job.id, full: job.only ? [] : kit.pack(false, plan).map((p) => madeOver(p, slim)), lite: job.only ? lite.map((p) => madeOver(p, joined)) : lite, people: kit.standing(), vents: kit.vents };
}

/** Every buffer in a finished job, to hand over rather than copy. */
export function buffersOf(done: { full: readonly Packed[]; lite: readonly Packed[] }): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  for (const p of [...done.full, ...done.lite]) for (const a of [p.position, p.normal, p.uv, p.color, p.surf, p.index]) if (a) out.push(a.buffer as ArrayBuffer);
  return out;
}

/** Has a worker gone quiet? `sent`: when (s) each busy worker last answered or was first given work; one longer ago than `limit` s says so. */
export function late(sent: readonly number[], now: number, limit: number): boolean {
  for (const t of sent) if (now - t > limit) return true;
  return false;
}

/** Step 312: seconds of the game running, a long gap between two frames (the page hidden, the machine asleep) counting as one slow frame. */
export class Awake {
  at = 0;
  private last: number | null = null;
  /** Once a frame, `now` in seconds of any clock. */
  tick(now: number): void {
    if (this.last !== null) this.at += Math.min(0.25, Math.max(0, now - this.last));
    this.last = now;
  }
}

/** Step 397: how many threads build fronts on a machine with so many cores: half of them less one, within `GFX.fronts.workers`. */
export function hands(cores: number | undefined): number {
  const [least, most] = GFX.fronts.workers;
  return Math.min(most, Math.max(least, Math.floor((cores ?? 0) / 2) - 1));
}

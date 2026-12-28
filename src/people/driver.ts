import * as THREE from 'three';
import { GFX } from '../config';
import type { Figures, Outfit, Pose } from '../render/Figures';
import type { Build } from '../render/vehicles';
import { patrolOutfit, pedOutfit } from '../render/wardrobe';
import { blankAct, seated } from './cast';

/** How somebody sits at the wheel under this roof (FB-1225-2: heads came out of them): hips, the lean of the back, and the room from there to the roof (0: more than anybody needs). */
export function atWheel(build: Build, hip: number): { hip: number; lean: number; room: number } {
  const S = GFX.cast.seat;
  const roof = S.roofs[build];
  if (roof === undefined) return { hip, lean: S.back, room: 0 };
  const low = Math.max(S.lowest, hip - S.sink);
  return { hip: low, lean: S.recline, room: roof - S.spare - low };
}

/** Somebody at every wheel: Patrol officers in the Patrol cars, anybody in the rest. */
export class Drivers {
  readonly pose: Pose;
  private readonly act = blankAct();
  private readonly who = new Map<string, Outfit>();
  private readonly forward = new THREE.Matrix4().makeTranslation(0, 0, -GFX.cast.seat.drive);
  private readonly smaller = new THREE.Matrix4();

  constructor(private readonly figures: Figures) {
    const cast = figures.cast !== null;
    this.pose = { hip: 0, lean: cast ? GFX.cast.seat.back : -0.24, twist: 0, nod: cast ? 0 : 0.05, thighL: 1.45, thighR: 1.45, kneeL: -1.4, kneeR: -1.4, armL: 0.95, armR: 0.95, elbowL: 0.6, elbowR: 0.6, spread: 0.08, straddle: 0.05, plant: 0, plantOut: 0, hold: null };
  }

  /** `base`: the floor under the seat (changed here); `seatHip`: how high the seat has their hips. */
  seat(id: string, build: Build, base: THREE.Matrix4, seatHip: number): void {
    const { figures, pose, act } = this;
    const S = GFX.cast.seat;
    const { hip, lean, room } = atWheel(build, seatHip);
    if (figures.cast) pose.lean = lean;
    const o = this.dressed(id);
    pose.hip = hip / o.height;
    // The lower the seat, the further forward the feet: they stay on the floor.
    pose.kneeL = pose.kneeR = Math.acos(Math.min(1, Math.max(0.1, (hip - S.floor) / S.shin))) - pose.thighL;
    if (figures.cast?.wants(o, base)) base.multiply(this.forward);
    else if (room > 0) {
      // A stand-in for the Cast fits under the same roof.
      const k = Math.min(1, room / (S.standIn * o.height));
      base.multiply(this.smaller.makeScale(k, k, k));
      pose.hip /= k;
    }
    seated(act, pose, 0);
    act.room = room;
    figures.add(base, o, pose, act);
  }

  private dressed(id: string): Outfit {
    let o = this.who.get(id);
    if (o) return o;
    const n = Number(id.slice(1)) || 0;
    let look = n * 7919 + 13;
    // Nobody drives in a hard hat or a helmet, and there is no room for one.
    const wears = (q: Outfit): boolean => q.recipe === 'builder' || GFX.cast.seat.unhatted.includes(q.hair);
    while (wears(pedOutfit(look))) look += 101;
    o = id.startsWith('p') ? patrolOutfit(n, false) : { ...pedOutfit(look), pack: null, extra: undefined };
    this.who.set(id, o);
    return o;
  }
}

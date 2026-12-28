import * as THREE from 'three';
import { GFX } from '../config';
import type { BikeView } from '../render/BikeView';
import { BODY } from '../render/bodyKit';
import { type Outfit, blankPose } from '../render/Figures';
import { type Cast, blankAct, seated } from './cast';
import { dissolveTime } from '../render/dissolve';
import { idle } from '../slice/keepers';
import { Rig } from './People';
import { Stood } from './stood';
import { RIDER_OUTFIT } from './rider';
import { JOINT } from './skeleton';

/** PEOPLE-REAL: the player, as one of the cast. `draw` goes between `figures.begin` and `figures.end`, after the bike has been placed. */
export function castRider(view: BikeView, cast: Cast, outfit: Outfit = RIDER_OUTFIT, near: () => boolean = () => true): { draw: (dt: number) => void } {
  const rig = new Rig();
  const base = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const turn = new THREE.Euler();
  const pose = blankPose();
  const act = blankAct();
  act.near = true;
  let grab = 0;
  let placed = false;
  // Kept here: off screen for a while, the cast forgets who wore what.
  let top: number | null = null;
  let paint = 0xffffff;
  view.fine = {
    tint: (c) => void (paint = c),
    outfit: (c) => void (top = c),
    pose: (j) => {
      placed = true;
      grab = j.grab;
      rig.at[JOINT.pelvis]!.copy(j.hips);
      for (const R of [0, 1]) {
        rig.at[JOINT.thighL + R]!.copy(j.thighs[R]!);
        rig.at[JOINT.shinL + R]!.copy(j.shins[R]!);
        rig.at[JOINT.upperL + R]!.copy(j.uppers[R]!);
        rig.at[JOINT.foreL + R]!.copy(j.fores[R]!);
      }
      base.copy(j.hips).multiply(tmp.makeTranslation(0, -BODY.hip, 0));
      const back = tmp.copy(base).invert();
      const chest = turn.setFromRotationMatrix(rig.at[JOINT.chest]!.multiplyMatrices(back, j.chest), 'YXZ');
      pose.lean = -chest.x;
      pose.twist = chest.y;
      act.roll = chest.z;
      const head = turn.setFromRotationMatrix(rig.at[JOINT.head]!.multiplyMatrices(back, j.head), 'YXZ');
      pose.nod = -head.x;
      act.look = head.y - pose.twist;
    },
  };
  return {
    draw: (dt) => {
      if (!placed || !view.root.visible || !cast.on) return;
      act.near = near();
      cast.paint(outfit, paint);
      cast.retop(outfit, top);
      seated(act, pose, dt);
      act.gripL = grab >= 0;
      act.gripR = grab <= 0;
      cast.add(base, outfit, act, pose, rig.at);
    },
  };
}

/** Somebody in a shop on the hand-built street: the `i`-th, where, and what they are there for. */
export interface Stander {
  outfit: Outfit;
  at: THREE.Matrix4;
  i: number;
  staff: boolean;
  sit: boolean;
}

/** PEOPLE-REAL: the people of the hand-built street's shops, as the cast: where they stand never changes. */
export function castStanders(list: readonly Stander[], cast: Cast, camera: THREE.Camera): { draw: (dt: number) => void } {
  const eye = new THREE.Vector3();
  const way = new THREE.Vector3();
  const behind = GFX.cast.shop.behind;
  const all = list.map((q) => ({ ...q, who: new Stood(q.outfit), place: new THREE.Vector3().setFromMatrixPosition(q.at) }));
  return {
    draw: (dt) => {
      if (!cast.on) return;
      eye.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(way);
      for (const q of all) {
        const d = q.place.distanceTo(eye);
        if (d > GFX.slicePeople || (d > behind && (q.place.x - eye.x) * way.x + (q.place.z - eye.z) * way.z < 0)) continue;
        q.who.draw(cast, q.at, idle(q.i, q.staff, q.sit, dissolveTime.value), dt, GFX.cast.indoors);
      }
    },
  };
}

import * as THREE from 'three';
import { GFX } from '../config';
import { BODY } from '../render/bodyKit';
import { type Outfit, blankPose } from '../render/Figures';
import { type Cast, blankAct, seated } from './cast';
import { Rig, type Stance, stand } from './People';

const SHOP = GFX.cast.shop;

/** PEOPLE-REAL: somebody who stands or sits about (`idle` in keepers.ts says how), drawn by the cast. */
export class Stood {
  private readonly rig = new Rig();
  private readonly pose = blankPose();
  private readonly act = blankAct();

  constructor(readonly outfit: Outfit) {}

  /** `fill`: the shop's own light on them (0 outside). `holds`: something is in their right hand, `tip`ped (rad) to the mouth. `how` is theirs for the frame. */
  draw(cast: Cast, at: THREE.Matrix4, how: Stance, dt: number, fill: number, holds = false, tip = 0): void {
    const { act, pose } = this;
    // (Theirs are not the arms it was drawn up for.)
    how.armR -= GFX.cast.sip * tip;
    stand(this.rig, at, this.outfit, how);
    pose.hip = how.sit ? SHOP.sitHip : BODY.hip;
    pose.lean = how.lean;
    pose.twist = how.twist + how.turn * SHOP.twist;
    // Hands on whatever they have hold of; arms that only hang are left to the recording.
    const busy = (arm: number, elbow: number): number => (elbow > SHOP.elbow && arm > SHOP.arm ? 1 : 0);
    if (how.sit) Object.assign(seated(act, pose, dt), { gripL: false, gripR: false, restL: 'lap', restR: holds ? 'free' : 'lap' });
    else Object.assign(act, { armL: busy(how.armL, how.elbowL), armR: holds ? 1 : busy(how.armR, how.elbow), twist: pose.twist, lean: pose.lean, legs: 0, nod: 0, seat: false, dt });
    act.fill = fill;
    act.look = how.turn * SHOP.look;
    cast.add(at, this.outfit, act, pose, this.rig.at);
  }
}

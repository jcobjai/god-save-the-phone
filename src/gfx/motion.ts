import * as THREE from 'three';
import { MOTION_BLUR } from '../config';

const P = MOTION_BLUR.passing;

/** GFX-MAP, step 191: where the eye was a frame ago, for the last pass to draw out what went by meanwhile. */
export class Motion {
  /** The player's own setting. */
  on = true;
  /** World to screen, a frame ago. */
  readonly before = { value: new THREE.Matrix4() };
  /** How much of the way since then: the shutter's share of a frame; 0: none. */
  readonly blur = { value: 0 };
  /** The rider, who goes along with the eye. */
  readonly rider = { value: new THREE.Vector3() };
  /**
   * Step 211: what goes by of itself, the nearest few: where it is and which way it heads (x, z, sin, cos), how far it has come
   * since the frame before and half its size (x, z, along, across). `is`: how many so far for the frame to come.
   */
  readonly going = {
    is: 0,
    count: { value: 0 },
    at: { value: Array.from({ length: P.most }, () => new THREE.Vector4()) },
    by: { value: Array.from({ length: P.most }, () => new THREE.Vector4()) },
  };
  private readonly now = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();
  private readonly was = new THREE.Vector3();
  private dt = 0;

  /** A frame of `dt` s has gone by, the rider at (x, y, z). */
  tell(dt: number, x: number, y: number, z: number): void {
    this.dt += dt;
    this.rider.value.set(x, y, z);
  }

  /** Something `long` by `wide` m in the middle of the frame at (x, z), heading there at `speed` m/s. After `tell`. */
  passes(x: number, z: number, heading: number, speed: number, long: number, wide: number): void {
    const { going, rider } = this;
    const far = (v: { x: number; y: number }): number => Math.hypot(v.x - rider.value.x, v.y - rider.value.z);
    const d = Math.hypot(x - rider.value.x, z - rider.value.z);
    if (Math.abs(speed) < P.from || d > P.reach) return;
    let i = going.is;
    if (i === P.most) {
      // In place of the furthest, if it is nearer.
      i = 0;
      for (let k = 1; k < P.most; k++) if (far(going.at.value[k]!) > far(going.at.value[i]!)) i = k;
      if (far(going.at.value[i]!) <= d) return;
    } else going.is++;
    const [s, c] = [Math.sin(heading), Math.cos(heading)];
    going.at.value[i]!.set(x, z, s, c);
    going.by.value[i]!.set(s * speed * this.dt, -c * speed * this.dt, long / 2 + P.pad, wide / 2 + P.pad);
  }

  /** The frame is being drawn from here. */
  take(camera: THREE.PerspectiveCamera): void {
    this.before.value.copy(this.now);
    this.was.copy(this.eye);
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    const { dt } = this;
    this.dt = 0;
    this.going.count.value = this.going.is;
    this.going.is = 0;
    const jumped = this.eye.distanceTo(this.was) > MOTION_BLUR.jump * dt;
    this.blur.value = !this.on || dt <= 0 || jumped ? 0 : MOTION_BLUR.shutter / dt;
  }
}

export const motion = new Motion();

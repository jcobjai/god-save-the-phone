import { CHASE_CAM } from '../config';

const J = CHASE_CAM.jolt;
const S = CHASE_CAM.shock;

/** GFX-MAP, step 192: what a blow does to the camera: a nod, a tilt to one side or the other, and quiet again. */
export class Jolt {
  pitch = 0;
  roll = 0;
  /** m down. */
  drop = 0;
  yaw = 0;
  /** D-058: what is left of a blow from another rider, 0 to 1: what is felt of it is its square, so it is sharp and soon over. */
  private trauma = 0;
  private size = 0;
  private t = 0;
  private side = 1;

  /** `much`: 0 to 1. */
  hit(much: number): void {
    // What is left of the last one counts, but it never comes to more than one.
    this.size = Math.min(1, Math.max(much, this.size * Math.exp(-J.calm * this.t) + much * 0.5));
    this.t = 0;
    this.side = -this.side;
  }

  /** Another rider: shaken every way at once. `much`: 0 to 1. */
  shock(much: number): void {
    this.trauma = Math.min(1, this.trauma + much);
  }

  update(dt: number): void {
    this.nod(dt);
    this.yaw = 0;
    if (this.trauma === 0) return;
    this.clock += dt;
    this.trauma = Math.max(0, this.trauma - dt / S.lasts);
    const k = S.most * this.trauma ** 2;
    const w = this.clock * S.rate;
    // (No two of them in step: it never looks like a swing.)
    this.pitch += k * (0.7 * Math.sin(w * 1.13) + 0.3 * Math.sin(w * 2.7 + 1));
    this.yaw = k * (0.7 * Math.sin(w * 0.93 + 2) + 0.3 * Math.sin(w * 2.3 + 4));
    this.roll += k * 0.8 * Math.sin(w * 1.31 + 3);
  }
  private clock = 0;

  private nod(dt: number): void {
    if (this.size === 0) {
      this.pitch = this.roll = 0;
      return;
    }
    this.t += dt;
    const left = this.size * Math.exp(-J.calm * this.t);
    if (left < 0.01) {
      this.size = this.pitch = this.roll = this.drop = 0;
      return;
    }
    this.pitch = -J.most * left * Math.sin(this.t * J.rate);
    this.roll = J.most * 0.6 * this.side * left * Math.sin(this.t * J.rate * 0.7);
    this.drop = J.drop * left * Math.sin(this.t * J.rate);
  }
}

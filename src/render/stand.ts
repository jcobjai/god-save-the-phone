import { RIDER_STOP as K } from '../config';
import { BODY } from './bodyKit';
import type { Pose } from './Figures';

/** GFX-MAP, step 215: whether somebody on two wheels has stopped and put a foot down: 0 riding to 1 standing astride. View only. */
export class Stand {
  down = 0;
  private stopped = false;

  /** `speed` m/s over the ground. */
  step(dt: number, speed: number): number {
    this.stopped = Math.abs(speed) < (this.stopped ? K.to : K.from);
    const by = K.rate * dt;
    this.down += Math.max(-by, Math.min(by, (this.stopped ? 1 : 0) - this.down));
    return this.down;
  }
}

/** The same for a sculpted or simple figure: sets its left leg and hip, and gives how far forward it has slid (m). */
export function plantPose(pose: Pose, down: number): number {
  const seat = plantLeg(pose.hip, down);
  pose.hip = seat.hip;
  pose.plant = down;
  pose.plantOut = Math.acos(Math.min(1, K.hip / LEG));
  pose.lean *= 1 - (1 - K.sit) * down;
  return seat.forward;
}

/** Both arms, by `share`, from where they are to bars at `grip` (m up; m along, forward negative), the hip `z` along. */
export function armsTo(pose: Pose, z: number, share: number, grip: { y: number; z: number }): void {
  const [a, b] = [BODY.upperArm, BODY.foreArm];
  const ahead = z - BODY.shoulder * Math.sin(pose.lean) - grip.z;
  const below = pose.hip + BODY.shoulder * Math.cos(pose.lean) - grip.y;
  const d = Math.min(Math.hypot(ahead, below), a + b - 0.002);
  const elbow = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
  const arm = Math.atan2(ahead, below) + pose.lean - Math.asin((b * Math.sin(elbow)) / d);
  pose.armL += (arm - pose.armL) * share;
  pose.armR += (arm - pose.armR) * share;
  pose.elbowL += (elbow - pose.elbowL) * share;
  pose.elbowR += (elbow - pose.elbowR) * share;
}

const LEG = BODY.thigh + BODY.shin;

/** Off a seat at `hip` m by `down`: how high the hip is then, how much further forward, and how far out (rad) the straight left leg goes to stand. */
export function plantLeg(hip: number, down: number): { hip: number; forward: number; out: number } {
  const drop = Math.max(0, hip - K.hip) * down;
  // A high saddle is slid off forwards.
  return { hip: hip - drop, forward: Math.min(1, drop / 0.2) * K.forward, out: Math.acos(Math.min(1, K.hip / LEG)) * down };
}

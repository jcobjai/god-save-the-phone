import { TRAFFIC_MODEL } from '../config';

const S = TRAFFIC_MODEL.sway;
/** Longest piece of time taken at once (s): the springs are stiff. */
const PIECE = 1 / 60;

/** GFX-MAP, step 213: a vehicle's body on its springs (view only). `pitch`: nose up; `roll`: leaning left (rad). */
export class Sway {
  pitch = 0;
  roll = 0;
  private dp = 0;
  private dr = 0;
  /** Its speed as it was a moment ago: the difference is how hard it brakes, without the jitter of frames. */
  private was = -1;

  /** `speed` m/s forward, `turn` rad/s to the right. */
  step(dt: number, speed: number, turn: number): void {
    if (this.was < 0) this.was = speed;
    for (let left = Math.min(dt, 0.25); left > 1e-6; left -= PIECE) {
      const h = Math.min(left, PIECE);
      const push = (speed - this.was) * S.quick;
      this.was += push * h;
      this.dp += ((push * S.pitch - this.pitch) * S.stiff - this.dp * S.damp) * h;
      this.dr += ((speed * turn * S.roll - this.roll) * S.stiff - this.dr * S.damp) * h;
      this.pitch = Math.max(-S.most, Math.min(S.most, this.pitch + this.dp * h));
      this.roll = Math.max(-S.most, Math.min(S.most, this.roll + this.dr * h));
    }
  }
}

const B = TRAFFIC_MODEL.bank;

/** GFX-MAP, step 214: how far somebody on two wheels leans into a corner (rad, right is positive), from where they are drawn. View only. */
export class Bank {
  lean = 0;
  /** m/s over the ground. */
  speed = 0;
  private x = NaN;
  private z = 0;
  private heading = 0;

  step(dt: number, x: number, z: number, heading: number): number {
    const moved = Math.hypot(x - this.x, z - this.z);
    if (dt > 0) this.speed = moved < 4 ? moved / dt : 9;
    if (!(moved < 4)) this.lean = 0;
    else if (dt > 0) {
      const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading)) / dt;
      const want = Math.max(-B.most, Math.min(B.most, Math.atan(((moved / dt) * turn) / 9.81)));
      this.lean += (want - this.lean) * (1 - Math.exp(-B.rate * dt));
    }
    this.x = x;
    this.z = z;
    this.heading = heading;
    return this.lean;
  }
}

import { PHONE_PICTURE } from '../config';

/**
 * MOBILE: which of `PHONE_PICTURE.ratios` a phone draws at. Too slow for a while: a step fewer pixels. Quick again for longer: a step
 * back, as what slowed it (heat, another app, the first seconds in a street) may have passed. If that was too much after all it goes
 * down again and waits twice as long before the next try, so it does not go to and fro.
 */
export class Sharpness {
  private slowFor: number = -PHONE_PICTURE.settle;
  private quickFor = 0;
  private wait: number = PHONE_PICTURE.again / 2;
  private pace = 1 / 60;

  /** `best`: the sharpest it may be. */
  constructor(private readonly best = 0, public step = best) {}

  /** A frame that took `dt` s. True if the step has changed. */
  frame(dt: number): boolean {
    const P = PHONE_PICTURE;
    this.pace += (dt - this.pace) * 0.05;
    if (this.slowFor < 0) {
      this.slowFor = Math.min(0, this.slowFor + dt);
      return false;
    }
    this.slowFor = this.pace > 1 / P.slow ? this.slowFor + dt : 0;
    this.quickFor = this.pace < 1 / P.quick ? this.quickFor + dt : 0;
    if (this.slowFor >= P.after && this.step < P.ratios.length - 1) {
      this.step++;
      this.wait *= 2;
    } else if (this.quickFor >= this.wait && this.step > this.best) this.step--;
    else return false;
    this.slowFor = -P.settle;
    this.quickFor = 0;
    return true;
  }
}

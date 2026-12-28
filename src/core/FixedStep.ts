/**
 * Fixed-timestep accumulator. Pure (no DOM, no clock) so it can be unit-tested.
 * Feed it frame deltas; it tells you how many sim steps to run and the
 * interpolation alpha for rendering between the last two sim states.
 */
export class FixedStep {
  readonly stepDt: number;
  private accumulator = 0;

  constructor(
    hz: number,
    private readonly maxFrameDt: number,
    private readonly maxSteps: number,
  ) {
    this.stepDt = 1 / hz;
  }

  /** Returns the number of fixed steps to simulate for this frame. */
  advance(frameDt: number): number {
    const dt = Math.min(Math.max(frameDt, 0), this.maxFrameDt);
    this.accumulator += dt;
    let steps = 0;
    // Small epsilon so float error does not drop a step at exactly N * stepDt.
    while (this.accumulator >= this.stepDt - 1e-9 && steps < this.maxSteps) {
      this.accumulator -= this.stepDt;
      steps++;
    }
    if (steps === this.maxSteps && this.accumulator > this.stepDt) {
      // Spiral-of-death guard: drop the backlog rather than chase it forever.
      this.accumulator = 0;
    }
    if (this.accumulator < 0) this.accumulator = 0;
    return steps;
  }

  /** 0..1 fraction of the way from the previous sim state to the current one. */
  get alpha(): number {
    return Math.min(this.accumulator / this.stepDt, 1);
  }

  reset(): void {
    this.accumulator = 0;
  }
}

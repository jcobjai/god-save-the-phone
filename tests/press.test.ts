import { describe, expect, it } from 'vitest';
import { SIM } from '../src/config';
import { FixedStep } from '../src/core/FixedStep';
import { PressLatch } from '../src/core/PressLatch';

describe('button presses', () => {
  it('each reach the sim exactly once at any screen refresh rate', () => {
    for (const hz of [30, 60, 75, 120, 144, 240]) {
      const steps = new FixedStep(SIM.hz, SIM.maxFrameDt, SIM.maxStepsPerFrame);
      const latch = new PressLatch();
      let pressed = 0;
      let got = 0;
      for (let frame = 0; frame < 4000; frame++) {
        const now = frame % 37 === 0 && frame < 3900;
        if (now) pressed++;
        latch.read(now, true);
        for (let n = steps.advance(1 / hz); n > 0; n--) if (latch.take()) got++;
      }
      expect(got, `${hz} Hz`).toBe(pressed);
    }
  });
  it('forgets a press made as the menu opens', () => {
    const latch = new PressLatch();
    latch.read(true, true);
    latch.read(false, false);
    expect(latch.take()).toBe(false);
  });
});

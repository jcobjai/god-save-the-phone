import { describe, expect, it } from 'vitest';
import { PEDS } from '../src/config';
import { brushLevel, closestPass, stepToward } from '../src/sim/brush';
import { DT, makeGame } from './harness';

describe('how near the bike will pass', () => {
  it('sees a pass coming before it arrives', () => {
    // The walker is 10 m up the road and 1 m to the side of the bike's line; the bike does 10 m/s.
    const c = closestPass(1, -10, 0, -10, 2);
    expect(c.miss).toBeCloseTo(1, 5);
    expect(c.t).toBeCloseTo(1, 5);
  });
  it('does not look into the past, or further ahead than asked', () => {
    expect(closestPass(1, 10, 0, -10, 2).t).toBe(0);
    expect(closestPass(1, 10, 0, -10, 2).miss).toBeCloseTo(Math.hypot(1, 10), 5);
    expect(closestPass(0, -100, 0, -10, 2).t).toBe(2);
  });
});

describe('what a pass does to someone', () => {
  const B = PEDS.brush;
  it('is nothing when the bike is slow or far off', () => {
    expect(brushLevel(1, 0, 0, -1, false)).toBe(0);
    expect(brushLevel(B.notice.miss + 2, 0, 0, -12, false)).toBe(0);
  });
  it('grows with closeness and speed: a look, a step aside, a jump clear', () => {
    expect(brushLevel(B.notice.miss - 0.5, -3, 0, -(B.notice.speed + 1), false)).toBe(1);
    expect(brushLevel(B.give.miss - 0.3, -3, 0, -(B.give.speed + 1), false)).toBe(2);
    expect(brushLevel(PEDS.dodgeRadius - 0.4, 0, 0, -(PEDS.dodgeSpeed + 2), false)).toBe(3);
  });
  it('never reaches someone lost in a phone: they stay put to be robbed, however fast the pass', () => {
    expect(brushLevel(B.notice.miss - 0.5, -3, 0, -(B.notice.speed + 1), true)).toBe(0);
    expect(brushLevel(B.give.miss - 0.3, -3, 0, -(B.give.speed + 1), true)).toBe(0);
    expect(brushLevel(PEDS.dodgeRadius - 0.4, 0, 0, -(PEDS.dodgeSpeed + 2), true)).toBe(0);
  });
});

describe('stepping aside', () => {
  it('starts gently, never goes faster than it may, and stops on the spot it was going to', () => {
    let off = 0;
    let speed = 0;
    const speeds: number[] = [];
    for (let i = 0; i < 240 && (i === 0 || off < 1 - 1e-4); i++) {
      const s = stepToward(off, 1, speed, 2.5, 12, DT);
      speeds.push(Math.abs(s.off - off) / DT);
      off = s.off;
      speed = s.speed;
    }
    expect(off).toBeCloseTo(1, 3);
    expect(speeds[0]!).toBeLessThan(0.5);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(2.5 + 1e-6);
    expect(speeds[speeds.length - 1]!).toBeLessThan(0.8);
    // No overshoot.
    expect(Math.max(off, 1)).toBeCloseTo(1, 3);
  });
});

describe('a close pass on the street', () => {
  const settle = () => {
    const { g } = makeGame(() => false, -440, -135);
    for (let i = 0; i < 60; i++) g.step(DT, false);
    // The rider, stopped where the game began: nothing to react to.
    const far = { x: -440, z: -135, vx: 0, vz: 0 };
    return { g, far };
  };
  const walker = (g: ReturnType<typeof makeGame>['g']) => {
    const p = g.peds.peds.find((q) => q.active && q.state === 'walk' && q.speed > 0.5)!;
    return p;
  };

  it('a jump is stepped, not slid: the legs go round as far as the ground covered asks', () => {
    const { g, far } = settle();
    const p = walker(g);
    p.nerve = 0;
    g.peds.step(DT, { x: p.x + 1.4, z: p.z, vx: 0, vz: -(PEDS.dodgeSpeed + 3) });
    expect(p.state).toBe('alarmed');
    expect(p.flinch).toBe(4);
    let moved = 0;
    let turned = 0;
    let peak = 0;
    let first = -1;
    for (let k = 0; k < 90; k++) {
      const ox = p.offX;
      const oz = p.offZ;
      const ph = p.phase;
      g.peds.step(DT, far);
      const d = Math.hypot(p.offX - ox, p.offZ - oz);
      if (first < 0 && d > 0) first = d / DT;
      moved += d;
      peak = Math.max(peak, d / DT);
      turned += p.phase - ph;
    }
    expect(moved).toBeGreaterThan(PEDS.brush.jump.step * 0.8);
    expect(turned).toBeGreaterThanOrEqual(moved * PEDS.strideRate * 0.95);
    // Eased: it does not start at full tilt.
    expect(first).toBeLessThan(peak * 0.5);
    expect(peak).toBeLessThanOrEqual(PEDS.brush.jump.speed + 1e-6);
  });

  it('they step away from the bike, not into it, and come back to their lane afterwards', () => {
    const { g, far } = settle();
    const p = walker(g);
    p.nerve = 0;
    const bx = p.x + 1.4;
    g.peds.step(DT, { x: bx, z: p.z, vx: 0, vz: -(PEDS.dodgeSpeed + 3) });
    for (let k = 0; k < 40; k++) g.peds.step(DT, far);
    expect(p.offX).toBeLessThan(-0.3);
    for (let k = 0; k < 600; k++) g.peds.step(DT, far);
    expect(Math.hypot(p.offX, p.offZ)).toBeLessThan(0.02);
    expect(p.brush).toBe(0);
  });

  it('a look or a step aside leaves them walking: no fright, nothing for the Patrol', () => {
    const { g } = settle();
    const p = walker(g);
    p.nerve = 0;
    const B = PEDS.brush;
    for (let k = 0; k < 30; k++) g.peds.step(DT, { x: p.x + B.give.miss - 0.4, z: p.z + 2, vx: 0, vz: -(B.give.speed + 0.5) });
    expect(p.state).toBe('walk');
    expect(p.brush).toBe(2);
    expect(Math.hypot(p.offX, p.offZ)).toBeGreaterThan(0.1);
  });

  it('a crowd does not move as one', () => {
    const { g } = settle();
    const near = g.peds.peds.filter((q) => q.active && (q.state === 'walk' || q.state === 'idle'));
    expect(near.length).toBeGreaterThan(8);
    const lags = new Set(near.map((p) => Math.round(p.nerve * 100)));
    expect(lags.size).toBeGreaterThan(4);
  });
});

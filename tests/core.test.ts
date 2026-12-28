import { describe, expect, it } from 'vitest';
import { MAP, SIM } from '../src/config';
import { FixedStep } from '../src/core/FixedStep';
import { applyDeadzone, combineAxes } from '../src/core/Input';
import { Rng } from '../src/core/rng';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';

describe('config', () => {
  it('keeps the projection origin the maps have always had, inside the bbox', () => {
    const { bbox, origin } = MAP;
    expect(origin).toEqual({ lat: 51.514, lon: -0.13525 });
    expect(origin.lat > bbox.south && origin.lat < bbox.north && origin.lon > bbox.west && origin.lon < bbox.east).toBe(true);
  });
});

describe('FixedStep', () => {
  const make = () => new FixedStep(60, SIM.maxFrameDt, SIM.maxStepsPerFrame);

  it('runs one step per 1/60 s frame', () => {
    const s = make();
    expect(s.advance(1 / 60)).toBe(1);
    expect(s.advance(1 / 60)).toBe(1);
  });

  it('is decoupled from display refresh (144 Hz frames still give ~60 steps/s)', () => {
    const s = make();
    let steps = 0;
    for (let i = 0; i < 144; i++) steps += s.advance(1 / 144);
    expect(steps).toBeGreaterThanOrEqual(59);
    expect(steps).toBeLessThanOrEqual(60);
  });

  it('runs two steps on a 30 fps frame', () => {
    expect(make().advance(1 / 30)).toBe(2);
  });

  it('caps a huge delta (tab switch) instead of exploding', () => {
    const s = make();
    expect(s.advance(30)).toBeLessThanOrEqual(SIM.maxStepsPerFrame);
    // Backlog is dropped: the next normal frame is back to a single step.
    expect(s.advance(1 / 60)).toBe(1);
  });

  it('ignores negative deltas and keeps alpha in 0..1', () => {
    const s = make();
    expect(s.advance(-1)).toBe(0);
    s.advance(0.01);
    expect(s.alpha).toBeGreaterThan(0);
    expect(s.alpha).toBeLessThan(1);
  });
});

describe('input helpers', () => {
  it('zeroes stick input inside the deadzone', () => {
    expect(applyDeadzone(0.1, 0.05, 0.18)).toEqual({ x: 0, y: 0 });
  });

  it('keeps direction and reaches full scale at the rim', () => {
    const v = applyDeadzone(1, 0, 0.18);
    expect(v.x).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(0);
  });

  it('clamps diagonal keyboard input to unit length', () => {
    const v = combineAxes({ x: 1, y: 1 }, { x: 0, y: 0 });
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
  });

  it('lets the stronger device win per axis', () => {
    // Stick wins X (-0.6), keyboard wins Y (1); the result is then clamped to unit length.
    const v = combineAxes({ x: 0, y: 1 }, { x: -0.6, y: 0.2 });
    const mag = Math.hypot(0.6, 1);
    expect(v.x).toBeCloseTo(-0.6 / mag);
    expect(v.y).toBeCloseTo(1 / mag);
  });
});

describe('Rng', () => {
  it('is deterministic for a seed and stays in [0, 1)', () => {
    const a = new Rng(SIM.seed);
    const b = new Rng(SIM.seed);
    for (let i = 0; i < 1000; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('PhysicsWorld', () => {
  it('initialises Rapier WASM and steps an empty world', async () => {
    const physics = await PhysicsWorld.create(1 / SIM.hz);
    for (let i = 0; i < 10; i++) physics.step();
    expect(physics.bodyCount).toBe(0);
    expect(physics.world.timestep).toBeCloseTo(1 / 60);
    physics.dispose();
  });
});

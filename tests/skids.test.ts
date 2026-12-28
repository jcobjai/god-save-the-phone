import { describe, expect, it } from 'vitest';
import { SKID } from '../src/config';
import { Skids } from '../src/render/Skids';

// GFX-MAP, step 185: a slide left nothing on the road.
describe('tyre marks', () => {
  const run = (s: Skids, from: number, to: number, much = 1, step = 0.05): void => {
    for (let z = from; z <= to; z += step) { s.begin(1 / 60); s.wheel(0, 2, 0.1, z, much); s.end(); }
  };
  it('are laid under a wheel that slides, joined end to end, on the ground', () => {
    const s = new Skids();
    run(s, 0, 2);
    expect(s.laid).toBeGreaterThan(2 / SKID.step - 4);
    const p = s.mesh.geometry.getAttribute('position');
    for (let i = 1; i < s.laid; i++) for (const k of [0, 1]) {
      expect(p.getX(i * 4 + k)).toBeCloseTo(p.getX((i - 1) * 4 + 2 + k));
      expect(p.getZ(i * 4 + k)).toBeCloseTo(p.getZ((i - 1) * 4 + 2 + k));
    }
    expect(p.getY(5)).toBeGreaterThan(0.1);
    expect(p.getY(5)).toBeLessThan(0.14);
    expect(Math.abs(p.getX(5) - p.getX(4))).toBeCloseTo(SKID.wide);
  });
  it('start afresh after the wheel grips again, with no line between', () => {
    const s = new Skids();
    run(s, 0, 1);
    s.begin(1 / 60); s.end();
    const before = s.laid;
    run(s, 9, 9.05);
    const p = s.mesh.geometry.getAttribute('position');
    for (let i = before; i < s.laid; i++) expect(Math.abs(p.getZ(i * 4 + 2) - p.getZ(i * 4))).toBeLessThan(1);
  });
  it('are a dry grey scrub on dark tar, and black rubber on pale stone', () => {
    const s = new Skids();
    run(s, 0, 1);
    const stone = s.mesh.geometry.getAttribute('aSkid').getY(9);
    for (let z = 1; z < 2; z += 0.05) { s.begin(1 / 60); s.wheel(1, 5, 0, z, 1); s.end(); }
    expect(stone).toBeGreaterThan(0);
    expect(s.mesh.geometry.getAttribute('aSkid').getY((s.laid - 1) * 4 + 2)).toBeLessThan(0);
  });
  it('are as wide as the tyre: a car leaves more than a bicycle (step 212)', () => {
    const s = new Skids();
    for (let z = 0; z < 1; z += 0.05) { s.begin(1 / 60); s.wheel(3, 2, 0, z, 1, SKID.car); s.end(); }
    const p = s.mesh.geometry.getAttribute('position');
    expect(Math.abs(p.getX(5) - p.getX(4))).toBeCloseTo(SKID.car);
    expect(SKID.car).toBeGreaterThan(SKID.wide * 2);
  });
  it('nor when somebody is set down elsewhere in the middle of one', () => {
    const s = new Skids();
    run(s, 0, 1);
    const before = s.laid;
    s.begin(1 / 60); s.wheel(0, 300, 0, 300, 1); s.end();
    expect(s.laid).toBe(before);
  });
  it('are kept to a number, the oldest going first', () => {
    const s = new Skids();
    run(s, 0, SKID.most * SKID.step * 1.5, 1, SKID.step * 1.01);
    expect(s.laid).toBeGreaterThan(SKID.most);
    expect(s.mesh.geometry.getAttribute('position').count).toBe(SKID.most * 4);
  });
});

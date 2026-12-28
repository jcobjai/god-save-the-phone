import { describe, expect, it } from 'vitest';
import { heliBody, mainRotor, tailRotor } from '../src/slice/heli';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 174: the Patrol's helicopter was fourteen boxes.
const build = (f: (k: Kit) => void) => {
  const k = new Kit();
  f(k);
  const parts = k.pack(false);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (let i = 0; i < p.position.length; i++) {
    expect(Number.isFinite(p.position[i]!)).toBe(true);
    [lo[i % 3], hi[i % 3]] = [Math.min(lo[i % 3]!, p.position[i]!), Math.max(hi[i % 3]!, p.position[i]!)];
  }
  return { parts, lo, hi, tris: parts.reduce((n, p) => n + p.position.length / 9, 0) };
};

describe('the helicopter', () => {
  it('has a body as long as it was, on its skids, the same on both sides', () => {
    const b = build(heliBody);
    expect(b.lo[1]).toBeCloseTo(0, 1);
    expect(b.lo[2]).toBeLessThan(-2.4);
    expect(b.hi[2]).toBeGreaterThan(5.5);
    expect(b.hi[2]).toBeLessThan(6.6);
    expect(b.hi[0]! + b.lo[0]!).toBeCloseTo(0, 1);
    expect(b.tris).toBeGreaterThan(3000);
    expect(b.tris).toBeLessThan(20000);
  });
  it('faces outwards all over: the paint is on the outside', () => {
    const hull = build(heliBody).parts.find((p) => p.name === 'gloss')!;
    let out = 0;
    let all = 0;
    for (let i = 0; i < hull.position.length; i += 9) {
      const [x, z] = [hull.position[i]!, hull.position[i + 2]!];
      if (Math.abs(x) < 0.5 || z < -1.8 || z > 1) continue;
      all++;
      if (hull.normal[i]! * x > 0) out++;
    }
    expect(all).toBeGreaterThan(50);
    expect(out / all).toBeGreaterThan(0.9);
  });
  it('has rotors that turn about their own middle', () => {
    const m = build(mainRotor);
    expect(m.hi[0]).toBeCloseTo(-m.lo[0]!, 1);
    expect(m.hi[0]).toBeGreaterThan(4.5);
    const t = build(tailRotor);
    expect(t.hi[1]).toBeCloseTo(-t.lo[1]!, 1);
    expect(t.hi[1]).toBeLessThan(0.6);
  });
});

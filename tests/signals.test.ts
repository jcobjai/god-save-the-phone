import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TRAFFIC } from '../src/config';
import { Rng } from '../src/core/rng';
import { Traffic, type Car } from '../src/sim/Traffic';
import { angleDelta } from '../src/sim/bikeModel';
import { signalLit } from '../src/render/signal';
import { vehicleLights } from '../src/slice/fleet';
import { DT, NAV } from './harness';

// GFX-MAP, step 148: every vehicle had amber lamps at its corners, and none ever lit: they turned across the rider unannounced.
/** Do these two roads meet, with others, at a corner (not a bend in one road)? */
function corner(a: number, b: number): boolean {
  const E = NAV.roads.edges;
  const [p, q] = [E[a]!, E[b]!];
  const node = [p.a, p.b].find((n) => n === q.a || n === q.b);
  if (node === undefined || E.filter((e) => e.a === node || e.b === node).length < 3) return false;
  const out = (e: typeof p): number => {
    const pts = e.a === node ? e.points : [...e.points].reverse();
    return Math.atan2(pts[1]![0] - pts[0]![0], pts[0]![1] - pts[1]![1]);
  };
  return Math.abs(Math.abs(angleDelta(out(p), out(q))) - Math.PI) > 0.9;
}

describe('traffic says which way it will turn', () => {
  const t = new Traffic(NAV.roads, new Rng(7), 30);
  const was = new Map<Car, { heading: number; signal: number; edge: number }[]>();
  let turns = 0;
  let told = 0;
  let wrong = 0;
  let idle = 0;
  let seen = 0;
  for (let i = 0; i < 180 / DT; i++) {
    t.step(DT, { x: 0, z: 0, vx: 0, vz: 0 });
    if (i % 6) continue;
    for (const c of t.cars) {
      if (!c.active) {
        was.delete(c);
        continue;
      }
      seen++;
      if (c.signal) idle++;
      const h = was.get(c) ?? was.set(c, []).get(c)!;
      h.push({ heading: c.heading, signal: c.signal, edge: c.edge });
      if (h.length > 40) h.shift();
      if (h.length < 40) continue;
      // Turned well over 60 degrees within the last two seconds, having been straight for two before.
      const d = angleDelta(h[39]!.heading, h[20]!.heading);
      if (Math.abs(d) < 1.05 || Math.abs(d) > 2.2 || Math.abs(angleDelta(h[20]!.heading, h[0]!.heading)) > 0.1) continue;
      if (!h.slice(20).some((s, k) => s.edge !== h[19 + k]!.edge && corner(h[19 + k]!.edge, s.edge))) continue;
      turns++;
      const before = h.slice(8, 20).map((s) => s.signal);
      if (before.filter((s) => s === Math.sign(d)).length >= 6) told++;
      if (before.some((s) => s === -Math.sign(d))) wrong++;
      h.length = 0;
    }
  }
  it('before it does, and on the right side', () => {
    expect(turns).toBeGreaterThan(15);
    expect(told / turns).toBeGreaterThan(0.8);
    expect(wrong / turns).toBeLessThan(0.1);
  });
  it('and not while it is only driving along', () => {
    expect(idle / seen).toBeLessThan(0.4);
    expect(idle / seen).toBeGreaterThan(0.02);
  });
  it('by lamps that blink', () => {
    const c = t.cars[0]!;
    c.signal = 1;
    const on = Array.from({ length: 60 }, (_, i) => ((c.blink = i * DT), signalLit(c.signal, c.blink)));
    expect(on[0]).toEqual([0, 1]);
    expect(on.some(([l, r]) => !l && !r)).toBe(true);
    expect(on.every(([l]) => l === 0)).toBe(true);
    expect(signalLit(-1, 0)).toEqual([1, 0]);
    expect(signalLit(0, 0)).toEqual([0, 0]);
    // The Highway Code's own pace: 60 to 120 a minute.
    expect(TRAFFIC.signal.blinks).toBeGreaterThanOrEqual(1);
    expect(TRAFFIC.signal.blinks).toBeLessThanOrEqual(2);
  });
  it('that are the traffic\'s own, not those of what is parked', () => {
    const m = new Map<string, THREE.Material>([['amber', new THREE.MeshStandardMaterial()]]);
    const parked = m.get('amber');
    vehicleLights(m);
    expect(m.get('amber')).not.toBe(parked);
  });
});

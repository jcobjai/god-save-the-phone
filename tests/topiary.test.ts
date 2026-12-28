import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Rng } from '../src/core/rng';
import { skin, topiary } from '../src/slice/topiary';
import { made, room } from './lib/rooms';

// GFX-MAP, step 674: the bays by the front doors were shaped like spinning tops, with leaves as long as a hand.
it('a ball is a ball and a cone narrows all the way up', () => {
  const mid = (skin(false, 0)[1] + skin(false, 1)[1]) / 2;
  for (const t of [0.1, 0.3, 0.5, 0.8]) expect(Math.hypot(skin(false, t)[0], skin(false, t)[1] - mid)).toBeCloseTo(0.225, 3);
  for (const t of [0.2, 0.4, 0.6, 0.8]) expect(skin(true, t)[0]).toBeGreaterThan(skin(true, t + 0.1)[0]);
});
it('stands on the ground in its tub, no wider than it was, and takes seven throws a leaf from the dice of its front', () => {
  for (const cone of [false, true]) {
    let n = 0;
    const r = new Rng(5);
    const next = r.next.bind(r);
    r.next = () => (n++, next());
    const { parts, tris } = made((k) => topiary(k, 2, -1, cone, 0x3a3f42, r), room(6, 4));
    const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
    expect(b.min.y).toBeCloseTo(0, 2);
    expect(b.max.x - b.min.x).toBeLessThan(0.62);
    expect(b.max.y).toBeLessThan(1.6);
    expect(tris).toBeLessThan(1500);
    expect(n).toBe(170 * 7);
  }
});

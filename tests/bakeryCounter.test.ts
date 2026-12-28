import * as THREE from 'three';
import { expect, it } from 'vitest';
import { bags, cloche, cutLoaf, onCounter, onEnd, tied } from '../src/slice/bakeryCounter';
import { made, room } from './lib/rooms';

// GFX-MAP, step 708: a baker's counter had a till on it and nothing else.
const box = (parts: { b: THREE.Box3 }[]): THREE.Box3 => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
it('has a baker\'s things, each standing on it, within its depth, and light', () => {
  for (const [name, put, most] of [['tied', tied, 160], ['cloche', cloche, 750], ['cutLoaf', cutLoaf, 220], ['onEnd', onEnd, 420], ['bags', bags, 100]] as const)
    for (const n of [0, 1, 3, 5]) {
      const { parts, tris } = made((k) => put(k, 0, 1, 0, n), room(6, 3));
      const b = box(parts);
      expect(tris, name).toBeLessThan(most);
      expect(b.min.y, name).toBeGreaterThan(0.998);
      expect(Math.max(-b.min.z, b.max.z), name).toBeLessThan(0.27);
      expect(Math.max(-b.min.x, b.max.x), name).toBeLessThan(0.3);
    }
});
it('leaves the till alone, and none stands in another', () => {
  for (const kind of ['bread', 'pastry', 'cake'] as const) for (let cw = 2; cw < 12; cw += 0.3) {
    const { parts } = made((k) => onCounter(k, kind, 0, cw, 1.04, -2, 5), room(14, 4));
    const b = box(parts);
    if (parts.length) expect(b.max.x, `${kind} ${cw}`).toBeLessThan(cw / 2 - 0.48);
    if (parts.length) expect(b.min.x, `${kind} ${cw}`).toBeGreaterThan(-cw / 2);
    // Over any one place along it no two parts that reach a hand's breadth apart in height begin at the counter.
    const on = parts.filter((p) => p.b.min.y < 1.05 && p.b.max.x - p.b.min.x > 0.2).sort((p, q) => p.b.min.x - q.b.min.x);
    for (let i = 1; i < on.length; i++) expect(on[i]!.b.min.x, `${kind} ${cw}`).toBeGreaterThan(on[i - 1]!.b.max.x - 0.001);
  }
});

import { expect, it } from 'vitest';
import * as THREE from 'three';
import { hatchWall, hearth } from '../src/slice/hearth';
import { made, room } from './lib/rooms';

// GFX-MAP, step 671: a restaurant's oven was an arch of card on a white board, its pans were grey discs.
const at = { x: 2, z: -4, w: 1.9, wood: 0x4a2814, shade: (): number => 1 };
const span = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
it('the fire stays within a hand of the wall, however little of it there is', () => {
  for (const w of [0.7, 1.2, 1.9]) {
    const { parts, tris } = made((k) => hearth(k, { ...at, w }), room(6, 4));
    const b = span(parts);
    expect(b.min.z).toBeGreaterThanOrEqual(-4);
    expect(b.max.z).toBeLessThan(-3.75);
    expect(b.min.y).toBeGreaterThan(1);
    expect(b.max.y).toBeLessThan(2.9);
    expect(tris).toBeLessThan(1500);
  }
});
it('it lights the plaster round its mouth: that is warmer than the plaster at the edge', () => {
  const { g } = made((k) => hearth(k, at), room(6, 4)).parts.find((p) => p.b.max.y > 2.7)!;
  const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
  const warm = (keep: (x: number) => boolean): number => {
    let [sum, n] = [0, 0];
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) + 3.94) < 0.001 && Math.abs(p.getY(i) - 1.6) < 0.01 && keep(Math.abs(p.getX(i) - 2))) [sum, n] = [sum + c.getX(i) / c.getZ(i), n + 1];
    return sum / n;
  };
  expect(warm((x) => x < 0.46)).toBeGreaterThan(1.1 * warm((x) => x > 0.7));
});
it('pans hang before the tiles, not in them, and none past the end', () => {
  for (const w of [0.8, 1.9]) {
    const b = span(made((k) => hatchWall(k, at, w, 1.32, 2.3), room(6, 4)).parts);
    expect(b.max.x - b.min.x).toBeLessThanOrEqual(w + 1e-6);
    expect(b.min.z).toBeGreaterThan(-3.99);
    expect(b.max.z).toBeLessThan(-3.88);
  }
});

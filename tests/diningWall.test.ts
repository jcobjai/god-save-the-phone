import { expect, it } from 'vitest';
import * as THREE from 'three';
import { shopType } from '../src/map/shops';
import { lookOf, wallOf } from '../src/slice/dining';
import { diningWalls, FINISHES, finishOf, lampsAt } from '../src/slice/diningWall';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 663: 866 restaurants of six names had walls of one flat colour, three of the names the same one.
const names = shopType('restaurant').names;
const walls = (look: number) => (k: Parameters<typeof diningWalls>[0], q: Parameters<typeof diningWalls>[1]): void => diningWalls(k, { ...q, look }, lampsAt(q.x0, q.x1 - q.x0, Math.max(1, Math.round((q.x1 - q.x0) / 1.5))), wallOf(look));
it('no two of the names have the same walls, nor the same colour', () => {
  const all = names.map((n) => finishOf(lookOf(`sg:${n}`))!);
  expect(new Set(all.map((f) => f.kind)).size).toBe(names.length);
  expect(names.length).toBeLessThanOrEqual(FINISHES.length);
  expect(new Set(all.map((f) => f.wall)).size).toBe(names.length);
});
it('covers the back wall from the panelling to the ceiling, within the room, for its share of triangles', () => {
  for (const n of [...names, 'ANGRY STEAKHOUSE']) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(walls(look), q).filter((s) => s.startsWith('through')).slice(0, 2), n).toEqual([]);
    const { parts, tris } = made(walls(look), room(8, 4.2));
    const back = parts.filter((p) => p.b.max.z < -4.1).reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(back.min.y).toBeLessThan(1.05);
    expect(back.max.y).toBeGreaterThan(3);
    expect(back.max.x - back.min.x).toBeGreaterThan(7.5);
    expect(tris, n).toBeLessThan(5800);
  }
});
it('is brighter by a lamp than half way to the next', () => {
  const { parts } = made(walls(lookOf('sg:LA SCALETTA')), room(8, 4.2));
  const g = parts.find((p) => p.b.max.z < -4.1)!.g;
  const [at, tone] = [g.getAttribute('position'), g.getAttribute('color')];
  const lamp = lampsAt(0.2, 7.6, 5)[1]!;
  const mean = (x: number): number => {
    const l = Array.from({ length: at.count }, (_, i) => i).filter((i) => Math.abs(at.getX(i) - x) < 0.2 && Math.abs(at.getY(i) - 1.95) < 0.25);
    return l.reduce((s, i) => s + tone.getX(i), 0) / l.length;
  };
  expect(mean(lamp)).toBeGreaterThan(mean(lamp + 0.76) * 1.15);
});
it('leaves out a wall that is not there', () => {
  const q = { ...room(8, 4.2), open: [true, false] as const };
  expect(made(walls(3), q).parts.some((p) => p.b.max.x < 0.4)).toBe(false);
});

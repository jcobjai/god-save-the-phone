import { expect, it } from 'vitest';
import * as THREE from 'three';
import { highTable, litFloor, litRibs, mirrorBall, nightWalls, STRIP } from '../src/slice/afterDark';
import { nightBar } from '../src/slice/taproom';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 669: a bar's strips of light lit nothing but themselves.
const bright = (g: THREE.BufferGeometry, keep: (x: number, y: number, z: number) => boolean): number => {
  const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
  let [sum, n] = [0, 0];
  for (let i = 0; i < p.count; i++) if (keep(p.getX(i), p.getY(i), p.getZ(i))) [sum, n] = [sum + c.getX(i) + c.getY(i) + c.getZ(i), n + 1];
  return sum / n;
};
const walls = (k: Parameters<typeof nightWalls>[0], q: ReturnType<typeof room>): void => nightWalls(k, q, 0x5a2a5a, 0xff5aa0, [q.x0 + 0.3, q.x1 - 0.3, 1.12, 2.72]);
it('a wall is brightest by its strip, and by what glows on it', () => {
  const { parts } = made(walls, room(6, 4));
  const side = parts.find((p) => p.b.max.x < 1)!.g;
  expect(bright(side, (_, y) => Math.abs(y - STRIP) < 0.05)).toBeGreaterThan(2 * bright(side, (_, y) => y > 1.4 && y < 2));
  const { g } = made((k) => litRibs(k, 1, 3, -2, 0x33263c, 0xff5aa0), room(6, 4)).parts[0]!;
  expect(bright(g, (_, y) => y > 0.99)).toBeGreaterThan(2 * bright(g, (_, y) => y < 0.65));
});
it('stays in the room, and leaves out a wall that is not there', () => {
  for (const q of sizes) expect(misplaced(walls, q).filter((s) => s.startsWith('through')).slice(0, 2)).toEqual([]);
  expect(made(walls, { ...room(6, 4), open: [false, true] }).parts.some((p) => p.b.min.x > 5)).toBe(false);
});
it('a high table stands on the floor and is as high as the glasses on it expect; a whole bar is no dearer than a pub', () => {
  const { parts, tris } = made((k, q) => highTable(k, q.shade, 2, -1, 0xff5aa0, 3), room(6, 4));
  const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
  expect(b.min.y).toBeCloseTo(0, 3);
  expect(Math.abs(parts[0]!.b.max.y - 1.08)).toBeLessThan(0.002);
  expect(tris).toBeLessThan(620);
  expect(made(nightBar, room(8, 4.2)).tris).toBeLessThan(13500);
});
// Step 677.
it('the floor is laid from wall to wall, under the lobby and over the boards, and is brightest before the counter', () => {
  for (const q of sizes) {
    const { parts } = made((k) => litFloor(k, q, -q.depth + 1.53, [], 0xff5aa0), q);
    const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
    expect(b.min.x).toBeGreaterThanOrEqual(q.x0);
    expect(b.max.x).toBeLessThanOrEqual(q.x1);
    expect(b.min.z).toBeGreaterThan(-q.depth);
    expect(b.max.y).toBeLessThan(0.03);
  }
  const { g } = made((k, q) => litFloor(k, q, -2.5, [], 0xff5aa0), room(8, 4)).parts[0]!;
  expect(bright(g, (_, __, z) => z > -2.5 && z < -2.1)).toBeGreaterThan(1.5 * bright(g, (_, __, z) => z > -0.6));
});
it('a ball of mirrors is as big as it is given, and throws no light past the walls', () => {
  for (const q of sizes) {
    const { parts, tris } = made((k) => mirrorBall(k, q, (q.x0 + q.x1) / 2, 2.68, -1, 0.18, 3.07, 0xff5aa0), q);
    const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
    expect(b.min.y).toBeCloseTo(2.5, 2);
    expect(b.max.y).toBeLessThan(3.08);
    expect(b.min.x).toBeGreaterThan(q.x0);
    expect(b.max.x).toBeLessThan(q.x1);
    expect(b.min.z).toBeGreaterThan(-Math.max(q.depth, 1.2));
    expect(tris).toBeLessThan(300);
  }
});

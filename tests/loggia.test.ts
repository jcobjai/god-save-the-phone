import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { loggia, rowsOf } from '../src/slice/loggia';
import type { Underside } from '../src/map/undersides';

// GFX-MAP, step 502: the arcade of the opera house on the piazza stood on posts of brick and stucco tiles, half a metre square.
type XZ = readonly [number, number];
const under = (x0: number, z0: number, x1: number, z1: number, y: number): Underside => ({
  y, tris: [[[x0, z0], [x1, z0], [x1, z1]], [[x0, z0], [x1, z1], [x0, z1]]], edges: [], way: [1, 0], lamps: [],
});
const post = (x: number, z: number, y1 = 20): { y0: number; y1: number; ring: number[] } => ({ y0: 0, y1, ring: [x - 0.25, z - 0.25, x + 0.25, z - 0.25, x + 0.25, z + 0.25, x - 0.25, z + 0.25] });

describe('an arcade', () => {
  it('is a row of posts under storeys that stand out, in order, round a corner', () => {
    const u = under(0, 0, 25, 5, 5);
    const rows = rowsOf([u], [post(14, 4.8), post(4, 4.8), post(9, 4.8), post(19, 4.8), post(24, 4.8), post(24, 0.5), post(60, 60)]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.y).toBe(5);
    const xs = rows[0]!.at.map((p) => Math.round(p[0]));
    expect([xs, [...xs].reverse()]).toContainEqual([4, 9, 14, 19, 24, 24]);
    // Two posts are a doorway, not an arcade; short ones hold nothing up; and in a house there is none.
    expect(rowsOf([u], [post(4, 4.8), post(9, 4.8)])).toHaveLength(0);
    expect(rowsOf([u], [post(4, 4.8, 3), post(9, 4.8, 3), post(14, 4.8, 3)])).toHaveLength(0);
    expect(rowsOf([u], [post(4, 4.8), post(9, 4.8), post(14, 4.8), { y0: 0, y1: 5, ring: [0, 3, 25, 3, 25, 8, 0, 8] }])).toHaveLength(0);
  });
  it('has a round arch between each pair, open to ride through, and stone up to the storey over it', () => {
    const k = new Kit();
    const at: XZ[] = [[0, 0], [4.6, 0], [9.2, 0]];
    loggia(k, { y: 5, at });
    const names = [...new Set(k.pack(false).map((p) => p.name))];
    expect(names).toEqual(['portland']);
    const g = k.build(new Map(names.map((n) => [n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
    const hit = (x: number, y: number): boolean => new THREE.Raycaster(new THREE.Vector3(x, y, 9), new THREE.Vector3(0, 0, -1)).intersectObjects(g.children).length > 0;
    for (const x of [2.3, 6.9]) {
      expect(hit(x, 1.5)).toBe(false);
      expect(hit(x, GFX.loggia.room)).toBe(false);
      expect(hit(x, 4.9)).toBe(true);
      // Round: at the springing it is open to the piers, near the crown only in the middle.
      expect(hit(x + 1.6, 2.4)).toBe(false);
      expect(hit(x + 1.6, 4.2)).toBe(true);
    }
    for (const [x] of at) for (const y of [0.4, 2, 4.5]) expect(hit(x, y)).toBe(true);
    const b = new THREE.Box3().setFromObject(g);
    expect(b.max.z - b.min.z).toBeLessThan(1.25);
    expect(b.max.y).toBeLessThan(5.05);
  });
  it('there is one on the piazza', () => {
    const f = 'public/assets/map/collision.json';
    if (!existsSync(f)) return;
    const { walls } = JSON.parse(readFileSync(f, 'utf8'));
    const r = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')).raised.find((q: { y0: number; y1: number }) => q.y0 === 5 && q.y1 === 17).ring as number[];
    // (Its outline as the underside: a fan is enough for what is near its edge.)
    const tris = THREE.ShapeUtils.triangulateShape(Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[i * 2], r[i * 2 + 1])), []).map((t) => t.map((i): XZ => [r[i! * 2]!, r[i! * 2 + 1]!]) as [XZ, XZ, XZ]);
    const rows = rowsOf([{ y: 5, tris, edges: [], way: [1, 0], lamps: [] }], walls);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((q) => q.at.length >= 7 && q.at.some((p) => Math.hypot(p[0] - 914, p[1] - 179) < 2))).toBe(true);
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP } from '../src/config';
import type { CollisionData, NavData } from '../src/map/types';
import { MeshBuilder, srgbHex, writeGlb } from '../scripts/lib/glb';
import { STAGE } from '../src/map/stage';

describe('GLB writer', () => {
  it('writes a valid GLB container with aligned chunks', () => {
    const b = new MeshBuilder('tri');
    b.addTri([0, 0, 0], [1, 0, 0], [0, 0, -1], srgbHex(0xffffff));
    const glb = writeGlb([b.build()]);
    const dv = new DataView(glb.buffer);
    expect(dv.getUint32(0, true)).toBe(0x46546c67); // 'glTF'
    expect(dv.getUint32(4, true)).toBe(2);
    expect(dv.getUint32(8, true)).toBe(glb.byteLength);
    const jsonLen = dv.getUint32(12, true);
    expect(jsonLen % 4).toBe(0);
    const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen))) as { meshes: unknown[]; accessors: { count: number }[] };
    expect(json.meshes).toHaveLength(1);
    expect(json.accessors[0]!.count).toBe(3);
    expect(glb.byteLength % 4).toBe(0);
  });

  it('gives an upward normal to a counter-clockwise (east, north) triangle', () => {
    const b = new MeshBuilder('tri');
    // (0,0) -> east -> north in map terms is counter-clockwise seen from above; north is -Z.
    b.addTri([0, 0, 0], [1, 0, 0], [0, 0, -1], [1, 1, 1]);
    expect(b.build().normals[1]).toBe(1);
  });
});

// The baked assets are committed, so these also guard against a broken re-bake.
const NAV = `public/${STAGE.mapDir}/nav.json`;
const COL = `public/${STAGE.mapDir}/collision.json`;
describe.skipIf(!existsSync(NAV) || !existsSync(COL))('baked map', () => {
  const nav = JSON.parse(existsSync(NAV) ? readFileSync(NAV, 'utf8') : '{}') as NavData;
  const col = JSON.parse(existsSync(COL) ? readFileSync(COL, 'utf8') : '{}') as CollisionData;

  it('carries the OSM attribution and the playable bbox', () => {
    expect(nav.attribution).toContain('OpenStreetMap contributors');
    expect(nav.licence).toContain('ODbL');
    expect(nav.bbox).toEqual(MAP.bbox);
  });

  it('has road and pavement graphs with valid node indices inside the baked extent', () => {
    expect(nav.roads.edges.length).toBeGreaterThan(200);
    expect(nav.pavements.edges.length).toBeGreaterThan(500);
    for (const g of [nav.roads, nav.pavements]) {
      for (const e of g.edges) {
        expect(g.nodes[e.a]).toBeDefined();
        expect(g.nodes[e.b]).toBeDefined();
        expect(e.points.length).toBeGreaterThanOrEqual(2);
        expect(e.points[0]).toEqual(g.nodes[e.a]);
        for (const [x, z] of e.points) {
          expect(x).toBeGreaterThanOrEqual(nav.extent.minX - 0.01);
          expect(x).toBeLessThanOrEqual(nav.extent.maxX + 0.01);
          expect(z).toBeGreaterThanOrEqual(nav.extent.minZ - 0.01);
          expect(z).toBeLessThanOrEqual(nav.extent.maxZ + 0.01);
        }
      }
    }
  });

  it('makes Oxford Street a rideable road that is wider than a Soho side street', () => {
    const width = (name: string): number => Math.max(...nav.roads.edges.filter((e) => e.name === name).map((e) => e.width));
    expect(nav.roads.edges.some((e) => e.name === 'Oxford Street')).toBe(true);
    expect(width('Oxford Street')).toBeGreaterThan(width('Frith Street'));
  });

  it('has the named spawn points, all inside the playable bounds', () => {
    const names = nav.spawns.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['Oxford Circus', 'Soho Square', 'Tottenham Court Road']));
    for (const s of nav.spawns) {
      expect(s.x).toBeGreaterThan(nav.bounds.minX);
      expect(s.x).toBeLessThan(nav.bounds.maxX);
      expect(s.z).toBeGreaterThan(nav.bounds.minZ);
      expect(s.z).toBeLessThan(nav.bounds.maxZ);
    }
  });

  it('has varied building heights, with at least one tower well above the default', () => {
    const tops = col.walls.map((w) => w.y1);
    expect(col.walls.length).toBeGreaterThan(1000);
    expect(Math.max(...tops)).toBeGreaterThan(60);
    expect(new Set(tops.map((t) => Math.round(t))).size).toBeGreaterThan(10);
  });
});

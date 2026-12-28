import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kerbUv } from '../scripts/lib/kerb';
import { BAKE } from '../src/config';
import { heightOn } from '../src/map/drops';
import type { NavData } from '../src/map/types';
import { STAGE } from '../src/map/stage';
import { tileLayer } from '../src/map/tiles';

// GFX-MAP, step 82: a kerb was a bluish face with paving straight on top of it.
describe('a kerb is stones, with a top to them', () => {
  it('whose joints run across it, level with those in its face', () => {
    // The face runs from b to a, its joints measured from b.
    const uv = kerbUv([[2, 0.1], [3, 0.1], [2, 0.3]], [{ a: [10, 0], b: [0, 0] }, { a: [2, 5], b: [3, 5] }], 1.4);
    const u = uv.map((p) => p[0]);
    expect(u[1]! - u[0]!).toBeCloseTo(1 / 1.4, 6);
    expect(u[2]).toBeCloseTo(u[0]!, 6);
    // Whole tiles off only: the joints fall where the face has them.
    const off = u[0]! - 2 / 1.4;
    expect(off).toBeCloseTo(Math.round(off), 6);
    expect(uv[2]![1] - uv[0]![1]).toBeCloseTo(0.2 / 1.4, 6);
  });
  const GLB = `public/${STAGE.mapDir}/city.glb`;
  it.skipIf(!existsSync(GLB))('all over the map: as wide as a kerbstone along the edge of every road, at the height of the pavement', () => {
    const bytes = readFileSync(GLB);
    const n = bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.subarray(20, 20 + n).toString('utf8'));
    const bin = 28 + n;
    const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 } as Record<number, number>;
    const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>;
    const reader = (i: number): ((v: number, k: number) => number) => {
      const a = json.accessors[i];
      const view = json.bufferViews[a.bufferView];
      const s = SIZE[a.componentType]!;
      const stride = view.byteStride ?? s * WIDE[a.type]!;
      const at = bin + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
      return (v, k) => {
        const o = at + v * stride + k * s;
        return a.componentType === 5126 ? bytes.readFloatLE(o) : a.componentType === 5125 ? bytes.readUInt32LE(o) : a.componentType === 5123 ? bytes.readUInt16LE(o) : a.componentType === 5122 ? bytes.readInt16LE(o) : a.componentType === 5120 ? bytes.readInt8(o) : bytes[o]!;
      };
    };
    const { bounds } = JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } };
    const kerb = tileLayer('gnd_kerb');
    const drops = (JSON.parse(readFileSync(`public/${STAGE.mapDir}/nav.json`, 'utf8')) as NavData).tactile!.filter((t) => t.drop);
    let top = 0;
    let face = 0;
    for (const m of json.meshes) {
      if (!String(m.name).startsWith('gnd')) continue;
      const p = m.primitives[0];
      const [pos, tile, idx] = [reader(p.attributes.POSITION), reader(p.attributes._TILE), reader(p.indices)];
      for (let t = 0; t < json.accessors[p.indices].count; t += 3) {
        const v = [idx(t, 0), idx(t + 1, 0), idx(t + 2, 0)];
        if (tile(v[0]!, 0) !== kerb) continue;
        const c = v.map((q) => [pos(q, 0), pos(q, 1), pos(q, 2)]);
        // Beyond where one may ride they are left out, a little way on.
        if (c.some((q) => q[0]! < bounds.minX || q[0]! > bounds.maxX || q[2]! < bounds.minZ || q[2]! > bounds.maxZ)) continue;
        const [e, f] = [1, 2].map((q) => [0, 1, 2].map((k) => c[q]![k]! - c[0]![k]!)) as [number[], number[]];
        const cr = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!];
        const area = Math.hypot(...cr) / 2;
        if (Math.abs(cr[1]!) > area) {
          top += area;
          // Or as low as a dropped kerb has it there (step 94).
          const near = drops.filter((d) => Math.abs(d.x - c[0]![0]!) + Math.abs(d.z - c[0]![2]!) < 8);
          for (const q of c) expect(q[1]).toBeCloseTo(Math.min(BAKE.kerbHeight, ...near.map((d) => heightOn(d, q[0]!, q[2]!, BAKE.kerbHeight))), 1.8);
        } else face += area;
      }
    }
    // The face is 0.14 m high, the top 0.3 m wide: less where the pavement is narrower than that, or there is none.
    expect(top / face).toBeGreaterThan(1.5);
    expect(top / face).toBeLessThan(2.3);
  });
});

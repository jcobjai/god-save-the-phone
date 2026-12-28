import { readFileSync } from 'node:fs';
import { tileLayer } from '../../src/map/tiles';

type Tri = readonly (readonly [number, number])[];
const CELL = 8;

/** GFX-MAP, step 242: is (x, z) on the road as the baked city draws it? (Its corners are round: a street's width does not tell.) */
export function drawnRoad(file: string): { at: (x: number, z: number) => boolean; near: (x: number, z: number, r: number) => boolean; triangles: number } {
  const glb = readFileSync(file);
  const head = glb.readUInt32LE(12);
  const j = JSON.parse(glb.toString('utf8', 20, 20 + head)) as { accessors: { bufferView: number; byteOffset?: number; count: number; componentType: number }[]; bufferViews: { byteOffset?: number; byteStride?: number }[]; meshes: { name: string; primitives: { indices: number; attributes: Record<string, number> }[] }[] };
  const from = (i: number): { a: (typeof j.accessors)[0]; o: number; s?: number } => {
    const a = j.accessors[i]!;
    const v = j.bufferViews[a.bufferView]!;
    return { a, o: 28 + head + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), s: v.byteStride };
  };
  const tar = new Set([tileLayer('gnd_asphalt'), tileLayer('gnd_setts')]);
  const cells = new Map<string, Tri[]>();
  let triangles = 0;
  for (const m of j.meshes) {
    if (!m.name.startsWith('gnd')) continue;
    const g = m.primitives[0]!;
    const [ix, ps, ti] = [from(g.indices), from(g.attributes.POSITION!), from(g.attributes._TILE!)];
    const index = (k: number): number => (ix.a.componentType === 5125 ? glb.readUInt32LE(ix.o + k * 4) : glb.readUInt16LE(ix.o + k * 2));
    for (let k = 0; k < ix.a.count; k += 3) {
      const v = [index(k), index(k + 1), index(k + 2)];
      if (!tar.has(glb[ti.o + v[0]! * (ti.s ?? 4)]!)) continue;
      triangles++;
      const q = v.map((i) => [glb.readFloatLE(ps.o + i * (ps.s ?? 12)), glb.readFloatLE(ps.o + i * (ps.s ?? 12) + 8)] as const);
      const [xs, zs] = [q.map((p) => p[0]), q.map((p) => p[1])];
      for (let cx = Math.floor(Math.min(...xs) / CELL); cx <= Math.floor(Math.max(...xs) / CELL); cx++)
        for (let cz = Math.floor(Math.min(...zs) / CELL); cz <= Math.floor(Math.max(...zs) / CELL); cz++) {
          const key = `${cx},${cz}`;
          const list = cells.get(key);
          if (list) list.push(q);
          else cells.set(key, [q]);
        }
    }
  }
  const at = (x: number, z: number): boolean =>
    (cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some((q) => {
      const s = q.map((a, i) => (q[(i + 1) % 3]![0] - a[0]) * (z - a[1]) - (q[(i + 1) % 3]![1] - a[1]) * (x - a[0]));
      return s.every((n) => n > 0) || s.every((n) => n < 0);
    });
  const near = (x: number, z: number, r: number): boolean => at(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => at(x + r * Math.cos((k * Math.PI) / 4), z + r * Math.sin((k * Math.PI) / 4)));
  return { at, near, triangles };
}

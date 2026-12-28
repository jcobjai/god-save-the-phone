import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GROUND, KERB, NAME, storeysOver } from '../src/map/frontGrid';
import { paintTile } from '../scripts/lib/atlas';
import { CityContext, type Prism, emitBuildings } from '../scripts/lib/buildings';
import { MeshBuilder } from '../scripts/lib/glb';
import { SHEET, SHEET_ROWS, TILES, UV_UNITS, tileLayer } from '../src/map/tiles';
import { STAGE } from '../src/map/stage';

/** A 20 x 12 m, 4-level brick block on the north side of a street. */
const block = (tags: Record<string, string> = {}): Prism => ({
  id: 7,
  outer: [[0, 0], [20, 0], [20, 12], [0, 12]],
  holes: [],
  y0: 0,
  y1: 12,
  tags: { building: 'yes', 'building:levels': '4', 'building:material': 'brick', ...tags },
});
const street = { pts: [[-50, -8], [70, -8]] as const, halfWidth: 4, name: 'Oxford Street' };

function bake(prisms: Prism[], name = street.name) {
  const b = new MeshBuilder('t');
  const stats = emitBuildings(prisms, new CityContext(prisms, [{ ...street, name }]), () => b);
  return { mesh: b.build(), stats, triangles: b.triangleCount };
}

describe('city tiles', () => {
  it('have unique names and known layers that fit in a byte', () => {
    expect(new Set(TILES).size).toBe(TILES.length);
    expect(TILES.length).toBeLessThan(256);
    expect(tileLayer('stock_a')).toBe(0);
    expect(() => tileLayer('nope')).toThrow();
  });
  it('paint the same every time, and fill the committed sheet', () => {
    for (const name of ['stock_a', 'gnd_asphalt', 'leaves_a', 'board_0', 'sf_books', 'fig_face']) expect(paintTile(name).rgb).toEqual(paintTile(name).rgb);
    const png = readFileSync('public/assets/tex/city-albedo.png');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([SHEET.columns * SHEET.size, SHEET_ROWS * SHEET.size]);
  });
});

describe('building detail', () => {
  // Step 250: from far off and near by it is one front.
  it('divides a front as it will be divided close to: where the shop ends, its name, how many windows', () => {
    const { mesh } = bake([block({ building: 'retail' })]);
    const boards = new Set(TILES.flatMap((n, i) => (n.startsWith('board_') ? [i] : [])));
    const walls = new Set(TILES.flatMap((n, i) => (/^(stock|red|sooty|painted|stucco)_[ab]$/.test(n) ? [i] : [])));
    const ys = (of: ReadonlySet<number>): number[] => Array.from({ length: mesh.tiles.length / 4 }, (_, i) => i).filter((i) => of.has(mesh.tiles[i * 4]!)).map((i) => mesh.positions[i * 3 + 1]!);
    expect(Math.min(...ys(boards))).toBeCloseTo(KERB + NAME, 2);
    expect(Math.max(...ys(boards))).toBeCloseTo(KERB + GROUND, 2);
    expect(Math.min(...ys(walls))).toBeCloseTo(KERB + GROUND, 2);
  });
  it('gives a 4-level building the rows of upper windows it has close to', () => {
    const { mesh } = bake([block()]);
    const facade = new Set([tileLayer('stock_a'), tileLayer('stock_b'), tileLayer('red_a'), tileLayer('red_b'), tileLayer('sooty_a'), tileLayer('sooty_b')]);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < mesh.tiles.length / 4; i++) {
      if (!facade.has(mesh.tiles[i * 4]!)) continue;
      lo = Math.min(lo, mesh.uvs[i * 2 + 1]!);
      hi = Math.max(hi, mesh.uvs[i * 2 + 1]!);
    }
    expect(((hi - lo) / UV_UNITS) * 2).toBeCloseTo(storeysOver('stock', 12 + 0.8), 1); // tiles are two storeys tall
  });
  it('puts shopfronts on tagged retail facing a street, and none on a church', () => {
    expect(bake([block({ building: 'retail' })]).stats.shopUnits).toBeGreaterThan(2);
    expect(bake([block({ building: 'church' })]).stats.shopUnits).toBe(0);
  });
  it('darkens wall bases', () => {
    const { mesh } = bake([block({ building: 'church' })], 'Side Street');
    const at = (y: number): number => {
      let best = 0;
      for (let i = 0; i < mesh.positions.length / 3; i++) if (Math.abs(mesh.positions[i * 3 + 1]! - y) < 0.01) best = Math.max(best, mesh.colors[i * 4]!);
      return best;
    };
    expect(at(0)).toBeLessThan(at(12) * 0.75);
  });
  it('leaves a projecting wall visible where a neighbour covers only part of it', () => {
    const lower: Prism = { ...block(), id: 9, outer: [[-10, 3], [0, 3], [0, 12], [-10, 12]], y1: 12 };
    const { mesh } = bake([block(), lower]);
    // The west wall of the first block (x = 0) sticks out from n = 0 to n = 3 and must reach the ground there.
    const ground: number[] = [];
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      if (Math.abs(mesh.positions[i * 3]!) < 0.01 && mesh.normals[i * 3]! < -0.9 && mesh.positions[i * 3 + 1]! < 0.01) ground.push(-mesh.positions[i * 3 + 2]!);
    }
    expect(Math.min(...ground)).toBeCloseTo(0, 1);
  });
});

describe('a wall high over the roofs next door has windows (GFX-MAP, step 96)', () => {
  /** How much of the wall that faces the lower neighbour (x = 0) has windows and how much is plain (m of its height), and from where. */
  const wall = (top: number, tags: Record<string, string> = {}): { windows: number; plain: number; from: number } => {
    const tall: Prism = { ...block({ 'building:levels': String(Math.round(top / 3)), ...tags }), y1: top };
    const low: Prism = { ...block(), id: 9, outer: [[-14, 0], [0, 0], [0, 12], [-14, 12]], y1: 9 };
    const { mesh } = bake([tall, low]);
    const out = { windows: 0, plain: 0, from: Infinity };
    for (let t = 0; t < mesh.indices.length; t += 6) {
      const v = [...mesh.indices.slice(t, t + 6)];
      if (!v.every((i) => Math.abs(mesh.positions[i * 3]!) < 0.4 && mesh.normals[i * 3]! < -0.9)) continue;
      const y = v.map((i) => mesh.positions[i * 3 + 1]!);
      const n = v.map((i) => mesh.positions[i * 3 + 2]!);
      if (Math.max(...n) - Math.min(...n) < 8 || Math.min(...y) < 8.9) continue;
      const name = TILES[mesh.tiles[v[0]! * 4]!]!;
      const high = Math.max(...y) - Math.min(...y);
      if (/_[ab]$/.test(name)) {
        out.windows += high;
        out.from = Math.min(out.from, ...y);
      } else if (/_blank$/.test(name)) out.plain += high;
    }
    return out;
  };
  it('from a storey over the roof next door to its top', () => {
    const w = wall(36);
    expect(w.windows).toBeGreaterThan(20);
    expect(w.from).toBeGreaterThan(9.5);
    expect(w.from).toBeLessThan(15);
  });
  it('but a gable a storey or two over it stays plain, and so does a church', () => {
    expect(wall(15).windows).toBe(0);
    expect(wall(36, { building: 'church' }).windows).toBe(0);
  });
});

const GLB = `public/${STAGE.mapDir}/city.glb`;
describe.skipIf(!existsSync(GLB))('baked city.glb', () => {
  it('has tile UVs on every mesh and stays inside the triangle and size budget', () => {
    const bytes = readFileSync(GLB);
    const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8')) as {
      meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
      accessors: { count: number }[];
    };
    let tris = 0;
    for (const m of json.meshes) {
      const p = m.primitives[0]!;
      expect(Object.keys(p.attributes).sort()).toEqual(['COLOR_0', 'NORMAL', 'POSITION', 'TEXCOORD_0', '_TILE']);
      tris += json.accessors[p.indices]!.count / 3;
    }
    // 480,000 until step 84: round street corners are some 12,000 more, against 5 to 6 million drawn a frame.
    // 495,000 until step 299: a cornice on the walls that stand over their neighbours' roofs.
    // 500,000 until steps 345 and 347: pavements before the shops that stood on the kerb, and the kerbs along them.
    // 516,000 for Soho alone, until it and Seven Dials were one map (D-034).
    expect(tris).toBeLessThan(730_000);
    expect(bytes.byteLength).toBeLessThan(41 * 1024 * 1024);
  });
});

describe('the ceiling of a way through a building (GFX-MAP, step 45)', () => {
  it('is lit by what comes in at both ends: not the near black of a ledge\'s underside', () => {
    const prism = block();
    const ctx = new CityContext([prism], [street]);
    // A way 4 m wide through the middle of the block, front to back.
    const way = { outer: [[8, 0], [12, 0], [12, 12], [8, 12]] as [number, number][], holes: [] };
    ctx.archways = new Map([[prism.id, {
      inside: (q: readonly number[]) => q[0]! > 8 && q[0]! < 12,
      standing: [{ outer: [[0, 0], [8, 0], [8, 12], [0, 12]] as [number, number][], holes: [] }, { outer: [[12, 0], [20, 0], [20, 12], [12, 12]] as [number, number][], holes: [] }],
      ceiling: [way],
    }]]);
    const b = new MeshBuilder('t');
    emitBuildings([prism], ctx, () => b);
    const mesh = b.build();
    const dark = tileLayer('trim_dark');
    let found = 0;
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      const [x, y] = [mesh.positions[i * 3]!, mesh.positions[i * 3 + 1]!];
      // Facing down, over the way, at the height of the arch (3.45 m on this block).
      if (mesh.normals[i * 3 + 1]! > -0.9 || x < 7.99 || x > 12.01 || y < 3.2 || y > 3.7) continue;
      found++;
      expect(mesh.colors[i * 4]!, 'red of a ceiling corner').toBeGreaterThan(120);
      expect(mesh.tiles[i * 4]!, 'its tile').not.toBe(dark);
    }
    expect(found).toBeGreaterThanOrEqual(3);
  });
});

describe('a wall sunk in the building next door (GFX-MAP, step 87)', () => {
  type P2 = [number, number];
  const box = (id: number, x0: number, x1: number, y1: number): Prism => ({ ...block(), id, y1, outer: [[x0, 0], [x1, 0], [x1, 12], [x0, 12]] as P2[] });
  /** Triangles standing in the plane x = `at` (within 0.2 m), looking along x, that reach the ground (the ends of ledges do not). */
  const standing = (prisms: Prism[], at: number, way?: number): number => {
    const ctx = new CityContext(prisms, [street]);
    if (way !== undefined) ctx.archways = new Map([[way, { inside: () => true, standing: [], ceiling: [] }]]);
    const b = new MeshBuilder('t');
    // Only the lower one is drawn, among both.
    emitBuildings([prisms[0]!], ctx, () => b);
    const mesh = b.build();
    let n = 0;
    for (let i = 0; i < mesh.positions.length / 3; i++) if (Math.abs(mesh.positions[i * 3]! - at) < 0.2 && Math.abs(mesh.normals[i * 3]!) > 0.9 && mesh.positions[i * 3 + 1]! < 0.05) n++;
    return n;
  };
  it('is not drawn', () => {
    expect(standing([box(1, 0, 10, 9), box(2, 10, 30, 16)], 10)).toBe(0);
    expect(standing([box(1, 0, 10, 9), box(2, 6, 30, 16)], 10)).toBe(0);
  });
  it('is, where a gap would show it, or the building next door has a way through it', () => {
    expect(standing([box(1, 0, 10, 9), box(2, 10.1, 30, 16)], 10)).toBeGreaterThan(0);
    expect(standing([box(1, 0, 10, 9), box(2, 10, 30, 16)], 10, 2)).toBeGreaterThan(0);
  });
});

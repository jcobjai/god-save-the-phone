/**
 * Minimal binary glTF 2.0 writer: one node/mesh per input, one shared material, indexed.
 *   POSITION   float32 x3
 *   NORMAL     int8 x3, normalised (padded to 4 bytes)
 *   COLOR_0    uint8 x4, normalised, linear: tint x baked ambient occlusion
 *   TEXCOORD_0 int16 x2, fixed point (UV_UNITS per tile; tiles repeat)
 *   _TILE      uint8 x4: texture layer, per-building hash, flat-ground flag, window-grid flag
 * The small integer types need KHR_mesh_quantization, which Three's loader supports.
 */
import { UV_UNITS } from '../../src/map/tiles';

export interface GlbMesh {
  name: string;
  positions: Float32Array;
  normals: Float32Array;
  /** RGBA, 4 per vertex, linear colour space. */
  colors: Uint8Array;
  uvs: Int16Array;
  tiles: Uint8Array;
  indices: Uint32Array;
}

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const FLOAT = 5126;
const BYTE = 5120;
const UNSIGNED_BYTE = 5121;
const SHORT = 5122;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;
const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;

const pad4 = (n: number): number => (n + 3) & ~3;

export function writeGlb(meshes: readonly GlbMesh[], extras: Record<string, unknown> = {}): Uint8Array {
  const bufferViews: Record<string, unknown>[] = [];
  const accessors: Record<string, unknown>[] = [];
  const parts: Uint8Array[] = [];
  let byteLength = 0;

  const addView = (data: ArrayBufferView, target: number, byteStride?: number): number => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.byteLength, target, ...(byteStride ? { byteStride } : {}) });
    parts.push(bytes);
    const padded = pad4(bytes.byteLength);
    if (padded !== bytes.byteLength) parts.push(new Uint8Array(padded - bytes.byteLength));
    byteLength += padded;
    return bufferViews.length - 1;
  };
  const addAccessor = (a: Record<string, unknown>): number => accessors.push(a) - 1;

  const gltfMeshes: Record<string, unknown>[] = [];
  const nodes: Record<string, unknown>[] = [];

  for (const m of meshes) {
    const count = m.positions.length / 3;
    if (count === 0 || m.indices.length === 0) continue;

    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    const normals = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) {
        const v = m.positions[i * 3 + k]!;
        if (v < min[k]!) min[k] = v;
        if (v > max[k]!) max[k] = v;
        normals[i * 4 + k] = Math.round(m.normals[i * 3 + k]! * 127);
      }
    }
    const small = count <= 0xffff;
    const indices = small ? new Uint16Array(m.indices) : m.indices;

    const attributes = {
      POSITION: addAccessor({ bufferView: addView(m.positions, ARRAY_BUFFER), componentType: FLOAT, count, type: 'VEC3', min, max }),
      NORMAL: addAccessor({ bufferView: addView(normals, ARRAY_BUFFER, 4), componentType: BYTE, normalized: true, count, type: 'VEC3' }),
      COLOR_0: addAccessor({ bufferView: addView(m.colors, ARRAY_BUFFER), componentType: UNSIGNED_BYTE, normalized: true, count, type: 'VEC4' }),
      TEXCOORD_0: addAccessor({ bufferView: addView(m.uvs, ARRAY_BUFFER), componentType: SHORT, count, type: 'VEC2' }),
      _TILE: addAccessor({ bufferView: addView(m.tiles, ARRAY_BUFFER), componentType: UNSIGNED_BYTE, count, type: 'VEC4' }),
    };
    const idx = addAccessor({
      bufferView: addView(indices, ELEMENT_ARRAY_BUFFER),
      componentType: small ? UNSIGNED_SHORT : UNSIGNED_INT,
      count: indices.length,
      type: 'SCALAR',
    });
    gltfMeshes.push({ name: m.name, primitives: [{ attributes, indices: idx, material: 0, mode: 4 }] });
    nodes.push({ name: m.name, mesh: gltfMeshes.length - 1 });
  }

  const gltf = {
    asset: { version: '2.0', generator: 'phone-snatcher bake-map', extras },
    extensionsUsed: ['KHR_mesh_quantization'],
    extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ name: 'city', nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes: gltfMeshes,
    materials: [{ name: 'city', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }],
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };

  const jsonRaw = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonLen = pad4(jsonRaw.byteLength);
  const total = 12 + 8 + jsonLen + 8 + byteLength;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, GLB_MAGIC, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true);
  dv.setUint32(16, CHUNK_JSON, true);
  out.fill(0x20, 20, 20 + jsonLen); // JSON chunk is padded with spaces
  out.set(jsonRaw, 20);
  let off = 20 + jsonLen;
  dv.setUint32(off, byteLength, true);
  dv.setUint32(off + 4, CHUNK_BIN, true);
  off += 8;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}

export type V2 = readonly [number, number];

/** Which tile a surface uses, and the UV (in tiles) of each of its vertices. */
export interface Tex {
  layer: number;
  uv: readonly V2[];
  /** 0..1 per-building value, kept for night lighting. */
  hash?: number;
  /** Flat ground or roof: gets the gentler affine warp. */
  flat?: boolean;
  /** A grid of windows that light up individually at night (otherwise the whole glow mask lights). */
  windows?: boolean;
}

const NO_TEX: Tex = { layer: 0, uv: [[0, 0], [0, 0], [0, 0], [0, 0]] };

/** Indexed builder with flat normals, per-vertex colour and tile UVs. Coordinates are final world space. */
export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly nrm: number[] = [];
  private readonly col: number[] = [];
  private readonly uv: number[] = [];
  private readonly tile: number[] = [];
  private readonly idx: number[] = [];
  private readonly seen = new Map<string, number>();

  constructor(readonly name: string) {}

  get triangleCount(): number {
    return this.idx.length / 3;
  }

  private vertex(p: V3, n: V3, c: V3, uv: V2, tex: Tex): number {
    const color = c.map((v) => Math.round(Math.min(Math.max(v, 0), 1) * 255));
    const u = Math.round(uv[0] * UV_UNITS);
    const v = Math.round(uv[1] * UV_UNITS);
    if (Math.abs(u) > 32767 || Math.abs(v) > 32767) throw new Error(`${this.name}: UV out of 16-bit range (${uv[0]}, ${uv[1]})`);
    const hash = Math.round((tex.hash ?? 0) * 255);
    const key = `${p.join()}|${n.map((k) => Math.round(k * 127)).join()}|${color.join()}|${u},${v}|${tex.layer},${hash},${tex.flat ? 1 : 0}${tex.windows ? 1 : 0}`;
    const found = this.seen.get(key);
    if (found !== undefined) return found;
    const i = this.pos.length / 3;
    this.pos.push(...p);
    this.nrm.push(...n);
    this.col.push(...color, 255);
    this.uv.push(u, v);
    this.tile.push(tex.layer, hash, tex.flat ? 1 : 0, tex.windows ? 1 : 0);
    this.seen.set(key, i);
    return i;
  }

  /** Vertices are [x, y, z]; colours are linear [r, g, b] in 0..1. Front face is counter-clockwise. */
  addTri(a: V3, b: V3, c: V3, ca: V3, cb: V3 = ca, cc: V3 = ca, tex: Tex = NO_TEX): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return; // degenerate
    const n: V3 = [nx / len, ny / len, nz / len];
    this.idx.push(this.vertex(a, n, ca, tex.uv[0]!, tex), this.vertex(b, n, cb, tex.uv[1]!, tex), this.vertex(c, n, cc, tex.uv[2]!, tex));
  }

  addQuad(a: V3, b: V3, c: V3, d: V3, ca: V3, cb: V3 = ca, cc: V3 = ca, cd: V3 = ca, tex: Tex = NO_TEX): void {
    this.addTri(a, b, c, ca, cb, cc, tex);
    this.addTri(a, c, d, ca, cc, cd, { ...tex, uv: [tex.uv[0]!, tex.uv[2]!, tex.uv[3]!] });
  }

  build(): GlbMesh {
    return {
      name: this.name,
      positions: new Float32Array(this.pos),
      normals: new Float32Array(this.nrm),
      colors: new Uint8Array(this.col),
      uvs: new Int16Array(this.uv),
      tiles: new Uint8Array(this.tile),
      indices: new Uint32Array(this.idx),
    };
  }
}

export type V3 = readonly [number, number, number];

/** 0xRRGGBB sRGB -> linear [r, g, b], optionally scaled. */
export function srgbHex(hex: number, scale = 1): V3 {
  const f = (c: number): number => {
    const s = c / 255;
    return (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4) * scale;
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}

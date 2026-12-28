import * as THREE from 'three';
import { IRON, LONDON } from '../config';
import { hash01 } from '../map/geom2d';
import type { NavIron } from '../map/types';
import { wetStone } from './look';

const SIDES = 16;
/** How much of each picture's edge is left off, so that a neighbour's does not show in the small mipmaps. */
const RIM = 0.03;

/** Grey (0 to 1) and height of a casting at (x, y) of its picture, each 0 to 1. */
function casting(kind: number, x: number, y: number): [number, number] {
  const { w, d } = IRON.kinds[kind]!;
  const [u, v] = [x - 0.5, y - 0.5];
  if (kind === 0) {
    const r = Math.hypot(u, v);
    if (r > 0.45) return [0.5, 0.7];
    if (r > 0.425) return [0.08, 0];
    if (Math.abs(v) < 0.03 && Math.abs(Math.abs(u) - 0.33) < 0.035) return [0.05, 0];
    // Studs, short bars one way and the other by turns.
    const [i, j] = [Math.floor(x * 11), Math.floor(y * 11)];
    const [p, q] = [Math.abs((x * 11) % 1 - 0.5), Math.abs((y * 11) % 1 - 0.5)];
    const on = (i + j) % 2 ? p < 0.4 && q < 0.2 : p < 0.2 && q < 0.4;
    return on && r < 0.4 ? [0.62, 1] : [0.36, 0.45];
  }
  // Metres in from the nearest edge.
  const edge = Math.min((0.5 - Math.abs(u)) * w, (0.5 - Math.abs(v)) * d);
  if (kind === 1) {
    if (edge < 0.035) return [0.5, 0.8];
    // Bars across the way of the wheels, held by one down the middle.
    if (Math.abs(v) < 0.045) return [0.5, 0.8];
    return (x * 8) % 1 < 0.42 ? [0.55, 0.9] : [0.02, 0];
  }
  if (edge < 0.022) return [0.55, 0.8];
  if (edge < 0.032) return [0.08, 0];
  const lift = Math.abs(v) < 0.05 && Math.abs(Math.abs(u) - 0.36) < 0.03;
  if (lift) return [0.06, 0];
  if (kind === 3) return [1, 0.8];
  if (kind === 4) return [0.42, 0.6];
  // Two lids side by side, a raised lozenge pattern on both.
  if (Math.abs(u) * w < 0.006) return [0.08, 0];
  const [a, b] = [(((x * w + y * d) * 18) % 1) - 0.5, (((x * w - y * d) * 18 + 40) % 1) - 0.5];
  return Math.min(Math.abs(a), Math.abs(b)) < 0.13 ? [0.6, 1] : [0.38, 0.55];
}

/** GFX-MAP, step 98: the castings side by side in one sheet: colour (grey) and normals. */
export function castings(cell = 128): { map: Uint8Array; normal: Uint8Array; cell: number } {
  const n = IRON.kinds.length;
  const map = new Uint8Array(cell * cell * n * 4);
  const normal = new Uint8Array(cell * cell * n * 4);
  const up = new THREE.Vector3();
  for (let k = 0; k < n; k++)
    for (let y = 0; y < cell; y++)
      for (let x = 0; x < cell; x++) {
        const at = (i: number, j: number): [number, number] => casting(k, Math.min(0.999, Math.max(0, (i + 0.5) / cell)), Math.min(0.999, Math.max(0, (j + 0.5) / cell)));
        const o = (y * cell * n + k * cell + x) * 4;
        const wear = 0.9 + 0.2 * hash01(y * cell + x, k + 60);
        const g = Math.min(255, Math.round(at(x, y)[0] * 255 * wear));
        map.set([g, g, g, 255], o);
        up.set(at(x - 1, y)[1] - at(x + 1, y)[1], at(x, y - 1)[1] - at(x, y + 1)[1], 1.4).normalize();
        normal.set([128 + up.x * 127, 128 + up.y * 127, 128 + up.z * 127, 255], o);
      }
  return { map, normal, cell };
}

/** All of it as one: each piece flat, a hair over what it lies in; the manholes round. */
export function ironGeometry(iron: readonly NavIron[], ground: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const n = IRON.kinds.length;
  const shades = IRON.shades.map((c) => new THREE.Color(c));
  const worn = IRON.worn.map((c) => new THREE.Color(c));
  const stone = new THREE.Color(IRON.stone);
  iron.forEach(([x, z, h, kind], i) => {
    const { w, d } = IRON.kinds[kind]!;
    const [ax, az] = [Math.sin(h), -Math.cos(h)];
    const y = (kind < 2 ? LONDON.markingHeight : ground) + IRON.proud;
    const of = kind < 2 ? worn : shades;
    const c = kind === 3 ? stone : of[Math.floor(hash01(i, 3) * of.length)]!;
    const first = pos.length / 3;
    const corners = kind === 0 ? Array.from({ length: SIDES }, (_, k) => [Math.cos((k / SIDES) * Math.PI * 2) / 2, Math.sin((k / SIDES) * Math.PI * 2) / 2] as const) : ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const);
    for (const [u, v] of corners) {
      pos.push(x + ax * u * w - az * v * d, y, z + az * u * w + ax * v * d);
      uv.push((kind + 0.5 + u * (1 - RIM)) / n, 0.5 + v * (1 - RIM));
      col.push(c.r, c.g, c.b);
    }
    for (let k = 1; k + 1 < corners.length; k++) index.push(first, first + k + 1, first + k);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  return g;
}

/** The map's ironwork in one draw, wet as the ground round it is. */
export function ironMesh(iron: readonly NavIron[], ground: number): THREE.Mesh {
  const c = castings();
  const tex = (data: Uint8Array, srgb: boolean): THREE.DataTexture => {
    const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, c.cell * IRON.kinds.length, c.cell);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const material = wetStone(new THREE.MeshStandardMaterial({ map: tex(c.map, true), normalMap: tex(c.normal, false), vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false);
  material.customProgramCacheKey = () => 'iron';
  const mesh = new THREE.Mesh(ironGeometry(iron, ground), material);
  mesh.name = 'iron';
  mesh.receiveShadow = true;
  // All over the map: never out of the picture.
  mesh.frustumCulled = false;
  return mesh;
}

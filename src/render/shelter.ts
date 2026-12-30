import * as THREE from 'three';
import { GFX } from '../config';
import { foretold } from '../core/foretold';
import type { LocalRect } from '../map/projection';
import type { CollisionWall } from '../map/types';
import { inRing } from '../slice/over';

/**
 * GFX-MAP, step 303: rain does not fall under a house. A small picture of the map says how sheltered each place is, 0 to 1:
 * nothing at a passage's mouth, all of it `GFX.shelter.blown` m in. The ground's shader (`WET_GROUND` in `look.ts`) and
 * whatever splashes (`puddleAt`) read it.
 */
type Volume = Pick<CollisionWall, 'ring' | 'y0' | 'y1'>;

export const shelterUniforms = {
  uShelter: { value: null as THREE.Texture | null },
  /** Its corner (x, z) and one over its size (m); nought when there is none. */
  uShelterAt: { value: new THREE.Vector4(0, 0, 0, 0) },
};

/** For a fragment shader: `sheltered(p)`. */
export const SHELTER_GLSL = /* glsl */ `
uniform sampler2D uShelter;
uniform vec4 uShelterAt;
float sheltered(vec2 p) { return uShelterAt.z <= 0.0 ? 0.0 : texture(uShelter, (p - uShelterAt.xy) * uShelterAt.zw).r; }
`;

export interface ShelterField {
  data: Uint8Array;
  w: number;
  h: number;
  at(x: number, z: number): number;
}

/** `roofs` (step 526): rings with a roof over them that is no house's: the market hall. */
export function shelterField(walls: readonly Volume[], b: LocalRect, roofs: readonly (readonly number[])[] = []): ShelterField {
  const { cell, blown } = GFX.shelter;
  const [w, h] = [Math.ceil((b.maxX - b.minX) / cell), Math.ceil((b.maxZ - b.minZ) / cell)];
  const OVER = 1;
  const IN = 2;
  const kind = new Uint8Array(w * h);
  const box = (r: readonly number[]): [number, number, number, number] => {
    const q: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < r.length; i += 2) [q[0], q[1], q[2], q[3]] = [Math.min(q[0], r[i]!), Math.min(q[1], r[i + 1]!), Math.max(q[2], r[i]!), Math.max(q[3], r[i + 1]!)];
    return q;
  };
  const lay = (v: Volume, q: readonly number[], what: number): void => {
    for (let j = Math.max(0, Math.floor((q[1]! - b.minZ) / cell)); j < Math.min(h, (q[3]! - b.minZ) / cell); j++)
      for (let i = Math.max(0, Math.floor((q[0]! - b.minX) / cell)); i < Math.min(w, (q[2]! - b.minX) / cell); i++)
        if (inRing(v.ring, b.minX + (i + 0.5) * cell, b.minZ + (j + 0.5) * cell)) kind[j * w + i] = what;
  };
  const glass = roofs.map((o) => ({ ring: [...o], y0: GFX.over.from, y1: GFX.over.from }));
  const high = [...walls.filter((v) => v.y0 >= GFX.over.from && v.y0 <= GFX.over.to), ...glass].map((v) => ({ v, q: box(v.ring) }));
  for (const { v, q } of high) lay(v, q, OVER);
  for (const v of walls) {
    if (v.y0 > 1 || v.y1 < 2.5) continue;
    const q = box(v.ring);
    if (high.some((o) => o.q[0] < q[2] + blown && o.q[2] > q[0] - blown && o.q[1] < q[3] + blown && o.q[3] > q[1] - blown)) lay(v, q, IN);
  }
  // (The hall is one solid thing to the map, open arches and all.)
  for (const v of glass) lay(v, box(v.ring), OVER);
  const data = new Uint8Array(w * h);
  const R = Math.ceil(blown / cell);
  const under: number[] = [];
  for (let k = 0; k < kind.length; k++) if (kind[k] === OVER) under.push(k);
  for (const k of under) {
    const [i, j] = [k % w, Math.floor(k / w)];
    let near: number = blown;
    for (let y = Math.max(0, j - R); y <= Math.min(h - 1, j + R); y++)
      for (let x = Math.max(0, i - R); x <= Math.min(w - 1, i + R); x++) if (!kind[y * w + x]) near = Math.min(near, Math.max(0, Math.hypot(x - i, y - j) - 1) * cell);
    data[k] = Math.round((near / blown) * 255);
  }
  // Up to the walls beside it: the picture is read between its cells.
  for (const k of under) for (const o of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) if (kind[k + o] === IN) data[k + o] = Math.max(data[k + o]!, data[k]!);
  return sheltering({ data, w, h }, b);
}

/** Read as the shader does: between its cells. */
function sheltering({ data, w, h }: Pick<ShelterField, 'data' | 'w' | 'h'>, b: LocalRect): ShelterField {
  const { cell } = GFX.shelter;
  const at = (x: number, z: number): number => {
    const [fx, fz] = [(x - b.minX) / cell - 0.5, (z - b.minZ) / cell - 0.5];
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0;
    const [tx, tz] = [fx - i, fz - j];
    const v = (a: number, c: number): number => data[(j + c) * w + i + a]!;
    return ((v(0, 0) * (1 - tx) + v(1, 0) * tx) * (1 - tz) + (v(0, 1) * (1 - tx) + v(1, 1) * tx) * tz) / 255;
  };
  return { data, w, h, at };
}

let laid: ShelterField | null = null;

/** How sheltered (x, z) is on the map that is laid. */
export const shelterAt = (x: number, z: number): number => laid?.at(x, z) ?? 0;

/** Lays the map's own. */
export function layShelter(walls: readonly Volume[], b: LocalRect, roofs: readonly (readonly number[])[] = []): void {
  laid = sheltering(foretold('shelter', () => {
    const { data, w, h } = shelterField(walls, b, roofs);
    return { data, w, h };
  }), b);
  const t = new THREE.DataTexture(laid.data as Uint8Array<ArrayBuffer>, laid.w, laid.h, THREE.RedFormat);
  t.unpackAlignment = 1;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  shelterUniforms.uShelter.value?.dispose();
  shelterUniforms.uShelter.value = t;
  shelterUniforms.uShelterAt.value.set(b.minX, b.minZ, 1 / (laid.w * GFX.shelter.cell), 1 / (laid.h * GFX.shelter.cell));
}

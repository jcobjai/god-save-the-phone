import * as THREE from 'three';
import { TACTILE } from '../config';
import { heightOn } from '../map/drops';
import type { NavTactile } from '../map/types';
import { wetStone } from './look';

const lin = (hex: number): THREE.Color => new THREE.Color(hex);

/** GFX-MAP, step 83: one paver of blister paving, six flat-topped domes by six with a joint round it: its colour (grey) and its normals. */
export function paver(size = 96): { map: Uint8Array; normal: Uint8Array; size: number } {
  const pitch = size / 6;
  const height = (x: number, y: number): number => {
    const [px, py] = [((x % size) + size) % size, ((y % size) + size) % size];
    if (Math.min(px, py) < 1.5) return -0.6;
    const d = Math.hypot((px % pitch) - pitch / 2 + 0.5, (py % pitch) - pitch / 2 + 0.5) / pitch;
    return d < 0.2 ? 1 : d > 0.34 ? 0 : (0.34 - d) / 0.14;
  };
  const map = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const h = height(x, y);
      // Trodden clean on top, dirt between.
      const g = h < 0 ? 105 : 188 + h * 52;
      map.set([g, g, g, 255], i);
      const n = new THREE.Vector3(height(x - 1, y) - height(x + 1, y), height(x, y - 1) - height(x, y + 1), 1.6).normalize();
      normal.set([128 + n.x * 127, 128 + n.y * 127, 128 + n.z * 127, 255], i);
    }
  return { map, normal, size };
}

/** All the sheets as one: each flat on the pavement, its pavers square to the kerb. */
export function tactileGeometry(spots: readonly NavTactile[], ground: number): THREE.BufferGeometry {
  const n = spots.length * 4;
  const [pos, nor, uv, col] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2), new Float32Array(n * 3)];
  const index: number[] = [];
  const [red, buff] = [lin(TACTILE.red), lin(TACTILE.buff)];
  spots.forEach((s, k) => {
    // Along the kerb, and away from it.
    const [ax, az] = [Math.sin(s.h), -Math.cos(s.h)];
    const c = s.red ? red : buff;
    // On a dropped kerb it lies on the slope.
    const y = (x: number, z: number): number => (s.drop ? heightOn(s, x, z, ground) : ground);
    const [f, b] = [-0.5, 0.5].map((j) => y(s.x - az * j * TACTILE.depth, s.z + ax * j * TACTILE.depth)) as [number, number];
    const up = new THREE.Vector3((az * (b - f)) / TACTILE.depth, 1, (-ax * (b - f)) / TACTILE.depth).normalize();
    [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([i, j], q) => {
      const v = k * 4 + q;
      pos.set([s.x + ax * i! * s.w - az * j! * TACTILE.depth, (j! < 0 ? f : b) + TACTILE.proud, s.z + az * i! * s.w + ax * j! * TACTILE.depth], v * 3);
      nor.set([up.x, up.y, up.z], v * 3);
      uv.set([((i! + 0.5) * s.w) / TACTILE.paver, ((j! + 0.5) * TACTILE.depth) / TACTILE.paver], v * 2);
      col.set([c.r, c.g, c.b], v * 3);
    });
    index.push(...[0, 2, 1, 0, 3, 2].map((q) => k * 4 + q));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(index);
  return g;
}

/** Every crossing's blister paving, in one draw: wet as the slabs round it are. */
export function tactileMesh(spots: readonly NavTactile[], ground: number): THREE.Mesh {
  const p = paver();
  const tex = (data: Uint8Array, srgb: boolean): THREE.DataTexture => {
    const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, p.size, p.size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const material = wetStone(new THREE.MeshStandardMaterial({ map: tex(p.map, true), normalMap: tex(p.normal, false), vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), false);
  material.customProgramCacheKey = () => 'tactile';
  const mesh = new THREE.Mesh(tactileGeometry(spots, ground), material);
  mesh.name = 'tactile';
  mesh.receiveShadow = true;
  // All over the map: it is never out of the picture, and it is a few hundred faces.
  mesh.frustumCulled = false;
  return mesh;
}

import * as THREE from 'three';
import { GFX } from '../config';
import { type Pt } from '../map/geom2d';
import { tileLayer } from '../map/tiles';
import { type Tri, Lawns } from './grassLay';
import { applyLook } from './look';

const G = GFX.grass;

/** The lawns in the baked ground, as triangles seen from above, and how high they lie. */
export function lawnTriangles(city: THREE.Object3D): { tris: Tri[]; y: number } {
  const layer = tileLayer('gnd_grass');
  const tris: Tri[] = [];
  let y = 0;
  city.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const tile = g.getAttribute('aTile');
    if (!tile) return;
    const pos = g.getAttribute('position');
    for (let k = 0, n = g.index?.count ?? pos.count; k < n; k += 3) {
      const a = g.index?.getX(k) ?? k;
      // (Grass that is not flat on the ground is a tree's.)
      if (Math.round(tile.getX(a)) !== layer || tile.getZ(a) < 0.5) continue;
      const v = [a, g.index?.getX(k + 1) ?? k + 1, g.index?.getX(k + 2) ?? k + 2];
      tris.push(v.flatMap((i) => [pos.getX(i), pos.getZ(i)]) as unknown as Tri);
      y = pos.getY(a);
    }
  });
  return { tris, y };
}

/** One tuft: single triangles, 1 high, dark at the foot. */
function tuft(): THREE.InstancedBufferGeometry {
  const [pos, col, nor]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < G.blades; i++) {
    const a = (i / G.blades) * Math.PI * 2 + i * 0.7;
    const off = 0.35 + 0.5 * ((i * 0.618) % 1);
    const high = 0.62 + 0.38 * ((i * 0.382 + 0.4) % 1);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // x, z here are in blade widths at the foot and in heights at the tip: the shader knows them apart by y.
    pos.push(c * off * 5 - s, 0, s * off * 5 + c, c * off * 5 + s, 0, s * off * 5 - c, c * off * 0.55, high, s * off * 0.55);
    col.push(...Array<number>(6).fill(G.shade[0]), ...Array<number>(3).fill(G.shade[1]));
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/**
 * GFX-MAP, step 172: blades of grass round the camera, on the lawns of the map. Each takes the colour of the lawn at its
 * foot from the lawn's own shader, is as short as the distance makes it and at last not there, so nothing appears; it
 * stirs, and lies down under the bike's wheels. They leave no depth: the lamps' light laid over the lawn falls on them too.
 */
export class Grass {
  readonly root = new THREE.Group();
  readonly lawns: Lawns;
  private readonly slots: { mesh: THREE.Mesh; at: THREE.InstancedBufferAttribute; more: THREE.InstancedBufferAttribute; key: string; i: number; j: number }[] = [];
  private readonly held = new Map<string, number>();
  private readonly uniforms = { uBlow: { value: 0 }, uWheels: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) }, uFrom: { value: new THREE.Vector3() } };

  constructor(tris: readonly Tri[], not: readonly (readonly Pt[])[], private readonly y: number) {
    this.root.name = 'grass';
    this.lawns = new Lawns(tris, not);
    const material = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false }), { tiled: true });
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 aAt;
attribute vec3 aMore;
uniform float uBlow;
uniform vec4 uWheels;
uniform vec3 uFrom;`)
        .replace('#include <begin_vertex>', `
float away = length(uFrom - vec3(aAt.x, 0.0, aAt.y));
float tall = aAt.w * (1.0 - smoothstep(aMore.z * 0.72, aMore.z, away));
vec2 along = uWheels.zw - uWheels.xy;
vec2 toMe = aAt.xy - uWheels.xy;
float under = length(toMe - along * clamp(dot(toMe, along) / max(dot(along, along), 0.0001), 0.0, 1.0));
tall *= mix(0.22, 1.0, smoothstep(0.05, 0.26, under));
float cT = cos(aAt.z), sT = sin(aAt.z);
vec2 q = mat2(cT, sT, -sT, cT) * position.xz;
float wide = ${G.wide.toFixed(4)} * (1.0 + away * ${G.widen.toFixed(3)}) * step(0.0005, tall);
vec2 stir = vec2(sin(uBlow * 1.9 + aAt.x * 0.9 + aAt.y * 0.4 + aAt.z * 0.3), sin(uBlow * 1.4 + aAt.y * 0.8)) * ${G.stir.toFixed(2)};
vec3 transformed = vec3(aAt.x, position.y * tall, aAt.y);
transformed.xz += position.y > 0.0 ? (q + (aMore.xy + stir) * position.y) * tall : q * wide;`)
        // The lawn at its foot: that is what it is drawn as.
        .replace('vTileInfo = aTile;', `vTileInfo = vec4(${tileLayer('gnd_grass')}.0, 0.0, 1.0, 0.0);`)
        .replace('vGround = (modelMatrix * vec4(transformed, 1.0)).xz;', 'vGround = aAt.xy;');
      // Both sides of a blade are lit as the lawn is.
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    };
    material.customProgramCacheKey = () => `${key}-grass`;
    const one = tuft();
    for (let n = 0; n < G.slots; n++) {
      const g = new THREE.InstancedBufferGeometry();
      for (const name of ['position', 'color', 'normal']) g.setAttribute(name, one.getAttribute(name));
      const at = new THREE.InstancedBufferAttribute(new Float32Array(G.most * 4), 4);
      const more = new THREE.InstancedBufferAttribute(new Float32Array(G.most * 3), 3);
      g.setAttribute('aAt', at);
      g.setAttribute('aMore', more);
      g.instanceCount = 0;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), G.cell * 0.75);
      const mesh = new THREE.Mesh(g, material);
      mesh.position.y = y;
      mesh.receiveShadow = true;
      mesh.visible = false;
      // After all that is solid (they leave no depth), before the light that is laid over the ground.
      mesh.renderOrder = 1;
      this.root.add(mesh);
      this.slots.push({ mesh, at, more, key: '', i: 0, j: 0 });
    }
  }

  /** The camera, and the bike's two wheels on the ground (null: they are not on it). */
  update(cam: { x: number; y: number; z: number }, seconds: number, wheels: readonly [number, number, number, number] | null, on: boolean): void {
    this.root.visible = on && cam.y - this.y < G.reach;
    if (!this.root.visible) return;
    this.uniforms.uBlow.value = seconds % 1000;
    this.uniforms.uFrom.value.set(cam.x, cam.y - this.y, cam.z);
    if (wheels) this.uniforms.uWheels.value.set(...wheels);
    else this.uniforms.uWheels.value.setScalar(1e6);
    const near = (i: number, j: number): boolean => {
      const [dx, dz] = [Math.max(i * G.cell - cam.x, cam.x - (i + 1) * G.cell, 0), Math.max(j * G.cell - cam.z, cam.z - (j + 1) * G.cell, 0)];
      return dx * dx + dz * dz < G.reach * G.reach;
    };
    for (const s of this.slots) if (s.key && !near(s.i, s.j)) {
      this.held.delete(s.key);
      s.key = '';
      s.mesh.visible = false;
    }
    // A few squares a frame: what is new is as far off as a blade is seen, and has no height there yet.
    let left = this.held.size ? G.perFrame : G.slots;
    const R = Math.ceil(G.reach / G.cell);
    const [ci, cj] = [Math.floor(cam.x / G.cell), Math.floor(cam.z / G.cell)];
    for (let i = ci - R; i <= ci + R && left; i++)
      for (let j = cj - R; j <= cj + R && left; j++) {
        if (!this.lawns.has(i, j) || !near(i, j)) continue;
        const key = `${i},${j}`;
        if (this.held.has(key)) continue;
        const n = this.slots.findIndex((s) => !s.key);
        const s = this.slots[n];
        if (!s) return;
        const g = s.mesh.geometry as THREE.InstancedBufferGeometry;
        g.instanceCount = this.lawns.lay(i, j, s.at.array as Float32Array, s.more.array as Float32Array);
        s.at.needsUpdate = s.more.needsUpdate = true;
        g.boundingSphere!.center.set((i + 0.5) * G.cell, 0, (j + 0.5) * G.cell);
        Object.assign(s, { key, i, j });
        s.mesh.visible = g.instanceCount > 0;
        this.held.set(key, n);
        left--;
      }
  }
}

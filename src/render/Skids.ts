import * as THREE from 'three';
import { SKID as K } from '../config';
import { NOISE, applyLook } from './look';

interface Track {
  x: number;
  z: number;
  /** Its two edges where the last piece ended. */
  ends: readonly [number, number, number, number] | null;
  much: number;
  /** The frame it was last sliding in. */
  frame: number;
}

/** GFX-MAP, step 185: the marks sliding wheels leave: a strip for each, in pieces, the oldest used again. A frame costs only the pieces laid in it. */
export class Skids {
  readonly mesh: THREE.Mesh;
  /** Pieces laid so far. */
  laid = 0;
  private readonly pos = new THREE.BufferAttribute(new Float32Array(K.most * 12), 3).setUsage(THREE.DynamicDrawUsage);
  /** Across it (-1 to 1), how strong (below 0: on tar), when it was laid. */
  private readonly info = new THREE.BufferAttribute(new Float32Array(K.most * 12), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly now = { value: 0 };
  /** Tar where the water has been squeezed off it. */
  private readonly scrub = { value: new THREE.Color(K.scrub) };
  private readonly tracks = new Map<number, Track>();
  private frame = 0;
  private from = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('aSkid', this.info);
    const index: number[] = [];
    for (let i = 0; i < K.most; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setIndex(index);
    const m = applyLook(new THREE.MeshLambertMaterial({ color: 0x07080a, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const before = m.onBeforeCompile;
    const key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      s.uniforms.uNow = this.now;
      s.uniforms.uScrub = this.scrub;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aSkid;\nuniform float uNow;\nvarying vec4 vSkid;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float left = 1.0 - (uNow - aSkid.z) / ${K.life.toFixed(1)};
vSkid = vec4(aSkid.x, aSkid.y * smoothstep(0.0, ${K.fade.toFixed(2)}, left), position.xz);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;')
        .replace('#include <common>', `#include <common>\nvarying vec4 vSkid;\nuniform vec3 uScrub;\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
// Rubber on the tops of the stones, darker at the edges of the tread.
float grain = smoothstep(0.25, 0.7, gfxNoise(vSkid.zw * 95.0) * 0.6 + gfxNoise(vSkid.zw * 21.0) * 0.4);
bool tar = vSkid.y < 0.0;
if (tar) diffuseColor.rgb = uScrub;
diffuseColor.a = (tar ? ${(-K.tar).toFixed(2)} : ${K.dark.toFixed(2)}) * vSkid.y * (0.5 + 0.5 * grain) * (0.75 + 0.35 * abs(vSkid.x)) * smoothstep(1.0, 0.8, abs(vSkid.x));
if (diffuseColor.a < 0.004) discard;`);
    };
    m.customProgramCacheKey = () => `${key}-skid`;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.name = 'skids';
    // Before the street lamps' pools, which brighten it with the ground it is on.
    this.mesh.renderOrder = -2;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
  }

  begin(dt: number): void {
    this.now.value += dt;
    this.frame++;
    this.from = this.laid;
  }

  /** The wheel `key` slides over (x, y, z), `much` 0 to 1, `wide` m of tyre. Said every frame it does; a frame missed ends the mark. */
  wheel(key: number, x: number, y: number, z: number, much: number, wide: number = K.wide): void {
    let t = this.tracks.get(key);
    if (!t) this.tracks.set(key, (t = { x, z, ends: null, much: 0, frame: -9 }));
    const going = t.frame >= this.frame - 1;
    t.frame = this.frame;
    const [dx, dz] = [x - t.x, z - t.z];
    const d = Math.hypot(dx, dz);
    if (!going || d > K.jump) {
      Object.assign(t, { x, z, ends: null, much: 0 });
      return;
    }
    if (d < K.step) return;
    const [sx, sz] = [(-dz / d) * wide * 0.5, (dx / d) * wide * 0.5];
    const ends = [x - sx, z - sz, x + sx, z + sz] as const;
    const was = t.ends ?? ([t.x - sx, t.z - sz, t.x + sx, t.z + sz] as const);
    const v = (this.laid++ % K.most) * 4;
    [was, ends].forEach((e, i) => {
      for (const k of [0, 1]) {
        this.pos.setXYZ(v + i * 2 + k, e[k * 2]!, y + K.up, e[k * 2 + 1]!);
        this.info.setXYZ(v + i * 2 + k, k * 2 - 1, (i ? much : t.much) * (y < K.low ? -1 : 1), this.now.value);
      }
    });
    Object.assign(t, { x, z, ends, much });
  }

  end(): void {
    this.mesh.visible = this.laid > 0;
    this.mesh.geometry.setDrawRange(0, Math.min(this.laid, K.most) * 6);
    if (this.laid === this.from) return;
    for (const a of [this.pos, this.info]) {
      // Round the end of the ring: all of it.
      const [i, n] = [this.from % K.most, this.laid - this.from];
      if (i + n <= K.most) a.addUpdateRange(i * 12, n * 12);
      else a.clearUpdateRanges();
      a.needsUpdate = true;
    }
  }
}

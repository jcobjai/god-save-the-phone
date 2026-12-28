import * as THREE from 'three';
import { PUFFS } from '../config';
import { hash01 } from '../map/geom2d';
import { NOISE, applyLook } from './look';

/**
 * The cloud left behind by a puff or a cough. GFX-MAP, step 175: soft wisps that face the camera, torn by noise and lit as
 * a round thing is, each growing, rising and thinning away.
 */
export interface PuffStyle {
  most: number;
  each: number;
  apart: number;
  life: readonly [number, number];
  size: readonly [number, number];
  spread: number;
  rise: number;
  /** s until a wisp is at its thickest. */
  soon: number;
  thick: number;
  color: number;
  /** m/s it is blown out at, and wisps a second. */
  jet?: readonly [speed: number, rate: number];
  /** m/s the wind takes it along (x, z), more as it rises. */
  drift?: readonly [number, number];
}

export class PuffView {
  readonly mesh: THREE.InstancedMesh;
  /** Seconds each has been about (below 0: not yet), and how long it stays; 0: not in use. */
  private readonly age: Float32Array;
  private readonly life: Float32Array;
  private readonly at: THREE.Vector3[];
  private readonly way: THREE.Vector3[];
  /** How thick, which one it is, how far on in its life. */
  private readonly looks: THREE.InstancedBufferAttribute;
  private readonly m = new THREE.Matrix4();
  private next = 0;
  private owed = 0;

  constructor(private readonly style: PuffStyle = PUFFS) {
    this.age = new Float32Array(style.most);
    this.life = new Float32Array(style.most);
    this.at = Array.from({ length: style.most }, () => new THREE.Vector3());
    this.way = Array.from({ length: style.most }, () => new THREE.Vector3());
    this.looks = new THREE.InstancedBufferAttribute(new Float32Array(style.most * 3), 3);
    const material = applyLook(new THREE.MeshLambertMaterial({ color: this.style.color, transparent: true, depthWrite: false }));
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aPuff;\nvarying vec3 vPuff;\nvarying vec2 vAcross;')
        .replace('#include <project_vertex>', `
vPuff = aPuff;
vAcross = position.xy;
float turn = aPuff.y * 6.283 + aPuff.z * 0.7;
vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
mvPosition.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * instanceMatrix[0][0];
gl_Position = projectionMatrix * mvPosition;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vPuff;\nvarying vec2 vAcross;\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec2 wisp = vAcross * 2.1 + vPuff.y * 57.0;
float torn = gfxNoise(wisp + vPuff.z) * 0.6 + gfxNoise(wisp * 2.3 - vPuff.z * 1.3) * 0.3 + gfxNoise(wisp * 5.1) * 0.1;
float off = length(vAcross);
diffuseColor.a *= vPuff.x * smoothstep(1.0, 0.15, off + (torn - 0.35) * (0.7 + 0.5 * vPuff.z)) * smoothstep(1.0, 0.8, off);
if (diffuseColor.a < 0.004) discard;`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vec3(vAcross * 0.7, 0.45 + sqrt(max(0.0, 1.0 - off * off))));\nvec3 nonPerturbedNormal = normal;');
    };
    material.customProgramCacheKey = () => `${key}-puff`;
    const g = new THREE.PlaneGeometry(2, 2);
    g.setAttribute('aPuff', this.looks);
    this.mesh = new THREE.InstancedMesh(g, material, this.style.most);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.name = 'puffs';
  }

  /** A burst about a point: `n` breaths of it, one after another. */
  burst(x: number, y: number, z: number, n: number): void {
    for (let k = 0; k < n * this.style.each; k++) {
      const i = this.next++ % this.style.most;
      const r = (salt: number): number => hash01(this.next, salt) - 0.5;
      this.age[i] = -(k / this.style.each) * this.style.apart - 1e-3;
      this.life[i] = this.style.life[0] + (this.style.life[1] - this.style.life[0]) * (r(1) + 0.5);
      this.at[i]!.set(x + r(2) * 0.14, y + r(3) * 0.1, z + r(4) * 0.14);
      this.way[i]!.set(r(5) * this.style.spread, this.style.rise * (0.7 + 0.6 * (r(6) + 0.5)), r(7) * this.style.spread);
    }
  }

  /** Blown from a nozzle towards (dx, dz), for `dt` s. */
  jet(x: number, y: number, z: number, dx: number, dz: number, dt: number): void {
    const [speed, rate] = this.style.jet ?? [0, 0];
    for (this.owed += rate * dt; this.owed >= 1; this.owed--) {
      const i = this.next++ % this.style.most;
      const r = (salt: number): number => hash01(this.next, salt) - 0.5;
      this.age[i] = -r(8) * dt;
      this.life[i] = this.style.life[0] + (this.style.life[1] - this.style.life[0]) * (r(1) + 0.5);
      this.at[i]!.set(x, y, z);
      const s = speed * (0.75 + 0.5 * (r(2) + 0.5));
      const side = r(3) * speed * this.style.spread;
      this.way[i]!.set(dx * s - dz * side, r(4) * speed * this.style.spread + this.style.rise, dz * s + dx * side);
    }
  }

  update(dt: number): void {
    let n = 0;
    for (let i = 0; i < this.style.most; i++) {
      if (!this.life[i]) continue;
      const age = (this.age[i]! += dt);
      if (age < 0) continue;
      const t = age / this.life[i]!;
      if (t >= 1) {
        this.life[i] = 0;
        continue;
      }
      // Pushed out at first, then carried.
      this.at[i]!.addScaledVector(this.way[i]!, dt * (0.35 + 0.65 * Math.exp(-age * 2.2)));
      const wind = this.style.drift;
      if (wind) {
        const by = dt * (1 - Math.exp(-age * 1.2));
        this.at[i]!.x += wind[0] * by;
        this.at[i]!.z += wind[1] * by;
      }
      const size = this.style.size[0] + (this.style.size[1] - this.style.size[0]) * (1 - Math.exp(-age * 1.6));
      const thick = this.style.thick * Math.min(1, age / this.style.soon) * (1 - t) ** 1.4;
      this.looks.setXYZ(n, thick, (i * 0.618) % 1, t * 1.4);
      this.mesh.setMatrixAt(n++, this.m.makeScale(size, size, size).setPosition(this.at[i]!));
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.looks.needsUpdate = true;
  }
}

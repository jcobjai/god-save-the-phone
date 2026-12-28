import * as THREE from 'three';
import { EFFECTS, GFX } from '../config';
import { Rng } from '../core/rng';
import { coronaUniforms } from './Effects';
import { lampUniforms } from './lampMap';
import { lookUniforms, puddleAt } from './look';

/**
 * GFX-MAP, step 133: water off the wheels, on wet ground: a little at any speed, a sheet of it out of standing water (where
 * the ground's own shader has it, `puddleAt`). A drop is said once, as it leaves: where, how fast, when and for how long;
 * the shader works out where it has got to, so a frame costs only the drops let go in it.
 */
const S = GFX.spray;
const G = 9.8;

export interface Drop {
  p: [number, number, number];
  v: [number, number, number];
  /** On the spray's own clock (s). */
  born: number;
  life: number;
  size: number;
}
/** Where a drop is `t` s after it left: what the shader works out, for tests. */
export const dropAt = (d: Drop, t: number): [number, number, number] => [d.p[0] + d.v[0] * t, Math.max(0, d.p[1] + d.v[1] * t - 0.5 * G * t * t), d.p[2] + d.v[2] * t];

export class Spray {
  readonly points: THREE.Points;
  /** Let go so far. */
  thrown = 0;
  private readonly at = new THREE.BufferAttribute(new Float32Array(S.most * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly speed = new THREE.BufferAttribute(new Float32Array(S.most * 3), 3).setUsage(THREE.DynamicDrawUsage);
  /** Born, life, size. */
  private readonly info = new THREE.BufferAttribute(new Float32Array(S.most * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly time = { value: 0 };
  private readonly rng = new Rng(133);
  private dt = 0;
  private wet = 0;
  private x = 0;
  private z = 0;
  private last = -1;
  private before = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.at);
    g.setAttribute('aSpeed', this.speed);
    g.setAttribute('aDrop', this.info);
    const material = new THREE.ShaderMaterial({
      uniforms: { uNow: this.time, uSkyTint: lookUniforms.uSkyTint, uPixels: coronaUniforms.uPixels, uLamps: coronaUniforms.uLamps, uTail: { value: new THREE.Color(EFFECTS.colors.tail) }, uFogFar: coronaUniforms.uFogFar, ...lampUniforms },
      vertexShader: /* glsl */ `
        attribute vec3 aSpeed;
        attribute vec3 aDrop;
        uniform float uNow;
        uniform float uPixels;
        uniform vec3 uSkyTint;
        uniform float uLamps;
        uniform vec3 uTail;
        uniform sampler2D uLampMap;
        uniform vec4 uLampBox;
        uniform float uLampOn;
        varying vec4 vDrop;
        void main() {
          float t = uNow - aDrop.x;
          float k = t / aDrop.y;
          vec3 p = position + aSpeed * t;
          p.y = max(0.02, p.y - ${(G / 2).toFixed(2)} * t * t);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
          bool on = k >= 0.0 && k < 1.0;
          gl_PointSize = on ? min(aDrop.z * (0.5 + 1.5 * k) * uPixels / max(d, 0.1), ${S.pixels.toFixed(1)}) : 0.0;
          vec3 lamps = uLampOn > 0.001 ? texture2D(uLampMap, (p.xz - uLampBox.xy) * uLampBox.zw).rgb * uLampOn * ${S.lamp.toFixed(3)} : vec3(0.0);
          vDrop = vec4(uSkyTint * ${S.sky.toFixed(2)} + lamps + uTail * (uLamps * ${S.tail.toFixed(2)} * max(0.0, 1.0 - k)), on ? ${S.alpha.toFixed(2)} * (1.0 - k) * smoothstep(0.8, 2.5, d) : 0.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vDrop;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = vDrop.a * (1.0 - smoothstep(0.15, 1.0, r));
          if (a < 0.004) discard;
          gl_FragColor = vec4(vDrop.rgb, a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(g, material);
    this.points.name = 'spray';
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
  }

  /** `wet`: how wet the ground is, 0 to 1; seen from (x, z). */
  begin(dt: number, wet: number, x: number, z: number): void {
    this.time.value += dt;
    this.dt = dt;
    this.wet = wet;
    this.x = x;
    this.z = z;
    this.before = this.thrown;
  }

  /** A wheel on the ground at (x, y, z), going `speed` m/s the way of `heading`; `road` 1 on the carriageway, 0 on slabs; `heavy`: how many times what a bicycle's throws. */
  wheel(x: number, y: number, z: number, heading: number, speed: number, road: number, heavy = 1): void {
    if (this.wet <= 0.02 || speed < S.from || Math.hypot(x - this.x, z - this.z) > S.reach) return;
    const fast = Math.min(1, (speed - S.from) / (S.full - S.from));
    const water = S.damp + (1 - S.damp) * puddleAt(x, z, road);
    const want = S.rate * fast * water * this.wet * heavy * this.dt;
    const r = this.rng;
    const [fx, fz] = [Math.sin(heading), -Math.cos(heading)];
    for (let n = Math.floor(want) + (r.next() < want % 1 ? 1 : 0); n > 0; n--) {
      const i = this.thrown++ % S.most;
      const side = r.range(-1, 1);
      const along = speed * r.range(0.35, 0.92);
      const out = side * S.side * (0.4 + water);
      this.at.setXYZ(i, x + r.range(-0.05, 0.05), y + 0.05, z + r.range(-0.05, 0.05));
      this.speed.setXYZ(i, fx * along - fz * out, r.range(0.35, 1) * S.up * (0.5 + 0.5 * fast) * (0.6 + 0.4 * water), fz * along + fx * out);
      this.info.setXYZ(i, this.time.value, r.range(S.life[0], S.life[1]), r.range(S.size[0], S.size[1]) * Math.sqrt(heavy));
      this.last = this.time.value;
    }
  }

  end(): void {
    this.points.visible = this.last >= 0 && this.time.value - this.last < S.life[1];
    if (this.thrown === this.before) return;
    for (const a of [this.at, this.speed, this.info]) a.needsUpdate = true;
  }

  drop(i: number): Drop {
    const [p, v, q] = [this.at, this.speed, this.info];
    return { p: [p.getX(i), p.getY(i), p.getZ(i)], v: [v.getX(i), v.getY(i), v.getZ(i)], born: q.getX(i), life: q.getY(i), size: q.getZ(i) };
  }
}

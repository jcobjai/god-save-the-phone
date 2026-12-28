import * as THREE from 'three';
import { FLUNG as F } from '../config';
import { Rng } from '../core/rng';
import type { SurfaceKind } from '../sim/impacts';
import { coronaUniforms } from './Effects';
import { lampUniforms } from './lampMap';
import { lookUniforms } from './look';

const G = 9.8;
export interface Piece {
  p: [number, number, number];
  v: [number, number, number];
  ground: number;
  life: number;
  hot: boolean;
}
/** Where a piece is `t` s after it left: one bounce, then it lies there. What the shader works out, for tests. */
export function flungAt({ p, v, ground }: Piece, t: number): [number, number, number] {
  const h = p[1] - ground;
  const land = (v[1] + Math.sqrt(v[1] * v[1] + 2 * G * h)) / G;
  const after = Math.max(0, t - land);
  const up = (G * land - v[1]) * F.bounce;
  const y = after > 0 ? Math.max(0, up * after - (G / 2) * after * after) : h + v[1] * t - (G / 2) * t * t;
  const run = Math.min(t, land) + Math.min(after, (2 * up) / G) * F.drag;
  return [p[0] + v[0] * run, ground + Math.max(0, y), p[2] + v[2] * run];
}

/** GFX-MAP, step 186: sparks, and chips of what was hit. Each is said once, as it leaves; the shader works out the rest. */
export class Flung {
  readonly mesh: THREE.Mesh;
  thrown = 0;
  private readonly at = this.attr(4);
  private readonly way = this.attr(4);
  /** Colour, and its size: below 0 a spark. */
  private readonly look = this.attr(4);
  private readonly now = { value: 0 };
  private readonly rng = new Rng(186);
  private readonly c = new THREE.Color();
  /** How many had been thrown when they were last sent to be drawn. */
  private sent = 0;
  private until = -1;
  private owed = 0;
  private dug = 0;

  private attr(n: number): THREE.InstancedBufferAttribute {
    return new THREE.InstancedBufferAttribute(new Float32Array(F.most * n), n).setUsage(THREE.DynamicDrawUsage);
  }

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    // Where from and when; which way and for how long; the ground is packed with the life.
    g.setAttribute('aAt', this.at);
    g.setAttribute('aWay', this.way);
    g.setAttribute('aLook', this.look);
    this.ground = this.attr(1);
    g.setAttribute('aGround', this.ground);
    g.instanceCount = 0;
    const n = (v: number): string => v.toFixed(4);
    const material = new THREE.ShaderMaterial({
      uniforms: { uNow: this.now, uSkyTint: lookUniforms.uSkyTint, uLamps: coronaUniforms.uLamps, ...lampUniforms },
      vertexShader: /* glsl */ `
        attribute vec4 aAt;
        attribute vec4 aWay;
        attribute vec4 aLook;
        attribute float aGround;
        uniform float uNow;
        uniform vec3 uSkyTint;
        uniform float uLamps;
        uniform sampler2D uLampMap;
        uniform vec4 uLampBox;
        uniform float uLampOn;
        varying vec4 vFlung;
        varying vec3 vAcross;
        vec3 flung(float t) {
          float h = aAt.y - aGround;
          float land = (aWay.y + sqrt(aWay.y * aWay.y + ${n(2 * G)} * h)) / ${n(G)};
          float after = max(0.0, t - land);
          float up = (${n(G)} * land - aWay.y) * ${n(F.bounce)};
          float y = after > 0.0 ? max(0.0, up * after - ${n(G / 2)} * after * after) : h + aWay.y * t - ${n(G / 2)} * t * t;
          float run = min(t, land) + min(after, 2.0 * up / ${n(G)}) * ${n(F.drag)};
          return vec3(aAt.x + aWay.x * run, aGround + max(0.0, y) + 0.012, aAt.z + aWay.z * run);
        }
        void main() {
          float t = uNow - aAt.w;
          float k = t / aWay.w;
          bool on = k >= 0.0 && k < 1.0;
          bool hot = aLook.w < 0.0;
          vec3 p = flung(max(t, 0.0));
          vec4 a = viewMatrix * vec4(p, 1.0);
          vec2 along = vec2(0.0, 1.0);
          float size = abs(aLook.w);
          vec2 shape;
          if (hot) {
            vec4 b = viewMatrix * vec4(flung(max(t - ${n(F.spark.trail)}, 0.0)), 1.0);
            vec2 d = a.xy - b.xy;
            float len = length(d);
            along = len > 0.0001 ? d / len : along;
            // Never thinner than a pixel or so, or it is not there.
            float thin = max(size * (1.0 - 0.6 * k), -a.z * 0.0011);
            shape = vec2(thin, thin + len * 0.6);
            vFlung = vec4(aLook.rgb * ${n(F.spark.bright)} * (0.35 + 0.65 * uLamps) * vec3(1.0, 1.0 - 0.5 * k, 1.0 - 0.8 * k), 1.0 - k * k);
          } else {
            float spin = aAt.w * 91.0 + aAt.x * 13.0 + length(p.xz - aAt.xz) * 9.0;
            along = vec2(sin(spin), cos(spin));
            shape = size * vec2(1.0, 0.35 + 0.65 * abs(cos(spin * 1.7)));
            vec3 lamps = uLampOn > 0.001 ? texture2D(uLampMap, (p.xz - uLampBox.xy) * uLampBox.zw).rgb * uLampOn * 0.09 : vec3(0.0);
            vFlung = vec4(aLook.rgb * (uSkyTint * (1.0 + 0.7 * abs(sin(spin * 1.3))) + vec3(0.07, 0.08, 0.11) * uLamps + lamps), 1.0 - smoothstep(0.75, 1.0, k));
          }
          vAcross = vec3(position.xy, hot ? 2.0 : fract(aAt.x * 37.0 + aAt.z * 91.0));
          vec2 q = position.x * shape.x * vec2(along.y, -along.x) + position.y * shape.y * along;
          a.xy += q;
          gl_Position = on ? projectionMatrix * a : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vFlung;
        varying vec3 vAcross;
        void main() {
          // A splinter, no two alike: narrower one way, and leaning.
          float high = vAcross.y * 0.5 + 0.5;
          if (vAcross.z < 1.5 && abs(vAcross.x - (vAcross.z - 0.5) * 1.6 * high) > 1.0 - (0.45 + 0.55 * fract(vAcross.z * 7.0)) * high) discard;
          float a = vFlung.a * (vAcross.z > 1.5 ? (1.0 - vAcross.x * vAcross.x) * smoothstep(-1.0, 0.6, vAcross.y) : 1.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vFlung.rgb, a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.name = 'flung';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  private readonly ground: THREE.InstancedBufferAttribute;

  begin(dt: number): void {
    this.now.value += dt;
  }

  private throw(x: number, y: number, z: number, fx: number, fz: number, ground: number, hot: boolean, colors: readonly number[]): void {
    const r = this.rng;
    const i = this.thrown++ % F.most;
    const S = hot ? F.spark : F.chip;
    // Back from what was hit, to either side, and up.
    const turn = r.range(-1.5, 1.5);
    const speed = r.range(S.speed[0], S.speed[1]);
    const [bx, bz] = [-fx * Math.cos(turn) - fz * Math.sin(turn), -fz * Math.cos(turn) + fx * Math.sin(turn)];
    const rise = r.range(-0.15, 0.75);
    const life = r.range(S.life[0], S.life[1]);
    this.at.setXYZW(i, x + r.range(-0.12, 0.12), y + r.range(-0.15, 0.15), z + r.range(-0.12, 0.12), this.now.value);
    this.way.setXYZW(i, bx * speed, rise * speed, bz * speed, life);
    this.ground.setX(i, ground);
    if (hot) this.look.setXYZW(i, ...F.spark.color, -F.spark.size);
    else {
      this.c.set(colors[Math.floor(r.next() * colors.length)] ?? 0xffffff);
      this.look.setXYZW(i, this.c.r, this.c.g, this.c.b, r.range(F.chip.size[0], F.chip.size[1]) / 2);
    }
    this.until = Math.max(this.until, this.now.value + life);
  }

  /** `surface` hit at (x, y, z) going (fx, fz) at `speed`, on ground at `ground`. Gives how many wisps of dust, and whether it sparked. */
  hit(surface: SurfaceKind | 'rider', heavy: boolean, x: number, y: number, z: number, vx: number, vz: number, ground: number): { dust: number; sparks: number } {
    const [sparks, chips, colors, dust] = F.by[surface] ?? F.by.default!;
    const share = heavy ? 1 : F.light;
    const d = Math.hypot(vx, vz) || 1;
    const count = (n: number): number => Math.round(n * share);
    for (let k = count(sparks); k > 0; k--) this.throw(x, y, z, vx / d, vz / d, ground, true, colors);
    for (let k = count(chips); k > 0; k--) this.throw(x, y, z, vx / d, vz / d, ground, false, colors);
    return { dust: count(dust), sparks: count(sparks) };
  }

  /** Along a wall, every frame it goes on. */
  scrape(x: number, y: number, z: number, fx: number, fz: number, ground: number, dt: number): void {
    for (this.owed += F.scrape.chips * dt; this.owed >= 1; this.owed--) this.throw(x, y, z, fx, fz, ground, false, F.by.wall![2]);
  }

  /** Step 196: a wheel going (fx, fz) over soft ground at (x, y, z), every frame it does; `slide`: 0 rolling, 1 sideways. */
  turf(x: number, y: number, z: number, fx: number, fz: number, speed: number, slide: number, dt: number, colors: readonly number[]): void {
    const T = F.turf;
    this.dug += Math.max(0, speed - T.from) * T.rate * (1 + (T.slide - 1) * slide) * dt;
    const r = this.rng;
    for (; this.dug >= 1; this.dug--) {
      const i = this.thrown++ % F.most;
      const [along, out, life] = [speed * r.range(...T.after), r.range(-T.out, T.out), r.range(...T.life)];
      this.at.setXYZW(i, x + r.range(-0.05, 0.05), y + 0.08, z + r.range(-0.05, 0.05), this.now.value);
      this.way.setXYZW(i, fx * along - fz * out, r.range(...T.up), fz * along + fx * out, life);
      this.ground.setX(i, y);
      this.c.set(colors[Math.floor(r.next() * colors.length)]!);
      this.look.setXYZW(i, this.c.r, this.c.g, this.c.b, r.range(...T.size) / 2);
      this.until = Math.max(this.until, this.now.value + life);
    }
  }

  end(): void {
    this.mesh.visible = this.now.value < this.until;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.min(this.thrown, F.most);
    if (this.thrown === this.sent) return;
    this.sent = this.thrown;
    for (const a of [this.at, this.way, this.look, this.ground]) a.needsUpdate = true;
  }

  all(): Piece[] {
    return Array.from({ length: Math.min(this.thrown, F.most) }, (_, i) => ({
      p: [this.at.getX(i), this.at.getY(i), this.at.getZ(i)],
      v: [this.way.getX(i), this.way.getY(i), this.way.getZ(i)],
      ground: this.ground.getX(i),
      life: this.way.getW(i),
      hot: this.look.getW(i) < 0,
    }));
  }
}

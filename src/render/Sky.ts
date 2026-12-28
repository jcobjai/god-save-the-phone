import * as THREE from 'three';
import { SKY } from '../config';
import { Rng } from '../core/rng';
import { MOON_GLSL } from './moon';
import { flightAt, PLANES_GLSL } from './planes';

const C = SKY.clouds;
const f2 = (v: number): string => v.toFixed(3);

/** Step 224: heaped cloud, how thick it is at each place (0 to 255). Round heaps on round heaps, and it meets itself at its edges. Original, made at load. */
export function cloudField(): Uint8Array {
  const n = SKY.cloudSize;
  const rng = new Rng(0xc10d);
  const out = new Float32Array(n * n);
  for (const [cells, amp] of C.heaps) {
    const [px, py] = [0, 1].map(() => Float32Array.from({ length: cells * cells }, () => rng.next())) as [Float32Array, Float32Array];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [fx, fy] = [(x / n) * cells, (y / n) * cells];
        const [i, j] = [Math.floor(fx), Math.floor(fy)];
        let near = 9;
        for (let b = j - 1; b <= j + 1; b++)
          for (let a = i - 1; a <= i + 1; a++) {
            const k = ((b + cells) % cells) * cells + ((a + cells) % cells);
            const [dx, dy] = [a + px[k]! - fx, b + py[k]! - fy];
            near = Math.min(near, dx * dx + dy * dy);
          }
        out[y * n + x]! += (1 - Math.min(1, near)) * amp;
      }
  }
  let [lo, hi] = [Infinity, -Infinity];
  for (const v of out) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
  return Uint8Array.from(out, (v) => Math.round(((v - lo) / (hi - lo)) ** C.open * 255));
}

function cloudTexture(field: Uint8Array): THREE.DataTexture {
  const n = SKY.cloudSize;
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) data.set([field[i]!, field[i]!, field[i]!, 255], i * 4);
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** How lit a cloud is where it is `n` thick and `toward` thick a little nearer the sun: in words GLSL and the tests both read. */
export const CLOUD_LIT = `clamp(0.62 + (n - toward) * ${f2(C.relief)} - smoothstep(${f2(C.from)}, 1.0, n) * ${f2(C.belly)}, 0.0, 1.0)`;

/** What is left of the sun's light with this much of it clear, on an hour that is `day` its own (0: none of this). */
export const sunLeft = (out: number, day: number): number => 1 - SKY.sun.shade * (1 - out) * day;

/** Overcast dome that follows the camera: haze at the horizon, drifting cloud above, drawn before everything. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly field = cloudField();
  private out = -1;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uClouds: { value: cloudTexture(this.field) },
        uHigh: { value: Array.from({ length: SKY.planes.high.count }, () => new THREE.Vector4()) },
        uLow: { value: Array.from({ length: SKY.planes.low.count }, () => new THREE.Vector4()) },
        uClock: { value: 0 },
        uHorizon: { value: new THREE.Color() },
        uZenith: { value: new THREE.Color() },
        uCloud: { value: new THREE.Color() },
        uShift: { value: new THREE.Vector2(...SKY.start) },
        /** How much of the sun there is to see: none by night, nor in the old picture. */
        uSunUp: { value: 0 },
        uNight: { value: 0 },
        /** Towards the light the street has: the sun by day, the moon's side by night. */
        uSun: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color(1, 1, 1) },
        uMoon: { value: new THREE.Vector3(...SKY.moon.dir).normalize() },
        uMoonColor: { value: new THREE.Color(SKY.moon.color) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uClouds;
        uniform vec3 uHorizon;
        uniform vec3 uZenith;
        uniform vec3 uCloud;
        uniform vec2 uShift;
        uniform float uNight;
        uniform vec3 uMoon;
        uniform vec3 uSun;
        uniform vec3 uSunColor;
        uniform float uSunUp;
        uniform vec3 uMoonColor;
        varying vec3 vDir;
        ${PLANES_GLSL}
        ${MOON_GLSL}
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float thick(vec2 p) {
          vec2 bent = p + (texture2D(uClouds, p * 0.05 + uShift.yx).rg - 0.5) * ${f2(C.bend)};
          return texture2D(uClouds, bent * ${f2(C.scale)} + uShift).r * 0.66 + texture2D(uClouds, bent * ${f2(C.scale * 2.7)} + uShift * 1.7).r * 0.24 + texture2D(uClouds, p * ${f2(C.scale * 7.3)} + uShift * 2.6).r * 0.1;
        }
        void main() {
          vec3 d = normalize(vDir);
          float up = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uZenith, smoothstep(0.02, 0.55, up));
          vec2 p = d.xz / (up + 0.18);
          float n = thick(p);
          float cover = smoothstep(${f2(C.from)}, ${f2(C.full)}, n) * smoothstep(0.03, 0.3, up);
          if (uNight > 0.0) {
            // A few stars, each somewhere in its own cell of the dome, none near the horizon's glow.
            vec2 sp = d.xz / (up + 0.4) * ${SKY.stars.grid.toFixed(1)};
            vec2 cell = floor(sp);
            vec2 at = fract(sp) - 0.5 - (vec2(hash(cell + 1.7), hash(cell + 9.2)) - 0.5) * 0.7;
            float star = step(${(1 - SKY.stars.share).toFixed(3)}, hash(cell)) * smoothstep(${SKY.stars.size.toFixed(3)}, 0.0, length(at)) * (0.35 + 0.65 * hash(cell + 3.1));
            float md = distance(d, uMoon);
            c += vec3(0.86, 0.92, 1.0) * star * step(${SKY.moon.size.toFixed(4)}, md) * ${SKY.stars.bright.toFixed(2)} * uNight * (1.0 - cover) * smoothstep(0.1, 0.4, up);
            // The moon, and the air it lights round it.
            vec3 across = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0)));
            vec2 on = vec2(dot(d, across), dot(d, cross(across, uMoon))) / ${SKY.moon.size.toFixed(4)};
            vec2 ragged = (vec2(textureLod(uClouds, on * 0.21 + 0.3, 0.0).r, textureLod(uClouds, on.yx * 0.23 + 0.7, 0.0).r) - 0.5) * ${f2(SKY.moon.ragged)};
            float disc = md < ${SKY.moon.size.toFixed(4)} ? moonFace(on, ragged) : 0.0;
            float halo = exp(-md * md / ${(SKY.moon.halo * SKY.moon.halo).toFixed(4)});
            c += uMoonColor * smoothstep(${f2(SKY.moon.rise[0])}, ${f2(SKY.moon.rise[1])}, uNight) * (disc * ${SKY.moon.bright.toFixed(2)} * (1.0 - cover * 0.8) + halo * ${SKY.moon.glow.toFixed(2)});
          }
          // Step 225: the sun itself, behind them.
          c += uSunColor * smoothstep(${f2(SKY.sun.size)}, ${f2(SKY.sun.size * 0.8)}, distance(d, uSun)) * ${f2(SKY.sun.bright)} * uSunUp;
          // Step 224: the side to the sun is lit, the thick of it is grey underneath, and a thin edge near the sun shines.
          vec2 sunAt = uSun.xz / (max(uSun.y, 0.0) + 0.18) - p;
          float toward = thick(p + sunAt / max(length(sunAt), 0.001) * ${f2(C.reach)});
          float lit = ${CLOUD_LIT};
          vec3 body = mix(mix(uZenith, uHorizon, 0.45) * ${f2(C.under)}, uCloud * ${f2(C.top)}, lit);
          float near = max(dot(d, uSun), 0.0);
          body += uSunColor * pow(near, 14.0) * (1.0 - smoothstep(${f2(C.from)}, 0.8, n)) * ${f2(C.lining)} * (1.0 - uNight);
          // Step 479: aeroplanes, the high ones' lines over the blue and behind the cloud, the low ones before it.
          vec2 q = d.xz / max(d.y, 0.05);
          float seen = smoothstep(0.2, 0.42, up);
          c = trails(c, q, seen, uCloud * ${f2(C.top)}, 1.0 - uNight);
          c = mix(c, body, cover);
          c = jets(c, q, seen, mix(uZenith, uHorizon, 0.5) * 0.62, 1.0 - uNight);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY.radius, 16, 10), this.material);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'sky';
  }

  setColors(horizon: THREE.Color, zenith: THREE.Color, cloud: THREE.Color): void {
    (this.material.uniforms.uHorizon!.value as THREE.Color).copy(horizon);
    (this.material.uniforms.uZenith!.value as THREE.Color).copy(zenith);
    (this.material.uniforms.uCloud!.value as THREE.Color).copy(cloud);
  }

  /** Which way the street's light comes from (unit), and its colour. */
  setSun(dir: THREE.Vector3, color?: THREE.Color, up = 0): void {
    this.material.uniforms.uSunUp!.value = up;
    (this.material.uniforms.uSun!.value as THREE.Vector3).copy(dir);
    if (color) (this.material.uniforms.uSunColor!.value as THREE.Color).copy(color);
  }

  /** Step 225: how clear of cloud the sun is (0 to 1), as eyes take it: over a few seconds. */
  sunOut(): number {
    return this.out < 0 ? (this.out = this.clear()) : this.out;
  }

  /** The shader's own `thick` and `cover`, worked out here for that one place. */
  private clear(): number {
    const { x, y, z } = this.material.uniforms.uSun!.value as THREE.Vector3;
    const s = this.material.uniforms.uShift!.value as THREE.Vector2;
    const h = Math.max(y, 0) + 0.18;
    const [px, py] = [x / h, z / h];
    const pull = (this.thickAt(px * 0.05 + s.y, py * 0.05 + s.x) - 0.5) * C.bend;
    const [bx, by] = [px + pull, py + pull];
    const n = this.thickAt(bx * C.scale + s.x, by * C.scale + s.y) * 0.66 + this.thickAt(bx * C.scale * 2.7 + s.x * 1.7, by * C.scale * 2.7 + s.y * 1.7) * 0.24 + this.thickAt(px * C.scale * 7.3 + s.x * 2.6, py * C.scale * 7.3 + s.y * 2.6) * 0.1;
    return 1 - THREE.MathUtils.smoothstep(n, C.from - SKY.sun.soft, C.full + SKY.sun.soft);
  }

  private thickAt(u: number, v: number): number {
    const n = SKY.cloudSize;
    const [fx, fy] = [u * n - 0.5, v * n - 0.5];
    const [i, j] = [Math.floor(fx), Math.floor(fy)];
    const [tx, ty] = [fx - i, fy - j];
    const g = (a: number, b: number): number => this.field[(((b % n) + n) % n) * n + (((a % n) + n) % n)]!;
    return ((g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - ty) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * ty) / 255;
  }

  /** How much of the night sky shows: 0 by day, 1 with the lamps full on. */
  setNight(amount: number): void {
    this.material.uniforms.uNight!.value = Math.max(0, Math.min(1, amount));
  }

  update(camera: THREE.Vector3, frameDt: number): void {
    this.mesh.position.copy(camera);
    const u = this.material.uniforms;
    const time = (u.uClock!.value += frameDt) as number;
    for (const [kind, to] of [['high', u.uHigh!.value], ['low', u.uLow!.value]] as [('high' | 'low'), THREE.Vector4[]][])
      for (const [i, v] of to.entries()) {
        const f = flightAt(kind, i, time);
        v.set(f.x, f.z, f.dx, f.dz);
      }
    const s = this.material.uniforms.uShift!.value as THREE.Vector2;
    // Not wrapped at 1: the finer clouds go by at other rates, and would jump.
    s.x += SKY.drift.x * frameDt;
    s.y += SKY.drift.y * frameDt;
    this.out = this.sunOut() + (this.clear() - this.sunOut()) * (1 - Math.exp(-frameDt / SKY.sun.ease));
  }
}

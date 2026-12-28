import * as THREE from 'three';
import { GFX } from '../config';

/**
 * GFX-MAP, step 134: standing water moves. Its slope at a place bends what the wet ground shows of the street
 * (`WET_GROUND` in `look.ts`): a breeze over all of it, and rings where a wheel or a foot has just been.
 */
const R = GFX.wet.ring;
const n = (v: number): string => v.toFixed(3);

export const waterUniforms = {
  /** The water's own clock (s). */
  uWaterTime: { value: 0 },
  /** Rings: x, z, how old (s), how strong. */
  uRing: { value: Array.from({ length: R.most + R.others }, () => new THREE.Vector4(0, 0, 0, 0)) },
  /** How many of them there are. */
  uRings: { value: 0 },
};

// One sum each, in words the shader and the tests both read.
const WAVES = [[4.1, 2.3, 2.7, 1], [-2.9, 5.3, 3.5, 0.7], [7.7, -3.1, 4.6, 0.45]] as const;
const PHASE = WAVES.map(([a, b, w]) => `x * ${n(a)} + z * ${n(b)} + t * ${n(w)}`);
const slope = (k: 0 | 1): string => WAVES.map((w, i) => `${n((w[k] / Math.hypot(w[0], w[1])) * w[3])} * cos(${PHASE[i]!})`).join(' + ').replaceAll('+ -', '- ');
const GUST = `(0.55 + 0.45 * sin(x * 0.310 + z * 0.230 + t * 0.700))`;
const RING = `sin((d - age * ${n(R.speed)}) * ${n(R.fine)}) * exp(-(d - age * ${n(R.speed)}) * (d - age * ${n(R.speed)}) * ${n(1 / (R.wide * R.wide))}) * (1.0 - age / ${n(R.life)}) * (1.0 - age / ${n(R.life)})`;

/** The same sums, for tests to work out: the breeze's slope at x, z, t and a ring's at d (m) and age (s). */
export const WATER_SUMS = { x: `(${slope(0)}) * ${GUST}`, z: `(${slope(1)}) * ${GUST}`, ring: RING };

/** For a fragment shader: `waterSlope(p)`, nought where it would be finer than a pixel. */
export const WATER_GLSL = /* glsl */ `
uniform float uWaterTime;
uniform vec4 uRing[${R.most + R.others}];
uniform int uRings;
vec2 waterSlope(vec2 p) {
  vec2 fine = fwidth(p);
  float seen = 1.0 - smoothstep(0.08, 0.35, max(fine.x, fine.y));
  if (seen <= 0.0) return vec2(0.0);
  float x = p.x;
  float z = p.y;
  float t = uWaterTime;
  vec2 s = vec2(${slope(0)}, ${slope(1)}) * ${GUST} * ${n(GFX.wet.breeze)};
  for (int i = 0; i < uRings; i++) {
    vec2 to = p - uRing[i].xy;
    float d = length(to);
    float age = uRing[i].z;
    if (d < age * ${n(R.speed)} + ${n(R.wide * 3)}) s += to / max(d, 0.02) * uRing[i].w * ${RING};
  }
  return s * seen;
}
`;

/** The rings left in standing water: the rider's (the first `most`), and everybody else's, cars and feet, in the rest. */
export class Wakes {
  private dt = 0;
  private wait = 0;
  private next = 0;
  private nextOther = 0;
  private any = false;
  /** How long until each of the others leaves another (s). */
  private readonly waits = new Map<number, number>();
  get live(): number {
    return waterUniforms.uRing.value.filter((q) => q.w > 0).length;
  }

  constructor() {
    for (const q of waterUniforms.uRing.value) q.set(0, 0, 0, 0);
    waterUniforms.uRings.value = 0;
  }

  begin(dt: number): void {
    this.dt = dt;
    waterUniforms.uWaterTime.value += dt;
    this.any = false;
    for (const q of waterUniforms.uRing.value) {
      if (q.w <= 0) continue;
      q.z += dt;
      if (q.z >= R.life) q.w = 0;
      else this.any = true;
    }
  }

  /** `water`: how much water stands under the wheel, 0 to 1 (`puddleAt`). */
  rider(x: number, z: number, speed: number, water: number): void {
    this.wait -= this.dt;
    if (speed <= R.from || water <= 0.3 || this.wait > 0) return;
    this.wait = R.every;
    this.leave(this.next, x, z, R.strong * water * Math.min(1, speed / 6));
    this.next = (this.next + 1) % R.most;
  }

  /** Anybody else, `key` telling them apart: `strong` of the rider's. */
  other(key: number, x: number, z: number, speed: number, water: number, strong: number): void {
    if (speed <= R.from * 0.5 || water <= 0.3) return;
    const left = (this.waits.get(key) ?? 0) - this.dt;
    this.waits.set(key, left > 0 ? left : R.everyOther);
    if (left > 0) return;
    this.leave(R.most + this.nextOther, x, z, R.strong * water * strong);
    this.nextOther = (this.nextOther + 1) % R.others;
  }

  end(): void {
    waterUniforms.uRings.value = this.any ? waterUniforms.uRing.value.length : 0;
  }

  private leave(i: number, x: number, z: number, strong: number): void {
    waterUniforms.uRing.value[i]!.set(x, z, 0, strong);
    this.any = true;
  }
}

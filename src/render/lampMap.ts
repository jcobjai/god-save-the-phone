import { giveBack } from '../core/giveBack';
import * as THREE from 'three';
import { DRESSING } from '../config';

/**
 * GFX-MAP, step 129: the street lamps' light on whoever is under them. The light on the ground is a patch that brightens
 * what is drawn there (`groundLight`), so people and vehicles in it stayed black. A real light for each lamp is too dear:
 * instead all of them are added up once, as the town is built, into one small picture of the map from above, and what moves
 * reads it at its own place. Which way the lamp is comes from which way the picture gets brighter.
 */
const L = DRESSING.lampLit;

/**
 * GFX-MAP, step 46: how bright a lamp's pool is `d` of the way out to its edge. Light from a lamp falls with the square
 * of the distance: bright under it and soon dim, where the soft disc's wide shoulder lit a wet road like mist.
 */
export function lampFalloff(d: number): number {
  if (d >= 1) return 0;
  const e = 1 - d * d;
  const f = (e * e) / (1 + DRESSING.lampPool.sharp * d * d);
  // Step 187: the peak held down, the rest as it was.
  const k = DRESSING.lampPool.round;
  return (f * (1 + k)) / (1 + k * f);
}

export interface LampPicture {
  /** Its corner (m), how wide a point is (m), points across and down. */
  x: number;
  z: number;
  cell: number;
  w: number;
  h: number;
  /** Red, green, blue, and how much of it is the street lamps' (step 167: the brightest of the three): a byte each, of `L.top`. */
  data: Uint8Array;
}

/** `at`: x, z of each lamp's light; `reach`: how far each goes (m); `level`: red, green, blue of each; `street`: this many of them, the first, are street lamps. Null without lamps. */
export function lampPicture(at: readonly number[], reach: readonly number[], level: readonly number[], street = reach.length): LampPicture | null {
  if (!at.length) return null;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  reach.forEach((r, i) => {
    x0 = Math.min(x0, at[i * 2]! - r);
    x1 = Math.max(x1, at[i * 2]! + r);
    z0 = Math.min(z0, at[i * 2 + 1]! - r);
    z1 = Math.max(z1, at[i * 2 + 1]! + r);
  });
  const cell = Math.max(L.cell, Math.max(x1 - x0, z1 - z0) / (L.most - 4));
  // A dark edge all round: whoever is off the picture reads that.
  x0 -= cell;
  z0 -= cell;
  const w = Math.ceil((x1 - x0) / cell) + 2;
  const h = Math.ceil((z1 - z0) / cell) + 2;
  const sum = new Float32Array(w * h * 4);
  reach.forEach((r, i) => {
    const cx = (at[i * 2]! - x0) / cell - 0.5;
    const cz = (at[i * 2 + 1]! - z0) / cell - 0.5;
    const n = r / cell;
    for (let v = Math.max(0, Math.ceil(cz - n)); v <= Math.min(h - 1, cz + n); v++)
      for (let u = Math.max(0, Math.ceil(cx - n)); u <= Math.min(w - 1, cx + n); u++) {
        const f = lampFalloff(Math.hypot(u - cx, v - cz) / n);
        for (let k = 0; k < 3; k++) sum[(v * w + u) * 4 + k]! += f * level[i * 3 + k]!;
        if (i < street) sum[(v * w + u) * 4 + 3]! += f * Math.max(level[i * 3]!, level[i * 3 + 1]!, level[i * 3 + 2]!);
      }
  });
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h * 4; i++) data[i] = Math.min(255, Math.round((sum[i]! / L.top) * 255));
  giveBack(sum);
  return { x: x0, z: z0, cell, w, h, data };
}

/** The light at a place, as the shader reads it. */
export function lampAt(p: LampPicture, x: number, z: number): [number, number, number] {
  const u = (x - p.x) / p.cell - 0.5;
  const v = (z - p.z) / p.cell - 0.5;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const at = (a: number, b: number, k: number): number => p.data[(Math.min(p.h - 1, Math.max(0, b)) * p.w + Math.min(p.w - 1, Math.max(0, a))) * 4 + k]!;
  const mix = (k: number): number => {
    const [f, g] = [u - i, v - j];
    return (((at(i, j, k) * (1 - f) + at(i + 1, j, k) * f) * (1 - g) + (at(i, j + 1, k) * (1 - f) + at(i + 1, j + 1, k) * f) * g) / 255) * L.top;
  };
  return [mix(0), mix(1), mix(2)];
}

export const lampUniforms = {
  uLampMap: { value: null as THREE.DataTexture | null },
  /** Its corner, and one over its size (m). */
  uLampBox: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** How strong the lamps are now; 0 by day. */
  uLampOn: { value: 0 },
  /** How many times brighter the street lamps' pools make the ground now, where the picture's sum is 1 (step 169). */
  uPools: { value: 0 },
  /** What a white lamp's pool is tinted by, so that the ground under it is the lamp's colour and not the sky's (`poolTint`). */
  uPoolTint: { value: new THREE.Vector3(1, 1, 1) },
};

/** GFX-MAP, step 184: a pool multiplies what the sky has lit; this takes the sky's colour out of it and leaves its brightness. */
export function poolTint(r: number, g: number, b: number): [number, number, number] {
  const l = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const one = (v: number): number => (v > 0.0001 ? 1 + (l / v - 1) * DRESSING.lampPool.clear : 1);
  return [one(r), one(g), one(b)];
}

export function setLampPicture(p: LampPicture | null): void {
  lampUniforms.uLampMap.value?.dispose();
  lampUniforms.uLampMap.value = null;
  lampUniforms.uLampOn.value = 0;
  if (!p) return;
  const t = new THREE.DataTexture(p.data, p.w, p.h, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  lampUniforms.uLampMap.value = t;
  lampUniforms.uLampBox.value.set(p.x, p.z, 1 / (p.w * p.cell), 1 / (p.h * p.cell));
}
/** `amount`: how far the lamps are lit, 0 to 1. */
export function setLampLight(amount: number): void {
  lampUniforms.uLampOn.value = lampUniforms.uLampMap.value ? L.power * amount ** 3 : 0;
}

const n = (v: number): string => v.toFixed(3);
/** Step 485: a lamp's light on something white, held to a bound in its own colour (the eye, and a camera, get used to it). */
export function notBurnt(c: readonly [number, number, number], B: { from: number; room: number } = L.burn): [number, number, number] {
  const m = Math.max(...c);
  const over = m - B.from;
  const k = over > 0 ? (B.from + over / (1 + over / B.room)) / m : 1;
  return [c[0] * k, c[1] * k, c[2] * k];
}
const NOT_BURNT = /* glsl */ `vec3 notBurnt(vec3 c, float from, float room) {
  float m = max(c.r, max(c.g, c.b));
  float over = m - from;
  return over > 0.0 ? c * (from + over / (1.0 + over / room)) / m : c;
}`;
const soft = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Step 584: a strong colour in a lamp's warm light: red brick times amber is a pure orange no eye and no camera sees; it goes some way to grey, as bright as it was. */
export function washed(c: readonly [number, number, number]): [number, number, number] {
  const { much, strong, bright } = L.wash;
  const m = Math.max(...c);
  const k = much * soft(strong[0]!, strong[1]!, 1 - Math.min(...c) / Math.max(m, 1e-5)) * soft(bright[0]!, bright[1]!, m);
  const grey = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return k === 0 ? [...c] : (c.map((v) => v + (grey - v) * k) as [number, number, number]);
}
const WASHED = /* glsl */ `vec3 washed(vec3 c) {
  float m = max(c.r, max(c.g, c.b));
  float strong = 1.0 - min(c.r, min(c.g, c.b)) / max(m, 1e-5);
  return mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), ${n(L.wash.much)} * smoothstep(${n(L.wash.strong[0]!)}, ${n(L.wash.strong[1]!)}, strong) * smoothstep(${n(L.wash.bright[0]!)}, ${n(L.wash.bright[1]!)}, m));
}`;
/** The light at `p` on a surface that faces `face` (both in the world); `round`: what a side turned away gets of it. */
const LIGHT = /* glsl */ `
uniform sampler2D uLampMap;
uniform vec4 uLampBox;
uniform float uLampOn;
vec3 lampOnto(vec3 p, vec3 face, float round) {
  if (uLampOn < 0.001 || p.y > ${n(L.height[1])}) return vec3(0.0);
  vec2 at = (p.xz - uLampBox.xy) * uLampBox.zw;
  vec2 off = ${n(L.step)} * uLampBox.zw;
  vec3 here = texture2D(uLampMap, at).rgb;
  float sum = dot(here, vec3(1.0));
  if (sum < 0.004) return vec3(0.0);
  vec2 to = vec2(dot(texture2D(uLampMap, at + vec2(off.x, 0.0)).rgb, vec3(1.0)), dot(texture2D(uLampMap, at + vec2(0.0, off.y)).rgb, vec3(1.0))) - sum;
  // Up at the lamp: straight overhead beneath it, lower down the further off.
  vec3 toLamp = normalize(vec3(to.x, 0.14 + 0.5 * sum, to.y));
  return here * ${n(L.top)} * uLampOn * mix(round, 1.0, max(0.0, dot(face, toLamp))) * (1.0 - smoothstep(${n(L.height[0])}, ${n(L.height[1])}, p.y));
}
`;
const WORLD = /* glsl */ `
vec4 lampP = vec4(transformed, 1.0);
#ifdef USE_BATCHING
lampP = batchingMatrix * lampP;
#endif
#ifdef USE_INSTANCING
lampP = instanceMatrix * lampP;
#endif
lampP = modelMatrix * lampP;
`;
/** Step 183: 0 for what is seen through the ground's patch of light, 1 above it. */
export const OVER_PATCH = `smoothstep(${n(L.under[0])}, ${n(L.under[1])}, y)`;
/** Step 183: what is left of another lamp's light on what the patch multiplies by 1 + `pools`, so that with the patch over it, it is what it was. */
export const LEFT_BY_PATCH = `1.0 / (1.0 + pools * (1.0 - ${OVER_PATCH}))`;
/** Where the wet ground (`look.ts`) has read what it mirrors: that is light already, and the patch is not to multiply it. */
export const MIRROR_PATCH = '// The mirror, under the lamps\' patch.';
/** The stock lights (written out already, or not yet) with that on the ones that hang nearby, the rider's own or a shop's, not on the sun. */
const nearby = (f: string, rest: string): string =>
  f.replace('#include <lights_fragment_begin>', () => THREE.ShaderChunk.lights_fragment_begin).replace(/(get(?:Spot|Point)LightInfo\([^)]*directLight \);)/g, `$1\n\t\tdirectLight.color *= ${rest};`).replace(MIRROR_PATCH, `seen *= pow(${rest}, ${L.mirror.toFixed(2)});`);
/** Step 151: how much of the light is this shader's to give, not the patch's on the ground: `up` of what it faces, at height `y`. */
export const GROUND_SUM = `(1.0 - smoothstep(0.6, 0.9, up) * (1.0 - smoothstep(${n(L.ground[0])}, ${n(L.ground[1])}, y))) * ${OVER_PATCH}`;

/**
 * Step 464: 1 for the foot of a wall where it is seen through the patch, which lies at `L.patch` and is drawn four pixels
 * nearer than it is (`groundLight`): lit as the rest of the wall is, and what the patch is about to multiply it by divided out.
 */
export const WALL_FOOT = `step(${n(L.foot)}, y) * step(y, ${n(L.patch)} + 4.0 * abs(dFdy(y))) * (1.0 - smoothstep(0.5, 0.7, up))`;

/** What a point of a wall needs to know of the patch over its foot. */
const FOOT = `${LIGHT}varying vec3 vLampAt;\nfloat wallFoot = 0.0;\nuniform float uPools;\nfloat footOf(float up, float y) { return uPools > 0.001 ? ${WALL_FOOT} : 0.0; }\nfloat lampShare(float up, float y) { return mix(${GROUND_SUM}, 1.0, wallFoot); }\nuniform vec3 uPoolTint;\nvec3 lampPatch(float y) {\n  if (wallFoot < 0.001) return vec3(1.0);\n  vec3 l = texture2D(uLampMap, (vLampAt.xz - uLampBox.xy) * uLampBox.zw).rgb * ${n(L.top)};\n  float most = max(l.r, max(l.g, l.b));\n  return vec3(1.0) + wallFoot * uPools * l * mix(vec3(1.0), uPoolTint, smoothstep(0.3, 0.7, min(l.r, min(l.g, l.b)) / max(most, 0.001)));\n}\nfloat lampRest(float y) {\n  float pools = uPools * texture2D(uLampMap, (vLampAt.xz - uLampBox.xy) * uLampBox.zw).a * ${n(L.top)};\n  return mix(${LEFT_BY_PATCH}, 1.0, wallFoot);\n}`;

const PARTS = {
  /** What moves, and small things: at each corner. */
  thing: {
    pars: `${LIGHT}varying vec3 vLampLit;\nvarying float vRest;\nuniform float uPools;`,
    main: `${WORLD}float pools = uPools * texture2D(uLampMap, (lampP.xz - uLampBox.xy) * uLampBox.zw).a * ${n(L.top)};\nvRest = ${LEFT_BY_PATCH.replaceAll('y)', 'lampP.y)')};\nvLampLit = lampOnto(lampP.xyz, normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz), ${n(L.round)}) * ${OVER_PATCH.replaceAll('y)', 'lampP.y)')};`,
    fragPars: `varying vec3 vLampLit;\nvarying float vRest;\n${NOT_BURNT}`,
    rest: 'vRest',
    first: '',
    last: '#include <opaque_fragment>',
    frag: 'vLampLit',
  },
  /** Step 131: a wall has corners only at its ends, so point by point, with its stone's own relief. What lies flat on the ground has the patch there already. */
  wall: {
    pars: 'varying vec3 vLampAt;',
    main: `${WORLD}vLampAt = lampP.xyz;`,
    rest: 'lampRest(vLampAt.y)',
    first: 'vec3 lampN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);\nwallFoot = footOf(lampN.y, vLampAt.y);',
    last: 'outgoingLight /= lampPatch(vLampAt.y);\n#include <opaque_fragment>',
    fragPars: `${NOT_BURNT}\n${WASHED}\n${FOOT}`,
    frag: `LAMP_MUCH * lampOnto(vLampAt, lampN, LAMP_ROUND) * lampShare(lampN.y, vLampAt.y)`,
  },
  /** Step 497: what stands about on the pavement: lit at each corner as a thing is, and at its foot point by point as a wall is, where the patch lies over it. */
  prop: {
    pars: `${LIGHT}varying vec3 vLampLit;\nvarying vec3 vLampAt;`,
    main: `${WORLD}vLampAt = lampP.xyz;\nvLampLit = lampOnto(lampP.xyz, normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz), ${n(L.round)});`,
    rest: 'lampRest(vLampAt.y)',
    first: 'wallFoot = footOf((vec4(normal, 0.0) * viewMatrix).y, vLampAt.y);',
    last: 'outgoingLight /= lampPatch(vLampAt.y);\n#include <opaque_fragment>',
    fragPars: `varying vec3 vLampLit;\n${NOT_BURNT}\n${FOOT}\nfloat propShare(float y) { return mix(${OVER_PATCH}, 1.0, wallFoot); }`,
    frag: 'vLampLit * propShare(vLampAt.y)',
  },
} as const;

const LIGHTS_BEGIN = 'vec3 geometryPosition = - vViewPosition;';
const done = new WeakSet<THREE.Material>();
export const takesLamps = (m: THREE.Material): boolean => done.has(m);

/**
 * `wall`: how much a wall takes, and what its side away from the lamp gets, in the shader's words, if it is not the same all over.
 * Let what is drawn with this stock material (Standard, Physical or Lambert) take the lamps' light. Once; what is on it is kept.
 */
export function lampLit<T extends THREE.Material>(material: T, as: keyof typeof PARTS = 'thing', wall = { much: n(L.wall), round: n(L.wallRound) }): T {
  if (done.has(material)) return material;
  done.add(material);
  const P = PARTS[as];
  const B = as === 'wall' ? L.burn.wall : L.burn;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, lampUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${P.pars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${P.main}`);
    shader.fragmentShader = nearby(shader.fragmentShader, P.rest)
      .replace('#include <common>', `#include <common>\n${P.fragPars}`)
      // (Where the stock lights begin: how the normal is come by differs, and this does not.)
      .replace(LIGHTS_BEGIN, `${P.first}\n${LIGHTS_BEGIN}`)
      .replace('#include <opaque_fragment>', P.last)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += ${as === 'wall' ? 'washed(' : ''}notBurnt(${P.frag.replace('LAMP_ROUND', wall.round).replace('LAMP_MUCH', wall.much)} * BRDF_Lambert(diffuseColor.rgb), ${n(B.from)}, ${n(B.room)})${as === 'wall' ? ')' : ''};`);
  };
  material.customProgramCacheKey = () => `${key}|lamp-${as}${wall.much}${wall.round}`;
  material.needsUpdate = true;
  return material;
}

/** Step 194: a whole group of things, all but what is lit from within, seen through, or takes no light at all. */
export function lampLitAll(root: THREE.Object3D, as: keyof typeof PARTS = 'thing'): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of [o.material as THREE.Material | THREE.Material[]].flat()) {
      if (m.transparent || !(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshLambertMaterial)) continue;
      if (m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > L.own) continue;
      lampLit(m, as);
    }
  });
}

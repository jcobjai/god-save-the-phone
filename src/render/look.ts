import * as THREE from 'three';
import { LEAF_DULL_PARS, LEAF_SUN_PARS, leafNight, leafSun } from './leafLight';
import { DISSOLVE_HASH } from './dissolve';
import { GFX, LOOK, TRAFFIC_MODEL } from '../config';
import { AWNING_VARIANTS, UV_UNITS, tileLayer } from '../map/tiles';
import { resolutionName } from './resolution';
import './lampCull';
import './penumbra';
import { MIRROR_PATCH, lampLit } from './lampMap';
import { LAYING_GLSL, layingUniforms } from './laying';
import { SLABS_GLSL } from './slabs';
import { TRACKS_GLSL, trackUniforms } from './tracks';
import { SEEN_IN_WET } from '../gfx/mirror';
import { SHELTER_GLSL, shelterAt, shelterUniforms } from './shelter';
import { WATER_GLSL as WAVES_GLSL, waterUniforms as waves } from './water';

/**
 * The PS2-era look: one helper patches the stock Three materials with the city tile array (perspective-correct, trilinear),
 * night glow, cut-outs, figure tints, distance fades and landmark haze. Lighting stays Three's Lambert with baked vertex colour.
 *
 * Runtime keys (see Game): F8 resolution mode · F9 grain · T light trails · [ ] haze distance.
 */

/** Live, mutable look settings. */
export const renderSettings = {
  /** Index into LOOK.heights. */
  resolution: LOOK.resolution as number,
  grain: false,
  trails: false,
  /** Multiplier on the time of day's haze distance, and the resulting distance this frame (m). */
  fogScale: 1,
  fogFar: 400,
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function cycleResolution(): void {
  renderSettings.resolution = (renderSettings.resolution + 1) % LOOK.heights.length;
}
export function adjustFog(dir: number): void {
  renderSettings.fogScale = clamp(Math.round((renderSettings.fogScale + dir * LOOK.fogScaleStep) * 100) / 100, LOOK.fogScaleMin, LOOK.fogScaleMax);
}

/** One line for the debug overlay. */
export function describeSettings(width: number, height: number): string {
  const s = renderSettings;
  return `look PS2-era  ${resolutionName(s.resolution).toLowerCase()} ${width}x${height}  haze ${s.fogFar.toFixed(0)} m (x${s.fogScale.toFixed(1)})  grain ${s.grain ? 'on' : 'off'}  trails ${s.trails ? 'on' : 'off'}`;
}

/** Uniforms shared by every patched material, so one write updates the whole scene. */
/** The shader's own noise (`gfxNoise`), for `lawnWear`. */
export function gfxNoise(x: number, y: number): number {
  const hash = (a: number, b: number): number => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (f: number): number => f * f * (3 - 2 * f);
  const [u, v] = [ease(x - i), ease(y - j)];
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
/** How dried and how trodden bare the grass at (x, z) is, 0 to 1: the shader's `lawnUsed`, blade by blade apart. */
export function lawnWear(x: number, z: number): { dry: number; bare: number } {
  const W = GFX.lawn.wear;
  const step = (from: number, to: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const at = (size: number, fine: number, off: number): number => gfxNoise(x / size + off, z / size + off) * 0.65 + gfxNoise(x / fine + off, z / fine + off) * 0.35;
  return { dry: step(W.dry.from, W.dry.to, at(W.dry.size, W.dry.fine, 3)), bare: step(W.bare.from, W.bare.to, at(W.bare.size, W.bare.fine, 29)) };
}

/** Standing water, and where none can stand: every material with `WET_GROUND` has these. */
const waterUniforms = { ...waves, ...shelterUniforms };
const WATER_GLSL = WAVES_GLSL + SHELTER_GLSL;

/** How much water stands at (x, z), 0 to 1: the shader's `puddle` (`WET_GROUND`); `tar`: 1 on the carriageway, 0 on slabs. */
export function puddleAt(x: number, z: number, tar: number): number {
  const size = GFX.wet.puddleSize;
  const n = gfxNoise(x / size, z / size) * 0.65 + gfxNoise(x / (size * 0.31) + 17, z / (size * 0.31) + 17) * 0.35;
  const from = 1 - GFX.wet.puddles * (0.55 + 0.45 * tar) - 0.03;
  const t = Math.min(1, Math.max(0, (n - from) / 0.08));
  return t * t * (3 - 2 * t) * (1 - GFX.shelter.dry * shelterAt(x, z));
}

const CHIP = GFX.paintWear;
/** Step 142: how much of the road's paint is gone at (x, z), 0 to 1, `worn` as a wheel track is: the shader's own sum. */
export function paintGone(x: number, z: number, worn: number): number {
  const v = CHIP.sizes.reduce((s, [size, share], i) => s + gfxNoise(x / size + i * 31, z / size + i * 31) * share, 0);
  return Math.min(1, Math.max(0, (v - CHIP.from + CHIP.worn * worn) / CHIP.edge));
}
/** The same, with cracks where it is thin: `gone` at `vGround`, `w` being its `fwidth`. Finer than a pixel it is the average of it. */
const CHIPS = /* glsl */ `// How much of the paint is gone.
  float fine = 1.0 - smoothstep(0.05, 0.2, min(w.x, w.y) + 0.3 * max(w.x, w.y));
  float worn = wheelTracks(vGround).x;
  float wide = max(w.x, w.y);
  float chips = 0.0;
  float soft = 0.0;
  float n;
  float seen;
  float cracks = 0.0;
${CHIP.sizes.map(([size, share], i) => `  seen = 1.0 - smoothstep(${(size * 0.3).toFixed(4)}, ${(size * 1.1).toFixed(4)}, wide);
  n = seen > 0.0 ? gfxNoise(vGround / ${size.toFixed(3)} + ${(i * 31).toFixed(1)}) : 0.5;
  chips += mix(0.5, n, seen) * ${share.toFixed(2)};
  soft += (1.0 - seen) * ${(share * 0.55).toFixed(3)};${i === 1 ? `
  cracks = seen * (1.0 - smoothstep(0.0, ${CHIP.crack.toFixed(3)} + wide * 3.0, abs(n - 0.5))) * (1.0 - smoothstep(0.0, 0.02, wide));` : ''}`).join('\n')}
  // Stones finer than a pixel make a grey, not a speckle.
  float bare = chips - ${CHIP.from.toFixed(3)} + ${CHIP.worn.toFixed(3)} * worn;
  float gone = clamp((bare + soft * 0.3) / (${CHIP.edge.toFixed(3)} + soft), 0.0, 1.0);
  gone = max(gone, cracks * smoothstep(-0.12, 0.05, bare) * 0.8);
  gone = mix(0.07 + 0.3 * worn, gone, fine) * uGfx;
  // That much is gone.
`;
const vec = (c: readonly number[]): string => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
/** The tar's own colour, from `tileTexel` and `vGround`: the city's and the hand-built street's (step 160). */
const TAR = /* glsl */ `// The tar as the wheels leave it.
  lookWorn = wheelTracks(vGround) * uGfx;
  tileTexel.rgb = mix(tileTexel.rgb * (1.0 - ${GFX.tracks.dark.toFixed(2)} * lookWorn.y), tileTexel.rgb * ${GFX.tracks.grain.toFixed(1)} + ${vec(GFX.tracks.pale)}, lookWorn.x);
  // Step 240: the tar is scorched where a line was burnt off, and some of its paint is still down between the stones.
  if (trackGhost > 0.004) {
    float left = smoothstep(0.52, 0.62, gfxNoise(vGround / 0.035) * 0.6 + gfxNoise(vGround / 0.4 + 7.0) * 0.4);
    tileTexel.rgb = mix(tileTexel.rgb, mix(tileTexel.rgb * ${(1 - GFX.tracks.ghost.dark).toFixed(2)}, vec3(0.3, 0.29, 0.27), left * ${GFX.tracks.ghost.left.toFixed(2)}), trackGhost * uGfx);
  }
  // That is the tar.
`;
/** Paint in the city's tiles: where it is gone there is the tar as the wheels leave it (step 246). */
const PAINT_WEAR = /* glsl */ `
if (vTileInfo.z > 0.5 && uGfx > 0.0) {
  vec2 w = fwidth(vGround);
  // Step 226: round a word there is only the road it is on, as it is there, not a slab of the word's own.
  if (uGfx > 0.5 && abs(floor(vTileInfo.x + 0.5) - ${tileLayer('mrk_bus')}.0) < 0.5 && tileTexel.g < 0.2) discard;
${CHIPS}  diffuseColor.rgb *= 1.0 - ${CHIP.grime.toFixed(2)} * gfxNoise(vGround / 1.7 + 5.0) * uGfx;
  vec4 tileTexel = vec4(texture(uTar, vGround / 5.0).rgb * 1.18, 1.0);
  ${TAR}  lookWorn = vec2(0.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, tileTexel.rgb, gone);
}
`;

const WEAR = GFX.lawn.wear;
/** GFX-MAP, step 78: grass `g` at `p` as people leave it: dried in places, trodden to the earth in a few, leaves on it. */
const LAWN_USED = /* glsl */ `
vec3 lawnUsed(vec2 p, vec3 g) {
  float blade = g.g / 0.136 - 1.0;
  float dry = gfxNoise(p / ${WEAR.dry.size.toFixed(2)} + 3.0) * 0.65 + gfxNoise(p / ${WEAR.dry.fine.toFixed(2)} + 3.0) * 0.35;
  g *= mix(vec3(1.0), ${vec(WEAR.dry.tint)}, smoothstep(${WEAR.dry.from.toFixed(2)}, ${WEAR.dry.to.toFixed(2)}, dry + blade * 0.04));
  float bare = gfxNoise(p / ${WEAR.bare.size.toFixed(2)} + 29.0) * 0.65 + gfxNoise(p / ${WEAR.bare.fine.toFixed(2)} + 29.0) * 0.35;
  g = mix(g, ${vec(WEAR.bare.earth)} * (0.8 + 0.4 * gfxNoise(p * 19.0)), 0.88 * smoothstep(${WEAR.bare.from.toFixed(2)}, ${WEAR.bare.to.toFixed(2)}, bare - blade * 0.07));
  vec2 w = fwidth(p);
  float seen = 1.0 - smoothstep(0.02, 0.06, max(w.x, w.y));
  if (seen > 0.0) {
    vec2 cell = floor(p / ${WEAR.leaves.every.toFixed(2)});
    float h = gfxHash(cell + 7.0);
    if (h < ${WEAR.leaves.share.toFixed(2)}) {
      float turn = h * 97.0;
      vec2 mid = (cell + 0.2 + 0.6 * vec2(gfxHash(cell + 13.0), gfxHash(cell + 31.0))) * ${WEAR.leaves.every.toFixed(2)};
      vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * (p - mid);
      float l = abs(q.x) / ${WEAR.leaves.long.toFixed(3)};
      float edge = abs(q.y) / (${WEAR.leaves.wide.toFixed(3)} * max(1.0 - l * l, 0.001));
      float fallen = (1.0 - smoothstep(0.85, 1.05, edge)) * step(l, 1.0) * seen;
      vec3 brown = mix(vec3(0.27, 0.13, 0.035), vec3(0.42, 0.29, 0.07), gfxHash(cell + 53.0));
      g = mix(g, brown * (abs(q.y) < 0.002 ? 0.6 : 1.0), fallen);
    }
  }
  return g;
}
`;

export const lookUniforms = {
  /** City tile array (albedo + glow mask in alpha); set by loadCityTiles. */
  uTiles: { value: null as THREE.Texture | null },
  /** How strongly the glow mask lights up: 0 by day. */
  uGlow: { value: 0 },
  /** Wet ground: overall strength, and the sky colour it reflects at grazing angles. */
  uWet: { value: 0 },
  uSkyTint: { value: new THREE.Color() },
  /** Fraction of building windows that are lit. */
  uLit: { value: 0.4 },
  /** Finer paving and tarmac laid over the ground tiles (LDN-TOWN), when set. */
  uDetail: { value: 0 },
  uPave: { value: null as THREE.Texture | null },
  uTar: { value: null as THREE.Texture | null },
  /** GFX-MAP, step 49: grass close to. */
  uGrass: { value: null as THREE.Texture | null },
  /** GFX-CIRCUS: how much of the new picture applies here (0 to 1); the wet ground's mirror, its matrix and how much it shows. */
  uGfx: { value: 0 },
  uMirror: { value: null as THREE.Texture | null },
  uMirrorMatrix: { value: new THREE.Matrix4() },
  uMirrorOn: { value: 0 },
  ...waterUniforms,
  ...trackUniforms,
  ...layingUniforms,
};

const TILE_VERT_PARS = /* glsl */ `
attribute vec4 aTile;
varying vec2 vTileUv;
varying vec4 vTileInfo;
varying vec2 vGround;
varying float vGroundY;
`;
const TILE_VERT_MAIN = /* glsl */ `
vTileUv = uv / ${UV_UNITS.toFixed(1)};
vTileInfo = aTile;
vGround = (modelMatrix * vec4(transformed, 1.0)).xz;
vGroundY = (modelMatrix * vec4(transformed, 1.0)).y;
`;
/** Instanced figures pick their tile, garment tint and skin tone per instance. */
const FIGURE_VERT_PARS = /* glsl */ `
attribute float aLayer;
attribute vec3 aTint;
attribute vec3 aSkin;
varying vec3 vTint;
varying vec3 vSkin;
`;
const FIGURE_VERT_MAIN = /* glsl */ `
vTileInfo = vec4(aLayer, 0.0, 0.0, 0.0);
vTint = aTint;
vSkin = aSkin;
`;
const FIGURE_FRAG_PARS = /* glsl */ `
varying vec3 vTint;
varying vec3 vSkin;
`;
/**
 * Figure tiles keep a colouring mask in alpha: 0 tint, 0.5 skin, 1 as painted. The mask is read without filtering,
 * because half way between "tint" and "as painted" would read as skin.
 */
const FIGURE_FRAG_MAIN = /* glsl */ `
float figureMask = texelFetch(uTiles, ivec3(ivec2(fract(vTileUv) * float(textureSize(uTiles, 0).x)), int(vTileInfo.x + 0.5)), 0).a;
diffuseColor.rgb *= figureMask > 0.75 ? vec3(1.0) : figureMask > 0.25 ? vSkin : vTint;
`;
export const NOISE = /* glsl */ `
float gfxHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gfxNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gfxHash(i), gfxHash(i + vec2(1.0, 0.0)), f.x), mix(gfxHash(i + vec2(0.0, 1.0)), gfxHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;
const BITE = GFX.tree.far.bite;
/**
 * GFX-MAP, step 153: above 0 where a far crown is open between its leaves. `rim`: 0 at a clump's outline as it is seen, 1 in its
 * middle; `n`: noise the size of a spray, 0 to 1; `seen`: 0 where that is finer than a pixel.
 */
export const LEAF_GONE = `${BITE.deep.toFixed(2)} * smoothstep(0.3, 0.68, n) * seen - rim`;
const TILE_FRAG_PARS = /* glsl */ `
uniform sampler2DArray uTiles;
uniform float uGlow;
uniform float uLit;
uniform float uWet;
uniform vec3 uSkyTint;
varying vec2 vTileUv;
varying vec4 vTileInfo;
varying vec2 vGround;
uniform float uDetail;
uniform sampler2D uPave;
uniform sampler2D uTar;
uniform sampler2D uGrass;
uniform float uGfx;
uniform sampler2D uMirror;
uniform mat4 uMirrorMatrix;
uniform float uMirrorOn;
varying float vGroundY;
float lookTar = 0.0;
float lookLeaf = 0.0;
float lookPond = 0.0;
vec2 lookWorn = vec2(0.0);
${NOISE}/** Light and dark among leaves, 1 on the whole; even again where it would be finer than a pixel. */
float leafDapple(vec3 at) {
  vec2 p = (at.xz + at.y * vec2(0.73, -0.61)) / ${GFX.tree.far.dapple.size.toFixed(2)};
  vec2 w = fwidth(p);
  float seen = 1.0 - smoothstep(0.35, 1.1, max(w.x, w.y));
  float n = gfxNoise(p) * 0.6 + gfxNoise(p * 2.3 + 5.0) * 0.4 - 0.5;
  return 1.0 + n * 2.0 * ${GFX.tree.far.dapple.depth.toFixed(2)} * seen;
}
/** Is a far crown open here: at this place in the world, seen this squarely. */
bool leafOpen(vec3 at, float rim) {
  vec2 p = (at.xz + at.y * vec2(0.73, -0.61)) / ${BITE.size.toFixed(2)};
  vec2 w = fwidth(p);
  float seen = 1.0 - smoothstep(0.5, 1.4, max(w.x, w.y));
  float n = gfxNoise(p) * 0.65 + gfxNoise(p * 2.7 + 11.0) * 0.35;
  return ${LEAF_GONE} > 0.0;
}
${LAWN_USED}${WATER_GLSL}${TRACKS_GLSL}${SLABS_GLSL}${LAYING_GLSL}`;
const TILE_FRAG_MAIN = /* glsl */ `
vec4 tileTexel = texture(uTiles, vec3(vTileUv, floor(vTileInfo.x + 0.5)), ${LOOK.mipBias.toFixed(2)});
// Grass that is not on the ground is a far tree's leaves (step 72): only their light and dark, the green is the corner's own.
if (vTileInfo.z < 0.5 && abs(floor(vTileInfo.x + 0.5) - ${tileLayer('gnd_grass')}.0) < 0.5) {
  vec3 leafAt = vec3(vGround.x, vGroundY, vGround.y);
  #ifdef LAMBERT
  if (uGfx > 0.5 && leafOpen(leafAt, abs(dot(normalize(vNormal), normalize(vViewPosition))))) discard;
  #endif
  tileTexel.rgb = vec3(leafDapple(leafAt));
  lookLeaf = 1.0;
}
if (uDetail > 0.5 && vTileInfo.z > 0.5) {
  float layer = floor(vTileInfo.x + 0.5);
  if (abs(layer - ${tileLayer('gnd_paving')}.0) < 0.5 || abs(layer - ${tileLayer('gnd_plaza')}.0) < 0.5) {
    vec4 way = laidAt(vGround);
    bool edged = way.w > 9.5;
    if (edged) way.w -= 10.0;
    mat2 turn = mat2(way.x, -way.y, way.y, way.x);
    vec2 on = turn * vGround;
    // (How fine it is seen comes from the ground itself: two ways meet in a line, and there the turned place jumps.)
    vec3 laid = textureGrad(uPave, on / ${GFX.slabs.metres.toFixed(2)}, turn * dFdx(vGround) / ${GFX.slabs.metres.toFixed(2)}, turn * dFdy(vGround) / ${GFX.slabs.metres.toFixed(2)}).rgb;
    tileTexel.rgb = mix(laid, stonesLaid(on, slabWear(on, laid, fwidth(vGround)), way.w, fwidth(vGround)), uGfx) * 1.04;
    // Mortar where slabs laid one way stop against those laid another.
    float px = max(fwidth(vGround).x, fwidth(vGround).y);
    float off = way.z;
    if (edged && uGfx > 0.0) {
      // Step 369: a granite edge, with its own mortar either side.
      const float WIDE = ${GFX.laying.edge.wide.toFixed(3)};
      vec3 edge = vec3(${GFX.laying.edge.colour.map((v) => v.toFixed(3)).join(', ')}) * (0.76 + 0.24 * fract(laidButt.y * 0.618) + 0.1 * gfxNoise(vGround * 1.3) + 0.16 * gfxNoise(vGround * 90.0));
      tileTexel.rgb = mix(tileTexel.rgb, edge * 1.04, (1.0 - smoothstep(WIDE - px, WIDE + px + 0.001, way.z)) * uGfx);
      off = abs(way.z - WIDE);
      if (way.z < WIDE) off = min(off, laidButt.x);
    }
    tileTexel.rgb *= 1.0 - 0.6 * (1.0 - smoothstep(0.012, 0.024 + px * 1.5, off)) * (1.0 - smoothstep(0.02, 0.09, px));
  }
  // Step 318: a carriageway of setts: the lanes' own, in courses across it.
  else if (uGfx > 0.0 && abs(layer - ${tileLayer('gnd_setts')}.0) < 0.5) {
    vec4 way = laidAt(vGround);
    tileTexel.rgb = mix(tileTexel.rgb, settsLaid(mat2(way.x, -way.y, way.y, way.x) * vGround, fwidth(vGround)) * 1.04, uGfx);
  }
  else if (abs(layer - ${tileLayer('gnd_asphalt')}.0) < 0.5) tileTexel.rgb = texture(uTar, vGround / 5.0).rgb * 1.18;
  else if (abs(layer - ${tileLayer('gnd_grass')}.0) < 0.5) tileTexel.rgb = lawnUsed(vGround, texture(uGrass, vGround / ${GFX.lawn.metres.toFixed(2)}).rgb) * (1.0 + (gfxNoise(vGround / ${GFX.lawn.patch.toFixed(1)}) - 0.5) * ${(GFX.lawn.patchDepth * 2).toFixed(3)});
}
if (vTileInfo.z > 0.5 && abs(floor(vTileInfo.x + 0.5) - ${tileLayer('gnd_asphalt')}.0) < 0.5) {
  lookTar = 1.0;
${TAR}}
// Step 159: a pond is standing water, all of it.
if (vTileInfo.z > 0.5 && uGfx > 0.0 && abs(floor(vTileInfo.x + 0.5) - ${tileLayer('gnd_water')}.0) < 0.5) {
  lookPond = uGfx;
  tileTexel = mix(tileTexel, vec4(${vec(GFX.pond.water)} * (0.7 + 0.6 * gfxNoise(vGround / 1.3)), 1.0), uGfx);
}
diffuseColor.rgb *= tileTexel.rgb;
`;
/** Shop awnings thin out (alpha to coverage) as the camera gets inside them. */
const AWNING_FIRST = tileLayer('awning_0');
const AWNING_FADE = /* glsl */ `
if (vTileInfo.x > ${(AWNING_FIRST - 0.5).toFixed(1)} && vTileInfo.x < ${(AWNING_FIRST + AWNING_VARIANTS - 0.5).toFixed(1)}) {
  diffuseColor.a *= smoothstep(${LOOK.awningFade.gone.toFixed(2)}, ${LOOK.awningFade.full.toFixed(2)}, 1.0 / gl_FragCoord.w);
  if (diffuseColor.a < 0.02) discard;
}
`;
/**
 * Cut-out tiles (leaves, skyline) keep coverage in alpha and never glow. Coverage is sharpened to about a pixel for
 * alpha-to-coverage, and boosted a little in the smaller mips so distant trees keep their bulk instead of sparkling.
 */
const TILE_FRAG_CUTOUT = /* glsl */ `
vec2 cutUv = vTileUv * float(textureSize(uTiles, 0).x);
float cutLod = max(0.0, 0.5 * log2(max(dot(dFdx(cutUv), dFdx(cutUv)), dot(dFdy(cutUv), dFdy(cutUv)))));
float cutCover = tileTexel.a * (1.0 + 0.25 * cutLod);
diffuseColor.a = clamp((cutCover - 0.5) / max(fwidth(cutCover), 0.0001) + 0.5, 0.0, 1.0);
if (diffuseColor.a < 0.02) discard;
`;
/**
 * Night glow. Window grids pick lit panes per bay and storey (two of each per tile) from the building's
 * hash; everything else with a glow mask (shops, signs, headlights) shows its own colours.
 */
const TILE_FRAG_GLOW = /* glsl */ `
if (vTileInfo.z < 0.5) {
  // (A dormer is one window to a tile.)
  vec2 cell = floor(vTileUv * (abs(floor(vTileInfo.x + 0.5) - ${tileLayer('dormer')}.0) < 0.5 ? 1.0 : 2.0));
  float seed = floor(vTileInfo.y + 0.5);
  float h = fract(sin(dot(vec3(cell, seed), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float lit = step(1.0 - uLit * (0.55 + 0.9 * fract(seed * 0.137)), h);
  vec3 pane = mix(vec3(1.0, 0.56, 0.2), vec3(0.62, 0.72, 1.0), step(0.76, fract(h * 17.0))) * (0.22 + 0.75 * dot(tileTexel.rgb, vec3(0.333)));
  vec3 own = diffuseColor.rgb * 1.5;
  totalEmissiveRadiance += mix(own, pane * lit * 1.35, step(0.5, vTileInfo.w)) * tileTexel.a * uGlow;
}
`;
/** What wet ground looks like after rain: from `outgoingLight`, `vGround`, `lookTar` and `facing` to `ground`. */
const WET_GROUND = /* glsl */ `
    // GFX-CIRCUS: after rain. Standing water where the ground dips (more on the carriageway), damp everywhere else;
    // both show the street in the road, water sharply and damp stone as a smear.
    float n = gfxNoise(vGround / ${GFX.wet.puddleSize.toFixed(1)}) * 0.65 + gfxNoise(vGround / ${(GFX.wet.puddleSize * 0.31).toFixed(2)} + 17.0) * 0.35;
    float cover = ${GFX.wet.puddles.toFixed(2)} * mix(0.55, 1.0, lookTar);
    float puddle = smoothstep(1.0 - cover - 0.03, 1.0 - cover + 0.05, n) * (1.0 - ${GFX.tracks.thin.toFixed(2)} * lookWorn.x);
    // Step 303: and next to none of it under a house.
    float open = 1.0 - ${GFX.shelter.dry.toFixed(2)} * sheltered(vGround);
    puddle = max(puddle, lookPond) * open;
    float grit = gfxNoise(vGround * 9.0) - 0.5;
    float damp = mix(${GFX.wet.damp.toFixed(2)} * (1.0 - ${GFX.tracks.dry.toFixed(2)} * lookWorn.x), 1.0, puddle) * open;
    ${SEEN_IN_WET}
    vec2 slope = puddle > 0.02 ? waterSlope(vGround) * puddle : vec2(0.0);
    vec2 muv = mc.xy / mc.w + slope * ${GFX.wet.bend.toFixed(4)} * clamp(9.0 / wetNear, 0.25, 1.6) + vec2(grit, gfxNoise(vGround * 7.0 + 3.0) - 0.5) * 0.012 * (1.0 - puddle);
    vec3 seen = texture(uMirror, clamp(muv, 0.001, 0.999), ${GFX.wet.rough.toFixed(1)} * (1.0 - puddle)).rgb;
    ${MIRROR_PATCH}
    float tilted = clamp(facing + ${GFX.wet.tilt.toFixed(3)} * dot(slope, normalize(cameraPosition.xz - vGround + 0.0001)), 0.0, 1.0);
    float fresnel = 0.035 + 0.965 * pow(1.0 - tilted, 5.0);
    vec3 ground = outgoingLight * (1.0 - ${GFX.wet.dark.toFixed(2)} * mix(0.6 * (1.0 - ${GFX.tracks.dry.toFixed(2)} * lookWorn.x), 1.0, puddle) * open);
    ground = mix(ground, seen, clamp(fresnel * damp * 1.35, 0.0, 1.0));
    #if NUM_DIR_LIGHTS > 0
    // The low sun's glint, only where the sun reaches.
    float lit = clamp(dot(reflectedLight.directDiffuse, vec3(0.333)) / max(dot(diffuseColor.rgb, vec3(0.333)), 0.03) * 2.5, 0.0, 1.0);
    vec3 nn = normalize(normal + vec3(slope.x, 0.0, slope.y) * 0.02 + vec3(grit, 0.0, gfxNoise(vGround * 11.0) - 0.5) * 0.05 * (1.0 - puddle));
    vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition));
    float spec = pow(max(dot(nn, hv), 0.0), mix(90.0, 900.0, puddle));
    ground += directionalLights[0].color * spec * ${GFX.wet.glint.toFixed(2)} * damp * lit;
    #endif
    // The wet ground ends here.
`;
/**
 * Flat ground keeps "how wet" in alpha. Damp stone darkens a little and mirrors the horizon at grazing angles;
 * puddles do it more. No cubemap, no second pass.
 */
const WET_FRAG = /* glsl */ `
if (vTileInfo.z > 0.5 && tileTexel.a > 0.01) {
  float wet = tileTexel.a * uWet;
  float facing = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
  float mirror = wet * (0.03 + 0.62 * pow(1.0 - facing, 4.0));
  vec3 asBefore = outgoingLight * (1.0 - 0.16 * wet) * (1.0 - mirror) + uSkyTint * mirror;
  if (uMirrorOn > 0.001 && normal.y > -2.0) {
${WET_GROUND}    outgoingLight = mix(asBefore, ground, uMirrorOn);
  } else {
    outgoingLight = asBefore;
  }
}
`;
/** GFX-CIRCUS: the baked city takes the sun's shadow only as far as the new picture applies. */
const SHADOW_MIX = (chunk: string): string =>
  chunk.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/, 'directLight.color *= ( directLight.visible && receiveShadow ) ? mix( 1.0, $1, uGfx ) : 1.0;');
/** Vehicles: only the paintwork (aTile.y = 1) takes the instance colour; paint and glass (2) pick up the sky at a glance. */
const VEHICLE_VERT = /* glsl */ `
#ifdef USE_INSTANCING_COLOR
if (aTile.y < 0.5 || aTile.y > 1.5) vColor.rgb = color.rgb;
#endif
`;
const LENS_FRAG = /* glsl */ `
diffuseColor.a *= smoothstep(${TRAFFIC_MODEL.lensFade.from.toFixed(2)}, ${TRAFFIC_MODEL.lensFade.to.toFixed(2)}, 1.0 / gl_FragCoord.w);
if (diffuseColor.a < 0.02) discard;
`;
const GLOSS_FRAG = /* glsl */ `
if (vTileInfo.y > 0.5) {
  vec3 look = normalize(vViewPosition);
  vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float rise = dot(reflect(-look, normal), up);
  float facing = clamp(dot(look, normal), 0.0, 1.0);
  float gloss = (vTileInfo.y > 1.5 ? ${LOOK.gloss.glass.toFixed(2)} : ${LOOK.gloss.paint.toFixed(2)}) * (0.25 + 0.75 * pow(1.0 - facing, 3.0)) * smoothstep(-0.05, 0.5, rise);
  outgoingLight = mix(outgoingLight, uSkyTint, gloss);
}
`;
/** Landmarks fade towards the haze but their upper parts never vanish into it; their feet do. */
const HAZE_FRAG = /* glsl */ `
#ifdef USE_FOG
float hazeMax = mix(1.0, ${LOOK.landmarkHaze.toFixed(2)}, smoothstep(${LOOK.landmarkHazeLow.toFixed(1)}, ${LOOK.landmarkHazeHigh.toFixed(1)}, vLandmarkY));
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(smoothstep(fogNear, fogFar, vFogDepth), hazeMax));
#endif
`;

/** Light added to what is there: the haze takes it away, it does not add its own colour (which showed the whole patch, step 68). */
const GLOW_FOG_FRAG = /* glsl */ `
#ifdef USE_FOG
gl_FragColor.rgb *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
#endif
`;

export interface LookOptions {
  /** Additive: fades out in the haze. */
  glow?: boolean;
  /** Use the city tile array (needs `uv` in UV_UNITS and `aTile`). */
  tiled?: boolean;
  /** Tile alpha is coverage: discard the gaps. */
  cutout?: boolean;
  /** Never glows (its alpha is a mask, not light). */
  matte?: boolean;
  /** Instanced character: `aLayer`, `aTint` and `aSkin` per instance. Implies matte. */
  figure?: boolean;
  /** Thin out (alpha to coverage) between these distances from the camera. */
  fade?: { from: number; to: number };
  /** Code-built vehicle: see VEHICLE_VERT. */
  vehicle?: boolean;
  /** Step 142: painted on the road, and wears off it. */
  paint?: boolean;
  /** Step 233: far trees are drawn with it: the sun comes through their crowns. */
  leafy?: boolean;
  /** Cap the fog so a landmark shows through the haze. */
  landmark?: boolean;
  /**
   * FB-1210-1: by distance from the lens, the pixels this model keeps while the next one takes over (`src/render/dissolve.ts`).
   * `in`: comes in over this band (a uniform: (-2, -1) is always in); `out`: gives way over this one.
   */
  band?: { in?: { value: THREE.Vector2 }; out?: readonly [number, number] };
}

/**
 * Patch a stock Three material (Lambert / Basic). Call once per material.
 */
export function applyLook<T extends THREE.Material>(material: T, opts: LookOptions = {}): T {
  const { tiled = false, cutout = false, landmark = false, figure = false, vehicle = false, glow = false, paint = false, leafy = false, fade, band } = opts;
  const matte = figure || (opts.matte ?? false);
  const lit = material instanceof THREE.MeshLambertMaterial;
  if (fade) material.alphaToCoverage = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lookUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${tiled ? TILE_VERT_PARS : ''}${figure ? FIGURE_VERT_PARS : ''}${landmark ? 'varying float vLandmarkY;\n' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${tiled ? TILE_VERT_MAIN : ''}${figure ? FIGURE_VERT_MAIN : ''}${landmark ? 'vLandmarkY = (modelMatrix * vec4(transformed, 1.0)).y;\n' : ''}`);
    if (vehicle) shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n${VEHICLE_VERT}`);
    if (band) {
      if (band.in) shader.uniforms.uBandIn = band.in;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBandDist;').replace('#include <project_vertex>', '#include <project_vertex>\nvBandDist = length(mvPosition.xyz);');
    }
    let f = shader.fragmentShader;
    if (tiled) {
      f = f
        .replace('#include <common>', `#include <common>\n${TILE_FRAG_PARS}${figure ? FIGURE_FRAG_PARS : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${TILE_FRAG_MAIN}${cutout ? TILE_FRAG_CUTOUT : ''}${matte || cutout ? '' : AWNING_FADE}${paint ? PAINT_WEAR : ''}${figure ? FIGURE_FRAG_MAIN : ''}`);
      if (lit && !cutout && !matte) {
        f = f.replace('#include <lights_fragment_begin>', SHADOW_MIX(THREE.ShaderChunk.lights_fragment_begin));
        f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${TILE_FRAG_GLOW}`).replace('#include <opaque_fragment>', `${vehicle ? GLOSS_FRAG : WET_FRAG}\n#include <opaque_fragment>`);
      }
    }
    if (leafy) shader.uniforms.uLeafNight = leafNight;
    if (leafy) f = f.replace('#include <common>', `#include <common>\n${LEAF_SUN_PARS}\n${LEAF_DULL_PARS}`).replace('#include <alphahash_fragment>', '#include <alphahash_fragment>\nif (lookLeaf > 0.5) diffuseColor.rgb = dulled(diffuseColor.rgb, uLeafNight);').replace('#include <lights_fragment_maps>', `${leafSun('lookLeaf > 0.5', GFX.tree.through.far)}\n#include <lights_fragment_maps>`);
    if (vehicle) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${LENS_FRAG}`);
    if (fade) {
      f = f.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(${fade.from.toFixed(1)}, ${fade.to.toFixed(1)}, 1.0 / gl_FragCoord.w);\nif (diffuseColor.a < 0.02) discard;\n`);
    }
    if (band) {
      const keep = [band.in ? 'bh >= smoothstep(uBandIn.x, uBandIn.y, vBandDist)' : '', band.out ? `bh < smoothstep(${band.out[0].toFixed(1)}, ${band.out[1].toFixed(1)}, vBandDist)` : ''].filter(Boolean).join(' || ');
      f = f
        .replace('#include <common>', `#include <common>\nvarying float vBandDist;\n${band.in ? 'uniform vec2 uBandIn;\n' : ''}${DISSOLVE_HASH}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n{ float bh = dissolveHash(); if (${keep || 'false'}) discard; }\n`);
    }
    if (landmark) f = f.replace('#include <common>', '#include <common>\nvarying float vLandmarkY;').replace('#include <fog_fragment>', HAZE_FRAG);
    if (glow) f = f.replace('#include <fog_fragment>', GLOW_FOG_FRAG);
    shader.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `look-${glow ? 'glow-' : ''}${paint ? 'paint-' : ''}${leafy ? 'leafy-' : ''}${tiled}-${cutout}-${landmark}-${matte}-${figure}-${vehicle}-${fade ? `${fade.from}_${fade.to}` : ''}-${band ? `${band.in ? 'in' : ''}_${band.out?.join('_') ?? ''}` : ''}`;
  material.needsUpdate = true;
  // Step 129: whoever moves takes the light of the street lamps.
  if (lit && (figure || vehicle)) lampLit(material);
  return material;
}

/** The last of a wet stone's shader (`wetStone`, `wornPaint`): the water on it, once all the light is in. */
const underWater = (road: boolean, tar: boolean): string => `if (uMirrorOn > 0.001) {
    float lookTar = ${road ? '1.0' : '0.0'};
    ${tar ? 'outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;' : 'vec2 lookWorn = vec2(0.0);'}
    float lookPond = 0.0;
    float facing = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
${WET_GROUND}
    // Step 238: water lies on a stone's top, not down its side.
    float lookUp = smoothstep(0.5, 0.9, abs(dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))));
    outgoingLight = mix(outgoingLight, ground, uMirrorOn * lookUp);
}
#include <opaque_fragment>`;

/**
 * GFX-MAP, step 80: the hand-built street's own stone, wet as the city's ground is (`WET_GROUND`): `road` takes standing
 * water as tarmac does, slabs less; `tar` (step 160): it is the road itself, and takes the city's tar and only the light the
 * city's takes, so that no line shows where the two meet; `slabs` (step 246): its picture is `paving`, each slab of it its own stone. Only in the new picture; otherwise as it was. Call once a material, before `dissolvable`.
 */
export function wetStone<T extends THREE.MeshStandardMaterial>(material: T, road: boolean, tar = false, slabs = false): T {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uMirror: lookUniforms.uMirror, uMirrorMatrix: lookUniforms.uMirrorMatrix, uMirrorOn: lookUniforms.uMirrorOn, ...waterUniforms });
    if (slabs) shader.uniforms.uGfx = lookUniforms.uGfx;
    if (tar) Object.assign(shader.uniforms, { uTar: lookUniforms.uTar, uGfx: lookUniforms.uGfx, ...trackUniforms });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\nuniform sampler2D uMirror;\nuniform mat4 uMirrorMatrix;\nuniform float uMirrorOn;\n${NOISE}${WATER_GLSL}${tar ? `uniform sampler2D uTar;\nuniform float uGfx;\nvec2 lookWorn = vec2(0.0);\n${TRACKS_GLSL}` : ''}${slabs ? `uniform float uGfx;\n${SLABS_GLSL}` : ''}`)
      .replace('#include <opaque_fragment>', underWater(road, tar));
    if (slabs)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n#ifdef USE_MAP\n{ vec2 on = vMapUv * ${GFX.slabs.metres.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, slabWear(on, diffuseColor.rgb, fwidth(on)), uGfx); }\n#endif`,
      );
    if (tar)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', `vec4 tileTexel = vec4(texture(uTar, vGround / 5.0).rgb * 1.18, 1.0);\n${TAR}diffuseColor.rgb *= tileTexel.rgb;`)
        .replace('#include <normal_fragment_maps>', '');
  };
  material.customProgramCacheKey = () => `wet-${road}-${tar}-${slabs}`;
  // Step 183: for the rider's lamp and the mirror under a street lamp's patch; it lies on the ground, so it takes no more light from this.
  return lampLit(material, 'wall');
}

/** GFX-MAP, step 246: lines laid as their own thin faces wear off as the city's do (`PAINT_WEAR`): what is gone is seen through. Step 251: and they are as wet as the road. */
export function wornPaint<T extends THREE.MeshStandardMaterial>(material: T): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGfx: lookUniforms.uGfx, uMirror: lookUniforms.uMirror, uMirrorMatrix: lookUniforms.uMirrorMatrix, uMirrorOn: lookUniforms.uMirrorOn, ...waterUniforms, ...trackUniforms });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\nuniform float uGfx;\nuniform sampler2D uMirror;\nuniform mat4 uMirrorMatrix;\nuniform float uMirrorOn;\n${NOISE}${WATER_GLSL}${TRACKS_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uGfx > 0.0) {
  vec2 w = fwidth(vGround);
${CHIPS}
  diffuseColor.rgb *= 1.0 - ${CHIP.grime.toFixed(2)} * gfxNoise(vGround / 1.7 + 5.0) * uGfx;
  diffuseColor.a *= 1.0 - gone;
}`)
      .replace('#include <opaque_fragment>', underWater(true, false));
  };
  material.customProgramCacheKey = () => 'worn-paint';
  // Step 251: and under the lamps' patch the mirror in it is held down as the road's is.
  return lampLit(material, 'wall');
}

/** Upscale of the offscreen target (bilinear), with optional grain. Only used away from native resolution, or for grain. */
export const BLIT = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tScene;
    uniform float uGrain;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0);
      #include <colorspace_fragment>
      float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor.rgb += n * uGrain;
    }
  `,
};

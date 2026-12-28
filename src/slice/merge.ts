import { giveBack } from '../core/giveBack';
import * as THREE from 'three';
import { DISSOLVE, DRESSING, GFX } from '../config';
import { dissolveTime } from '../render/dissolve';
import { lampLit } from '../render/lampMap';
import { NOISE } from '../render/look';
import { spendPicture } from './slim';
import { shopLamps } from './boardLight';
import { SWING_VERTEX } from './swing';
import { type Surface, letGo } from './textures';
import { WALL_WEAR_GLSL } from './wear';
import { SLATS_GLSL } from './slats';
import { STRIPED, STRIPES_FRAGMENT, STRIPES_VERTEX } from './stripes';

/**
 * GFX-MAP: fewer draws for a block of rebuilt street. A block was a mesh a material, twenty to thirty of them, and most of
 * those materials differ only in which three pictures they read and three numbers. Here they become two:
 * - `surf`: every plain surface (stone, brick, render, metal, paint, plastic...). The pictures are layers of three array
 *   textures; which layer, the roughness and the metalness (-1: cloth that is taken in at night) ride on each vertex (`aSurf`: layer, roughness, metalness, 1 if it melts
 *   away right at the lens: `userData.lensClear`; 2 if it swings, 3 if it is cloth and does both, 4 if it goes round: `swing.ts`).
 * - `unlit`: every unlit one (lit rooms, lamps, bulbs). `aSurf.x` picks its brightness from a short list that follows the
 *   originals' colours (they are still what the day and night code sets).
 * Glass, signs and anything with a colour, glow or picture of its own keep their own material.
 */
export interface MergeTo {
  /** Name of the material it is drawn with instead. */
  to: string;
  /** `aSurf` for every vertex made in it. */
  data: readonly [number, number, number, number];
  /** What its pictures' `repeat` was: the UVs are multiplied by it, since one material cannot repeat each differently. */
  repeat?: readonly [number, number];
}
export type MergePlan = ReadonlyMap<string, MergeTo>;

export interface SurfLayer {
  map: THREE.Texture;
  /** Null: flat, and as rough as the material says (a painted panel). */
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
}

export interface Planned {
  plan: Map<string, MergeTo>;
  /** Layer 1 onwards (layer 0 is blank: no picture, flat, as rough as the vertex says). */
  layers: SurfLayer[];
  /** The unlit materials, in the order of their number. */
  unlit: string[];
}

const WHITE = 0xffffff;

/** Which of these can share a draw, and with what numbers. Pure: reads the materials, makes nothing. */
export function planFor(materials: ReadonlyMap<string, THREE.Material>, pictures: readonly string[] = GFX.merge.pictures, size: number = GFX.merge.size): Planned {
  const plan = new Map<string, MergeTo>();
  const layers: SurfLayer[] = [];
  const unlit: string[] = [];
  for (const [name, m] of materials) {
    // One that does something of its own in its shader (`own`: a tree's leaves, cut out there) cannot be lent another's.
    if (m.userData.own === true || m.transparent || m.side !== THREE.DoubleSide || !m.vertexColors || m.polygonOffset) continue;
    if (m.constructor === THREE.MeshBasicMaterial) {
      const b = m as THREE.MeshBasicMaterial;
      if (b.map) continue;
      plan.set(name, { to: 'unlit', data: [unlit.push(name) - 1, b.userData.slats === true ? 1 : 0, 0, b.userData.turns === true ? 4 : 0] });
      continue;
    }
    if (m.constructor !== THREE.MeshStandardMaterial) continue;
    const s = m as THREE.MeshStandardMaterial;
    if (s.color.getHex() !== WHITE || s.emissive.getHex() !== 0 || s.emissiveMap || s.metalnessMap || s.alphaMap || s.aoMap) continue;
    const data = (layer: number): [number, number, number, number] => [layer, s.roughness, s.userData.goesIn === true ? -1 : s.metalness, s.userData.turns === true ? 4 : s.userData.striped === true ? (s.userData.swings === true ? STRIPED.blown : STRIPED.still) : s.userData.swings === true ? (s.userData.lensClear === true ? 3 : 2) : s.userData.lensClear === true ? 1 : 0];
    if (!s.map && !s.normalMap && !s.roughnessMap) {
      plan.set(name, { to: 'surf', data: data(0) });
      continue;
    }
    // A picture alone takes a layer of its own only when named: there are over a hundred signs and posters.
    if (!s.map || (s.normalMap ? !s.roughnessMap : s.roughnessMap || !pictures.includes(name))) continue;
    // Much finer than a layer (the paving and the tarmac, at twice the size each way): it keeps its own material.
    const px = s.map.image as { width?: number; height?: number } | null;
    if (px?.width && px.height && px.width * px.height > size * size * GFX.merge.finer) continue;
    let i = layers.findIndex((l) => l.map === s.map && l.normalMap === s.normalMap && l.roughnessMap === s.roughnessMap);
    if (i < 0) i = layers.push({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap }) - 1;
    plan.set(name, { to: 'surf', data: data(i + 1), repeat: [s.map.repeat.x, s.map.repeat.y] });
  }
  return { plan, layers, unlit };
}

/**
 * Every layer filled with `blank`. Every layer, since one whose material has no picture of this kind (a painted panel, or a
 * sign with no normal or roughness picture) reads it: left at nought it was a mirror with a bent normal.
 */
export function blankStack(size: number, depth: number, blank: readonly [number, number, number], grey: boolean): Uint8Array {
  const ch = grey ? 1 : 4;
  const data = new Uint8Array(size * size * ch * depth);
  if (grey) return data.fill(blank[0]);
  for (let i = 0; i < size * size * depth; i++) {
    data[i * 4] = blank[0];
    data[i * 4 + 1] = blank[1];
    data[i * 4 + 2] = blank[2];
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** How much of the weather each layer takes (`GFX.wallWear.walls`), layer 0 first. */
export function wallShares(plan: MergePlan, layers: number): number[] {
  const out = new Array<number>(layers).fill(0);
  for (const [name, share] of Object.entries(GFX.wallWear.walls)) {
    const to = plan.get(name);
    if (to?.to === 'surf' && to.data[0] > 0) out[to.data[0]] = share;
  }
  return out;
}

/** One picture of every layer, all the same size, stacked: layer 0, and any layer with no picture, filled with `blank`. Rows are turned over, as a canvas texture's are. */
function pile(pictures: readonly (THREE.Texture | null)[], size: number, blank: readonly [number, number, number], grey: boolean): Uint8Array {
  const depth = pictures.length + 1;
  const ch = grey ? 1 : 4;
  const data = blankStack(size, depth, blank, grey);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  pictures.forEach((t, k) => {
    if (!t) return;
    g.clearRect(0, 0, size, size);
    g.drawImage(t.image as CanvasImageSource, 0, 0, size, size);
    const px = g.getImageData(0, 0, size, size).data;
    const at = (k + 1) * size * size * ch;
    for (let y = 0; y < size; y++) {
      const row = (size - 1 - y) * size * 4;
      if (grey) for (let x = 0; x < size; x++) data[at + y * size + x] = px[row + x * 4]!;
      else data.set(px.subarray(row, row + size * 4), at + y * size * 4);
    }
    giveBack(px);
  });
  return data;
}

/** `pile` as a picture for the graphics card; `again` makes it anew after the card has lost it (step 145: it is not kept here). */
function stack(pictures: readonly (THREE.Texture | null)[], size: number, blank: readonly [number, number, number], srgb: boolean, grey = false): { value: THREE.DataArrayTexture; again: () => void } {
  const make = (): Uint8Array => pile(pictures, size, blank, grey);
  const t = new THREE.DataArrayTexture(make() as Uint8Array<ArrayBuffer>, size, size, pictures.length + 1);
  t.format = grey ? THREE.RedFormat : THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = GFX.merge.anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return { value: t, again: spendPicture(t, make) };
}

/** A one-pixel picture: there so that the stock shader takes the path that reads one. */
function dot(r: number, g: number, b: number, srgb: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** An awning (step 75) right before the lens gives way a pixel at a time, by the same screen pattern as every other (`dissolve.ts`). */
export const SURF_LENS = `if (((vSurf.w > 0.5 && vSurf.w < 1.5) || vSurf.w > 2.5) && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= smoothstep(${DISSOLVE.lens.gone.toFixed(2)}, ${DISSOLVE.lens.whole.toFixed(2)}, 1.0 / gl_FragCoord.w)) discard;`;

/** Step 556: the awning of a shop that shuts goes in with its shutter coming down, by the same pattern (`aSurf.z` -1). */
export const SURF_IN = 'if (vSurf.z < -0.5 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uShopLamps) discard;';

const layer = 'floor(vSurf.x + 0.5)';
/**
 * The stock fragment chunks `surf` changes: chunk, the line it has, what goes there instead, and what follows the chunk.
 * (The roughness stack is one channel, so it is read as grey.) `tests/merge.test.ts` checks that every line is still there.
 */
export const SWAPS: readonly (readonly [chunk: keyof typeof THREE.ShaderChunk, find: string, put: string, after: string])[] = [
  ['map_fragment', 'texture2D( map, vMapUv )', `texture( uSurfMap, vec3( vMapUv, ${layer} ) )`, ''],
  ['normal_fragment_maps', 'texture2D( normalMap, vNormalMapUv )', `texture( uSurfNormal, vec3( vNormalMapUv, ${layer} ) )`, ''],
  ['roughnessmap_fragment', 'texture2D( roughnessMap, vRoughnessMapUv )', `texture( uSurfRough, vec3( vRoughnessMapUv, ${layer} ) ).rrrr`, 'roughnessFactor *= vSurf.y;'],
  ['metalnessmap_fragment', 'metalnessFactor', 'metalnessFactor', 'metalnessFactor = max(vSurf.z, 0.0);'],
];

/**
 * Adds `surf` and `unlit` to the library and returns the plan to build kits to, and `sync` to call once a frame (the
 * unlit brightnesses follow the originals), and `anew` for when the graphics card has lost everything. In a browser only: the array textures are read back from the canvases.
 */
export function mergeMaterials(materials: Map<string, THREE.Material>): { plan: Map<string, MergeTo>; sync: () => void; anew: () => void } {
  const { plan, layers, unlit } = planFor(materials);
  const size = GFX.merge.size;
  const maps = stack(layers.map((l) => l.map), size, [255, 255, 255], true);
  const normals = stack(layers.map((l) => l.normalMap), size, [128, 128, 255], false);
  const roughs = stack(layers.map((l) => l.roughnessMap), size, [255, 255, 255], false, true);

  const surf = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, metalness: 0, envMapIntensity: 1, map: dot(255, 255, 255, true), normalMap: dot(128, 128, 255, false), roughnessMap: dot(255, 255, 255, false) });
  const takes = wallShares(plan, layers.length + 1);
  const wallPars = `\n${NOISE}${WALL_WEAR_GLSL}const float SURF_WALL[${takes.length}] = float[](${takes.map((v) => v.toFixed(2)).join(', ')});`;
  surf.onBeforeCompile = (shader) => {
    shader.uniforms.uSurfMap = maps;
    shader.uniforms.uSurfNormal = normals;
    shader.uniforms.uSurfRough = roughs;
    shader.uniforms.uShopLamps = shopLamps;
    shader.uniforms.uSwingTime = dissolveTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwingTime;\nattribute vec4 aSurf;\nvarying vec4 vSurf;\nvarying vec2 vStripe;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSurf = aSurf;${STRIPES_VERTEX}${SWING_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray uSurfMap;\nuniform sampler2DArray uSurfNormal;\nuniform sampler2DArray uSurfRough;\nuniform float uShopLamps;\nvarying vec4 vSurf;\nvarying vec2 vStripe;' + wallPars)
      // Step 147: (`vLampAt`, where in the world this is, comes with the lamps below.)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat wallTakes = vSurf.w < 0.5 ? SURF_WALL[int(vSurf.x + 0.5)] : 0.0;\nfloat wallLost = wallWear(vLampAt) * wallTakes;\ndiffuseColor.rgb *= 1.0 - wallLost * vec3(0.94, 1.0, 1.1);' + STRIPES_FRAGMENT);
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${SURF_LENS}\n${SURF_IN}`);
    for (const [chunk, find, put, after] of SWAPS) shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, `${THREE.ShaderChunk[chunk].replaceAll(find, put)}\n${after}`);
  };
  surf.customProgramCacheKey = () => 'slice-surf';
  // Step 131: a wall by a street lamp is lit by it.
  // Step 151: and comes through cloth (`aSurf.w` 1 or 3).
  const { cloth, wall, wallRound } = DRESSING.lampLit;
  const either = (a: number, b: number): string => `((vSurf.w > 0.5 && vSurf.w < 1.5) || vSurf.w > 2.5 ? ${a.toFixed(3)} : ${b.toFixed(3)})`;
  lampLit(surf, 'wall', { round: either(cloth.round, wallRound), much: either(cloth.much, wall) });
  (surf as THREE.Material & { defaultAttributeValues?: Record<string, number[]> }).defaultAttributeValues = { aSurf: [0, 1, 0, 0] };

  const levels = { value: new Float32Array(Math.max(1, unlit.length)).fill(1) };
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  glow.onBeforeCompile = (shader) => {
    shader.uniforms.uSurfLevel = levels;
    shader.uniforms.uSwingTime = dissolveTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwingTime;\nattribute vec4 aSurf;\nvarying float vSurfLevel;\nvarying vec2 vSlat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSurfLevel = aSurf.x;\nvSlat = vec2(aSurf.y, uv.y);${SWING_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uSurfLevel[${levels.value.length}];\nvarying float vSurfLevel;\nvarying vec2 vSlat;${SLATS_GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat slat = slatAt(vSlat.y);\ndiffuseColor.rgb *= uSurfLevel[int(vSurfLevel + 0.5)] * (vSlat.x > 0.5 ? slat : 1.0);');
  };
  glow.customProgramCacheKey = () => `slice-unlit-${levels.value.length}`;
  (glow as THREE.Material & { defaultAttributeValues?: Record<string, number[]> }).defaultAttributeValues = { aSurf: [0, 0, 0, 0] };

  materials.set('surf', surf);
  materials.set('unlit', glow);
  const sources = unlit.map((n) => materials.get(n) as THREE.MeshBasicMaterial);
  const sync = (): void => {
    // The originals are grey levels (`Slice.update` sets them with `setScalar`).
    for (let i = 0; i < sources.length; i++) levels.value[i] = sources[i]!.color.r;
  };
  sync();
  // Step 203: the walls are in the stack now, and painted again should it have to be made again.
  const spare = (): (() => void)[] => GFX.merge.walls.filter((n) => plan.get(n)?.to === 'surf').flatMap((n) => letGo(materials.get(n) as unknown as Surface) ?? []);
  let paint = spare();
  const anew = (): void => {
    for (const p of paint) p();
    for (const s of [maps, normals, roughs]) s.again();
    paint = spare();
  };
  return { plan, sync, anew };
}

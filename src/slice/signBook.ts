import * as THREE from 'three';
import { TOUCH } from '../core/device';
import { giveBack } from '../core/giveBack';
import { GFX } from '../config';
import { dissolvable } from '../render/dissolve';
import { lampLit } from '../render/lampMap';
import { BOARD_LIGHT_GLSL, shopLamps } from './boardLight';
import type { MergeTo } from './merge';

const layer = 'floor(vSurf.x + 0.5)';
/** The stock fragment chunks a book of signs changes: chunk, the line it has, what goes there instead. */
export const SIGN_SWAPS: readonly (readonly [chunk: keyof typeof THREE.ShaderChunk, find: string, put: string])[] = [
  ['map_fragment', 'texture2D( map, vMapUv )', `texture( uSigns, vec3( vMapUv, ${layer} ) )`],
  ['emissivemap_fragment', 'texture2D( emissiveMap, vEmissiveMapUv )', `texture( uSigns, vec3( vEmissiveMapUv, ${layer} ) )`],
];

/** A one-pixel picture: there so that the stock shader takes the path that reads one. */
function dot(): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * MOBILE (D-057): a book's sheets on a phone: each is here only until the card has it (a whole book is 17 MB, and was kept twice).
 * It stands where three looks for all of them in a row, and only ever takes the ones that are new (`addLayerUpdate`).
 */
export class Sheets {
  readonly BYTES_PER_ELEMENT = 1;
  private readonly held = new Map<number, Uint8Array<ArrayBuffer>>();

  constructor(private readonly bytes: number) {}

  sheet(at: number): Uint8Array<ArrayBuffer> {
    let s = this.held.get(at);
    if (!s) this.held.set(at, (s = new Uint8Array(this.bytes)));
    return s;
  }

  subarray(from: number): Uint8Array<ArrayBuffer> {
    return this.sheet(from / this.bytes);
  }

  gone(): void {
    giveBack(...this.held.values());
    this.held.clear();
  }
}

/**
 * GFX-MAP: the lettered fascias (`Town.sign`) were a material each, so a draw each in every block of shops. They are made
 * as the town is built, so they cannot be stacked once at load like the surfaces (`merge.ts`): here each takes the next
 * layer of an array texture as it is made, and only that layer is sent. A full book is followed by another (`signs0`,
 * `signs1`...), so a block's fascias are a draw a book, usually one. The sign's own material stays in the library: the
 * plan sends kits built to it here; whatever is built without the plan draws it as before.
 */
export class SignBook {
  readonly textures: THREE.DataArrayTexture[] = [];
  private count = 0;

  constructor(
    private readonly mats: Map<string, THREE.Material>,
    private readonly plan: Map<string, MergeTo>,
    private readonly size: { w: number; h: number; layers: number } = GFX.merge.signs,
    /** How many signs the first book has room for (step 638). */
    private readonly first = size.layers,
  ) {}

  /** Step 31: open the first book now, so that its material is there to have its shader made at load (`src/gfx/warm.ts`). */
  ready(like: THREE.MeshStandardMaterial): void {
    if (!this.textures[0]) this.open(0, like);
  }

  /** `pixels`: the sign as a canvas gives it (RGBA, top row first). False if it is not the size the books are. */
  add(key: string, pixels: Uint8ClampedArray, w: number, h: number, like: THREE.MeshStandardMaterial): boolean {
    if (this.plan.has(key)) return true;
    const { w: W, h: H, layers } = this.size;
    if (w !== W || h !== H || pixels.length !== W * H * 4) return false;
    const past = this.count - this.first;
    const book = past < 0 ? 0 : 1 + Math.floor(past / layers);
    const at = past < 0 ? this.count : past % layers;
    this.count++;
    if (!this.textures[book]) this.open(book, like);
    const t = this.textures[book]!;
    const data = t.image.data as Uint8Array | Sheets;
    const [into, from] = data instanceof Sheets ? [data.sheet(at), 0] : [data, at];
    for (let y = 0; y < H; y++) into.set(pixels.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), (from * H + y) * W * 4);
    t.addLayerUpdate(at);
    t.needsUpdate = true;
    this.plan.set(key, { to: `signs${book}`, data: [at, like.roughness, like.metalness, 0] });
    return true;
  }

  private open(book: number, like: THREE.MeshStandardMaterial): void {
    const { w, h } = this.size;
    const layers = book ? this.size.layers : this.first;
    const sheets = TOUCH ? new Sheets(w * h * 4) : null;
    const t = new THREE.DataArrayTexture((sheets as unknown as Uint8Array<ArrayBuffer>) ?? new Uint8Array(w * h * 4 * layers), w, h, layers);
    if (sheets) t.onUpdate = () => sheets.gone();
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = GFX.merge.anisotropy;
    this.textures[book] = t;
    const uniform = { value: t };
    const one = dot();
    const m = new THREE.MeshStandardMaterial({ map: one, emissiveMap: one, emissive: 0xffffff, emissiveIntensity: like.emissiveIntensity, roughness: like.roughness, metalness: like.metalness, envMapIntensity: like.envMapIntensity, side: THREE.DoubleSide, vertexColors: true });
    // Day and night set the glow of whatever says it glows (`Slice.update`).
    m.userData.glows = GFX.merge.signGlows;
    // Step 637: painted on boards that throw the shadow themselves (sixteen draws a frame that could not be seen).
    m.userData.flat = true;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uSigns = uniform;
      shader.uniforms.uShopLamps = shopLamps;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aSurf;\nvarying vec4 vSurf;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray uSigns;\nvarying vec4 vSurf;' + BOARD_LIGHT_GLSL);
      // Step 519: a board's colour says where its lamps are.
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= boardLight( vColor.rgb );');
      for (const [chunk, find, put] of SIGN_SWAPS) shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, THREE.ShaderChunk[chunk].replaceAll(find, put));
    };
    m.customProgramCacheKey = () => 'slice-signs-lamps';
    // Step 249: the lamp that lights the wall lights its fascia.
    lampLit(m, 'wall');
    dissolvable(m);
    this.mats.set(`signs${book}`, m);
  }
}

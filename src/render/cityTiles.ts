import { letGoOfNumbers } from './spent';
import * as THREE from 'three';
import { download } from '../core/download';
import { giveBack } from '../core/giveBack';
import { GFX, LOOK } from '../config';
import { SHEET, SHEET_ROWS, TILES } from '../map/tiles';
import { lookUniforms } from './look';

const texUrl = (file: string): string => `${import.meta.env.BASE_URL}assets/tex/${file}`;

/** A sheet's pixels, handed over a row of tiles at a time: the whole of one is 70 MB, and there are two (MOBILE). */
async function pixels(file: string, row: (px: Uint8ClampedArray, row: number) => void): Promise<void> {
  const bitmap = await download(texUrl(file), async (r) => createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }));
  const width = SHEET.columns * SHEET.size;
  const height = SHEET_ROWS * SHEET.size;
  if (bitmap.width !== width || bitmap.height !== height) throw new Error(`${file} is ${bitmap.width}x${bitmap.height}, expected ${width}x${height}. Run "npm run bake-map".`);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = SHEET.size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas is not available for the city tiles');
  for (let r = 0; r < SHEET_ROWS; r++) {
    ctx.clearRect(0, 0, width, SHEET.size);
    ctx.drawImage(bitmap, 0, -r * SHEET.size);
    const px = ctx.getImageData(0, 0, width, SHEET.size).data;
    row(px, r);
    giveBack(px);
  }
  bitmap.close();
  canvas.width = canvas.height = 0;
}

/** MOBILE: square tiles of `n` px, one after another, at half the size each way. */
export function halved(from: Uint8Array, n: number, layers: number): Uint8Array<ArrayBuffer> {
  const h = n / 2;
  const out = new Uint8Array(h * h * 4 * layers);
  let o = 0;
  for (let l = 0; l < layers; l++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < h; x++) {
        const a = (l * n * n + y * 2 * n + x * 2) * 4;
        for (let c = 0; c < 4; c++, o++) out[o] = (from[a + c]! + from[a + 4 + c]! + from[a + n * 4 + c]! + from[a + n * 4 + 4 + c]! + 2) >> 2;
      }
  return out;
}

/**
 * Slice the painted sheet into a texture array, one layer per tile, so every tile can repeat along a
 * wall without bleeding into its neighbours. RGB is albedo (sRGB), alpha is the night glow mask.
 */
export async function loadCityTiles(): Promise<void> {
  const n = SHEET.size;
  const stride = SHEET.columns * n;
  const share: number = GFX.tiles;
  const size = share < 1 ? n / 2 : n;
  const data = new Uint8Array(size * size * 4 * TILES.length);
  /** One tile the right way up (v = 0 is the bottom), of `channels` from `from`; what is not read stays nought. */
  const tile = new Uint8Array(n * n * 4);
  const read = (to: number, channels: number) => (px: Uint8ClampedArray, row: number): void => {
    for (let column = 0; column < SHEET.columns; column++) {
      const layer = row * SHEET.columns + column;
      if (layer >= TILES.length) return;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const s = (y * stride + column * n + x) * 4;
          const d = ((n - 1 - y) * n + x) * 4;
          for (let c = 0; c < channels; c++) tile[d + c] = px[s + c]!;
        }
      const out = share < 1 ? halved(tile, n, 1) : tile;
      const at = layer * size * size * 4;
      for (let i = 0; i < size * size * 4; i += 4) for (let c = 0; c < channels; c++) data[at + i + to + c] = out[i + c]!;
    }
  };
  await pixels('city-albedo.png', read(0, 3));
  await pixels('city-glow.png', read(3, 1));
  const tex = new THREE.DataArrayTexture(data, size, size, TILES.length);
  tex.format = THREE.RGBAFormat;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = LOOK.anisotropy;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  // (MOBILE: not kept here once the card has it; a phone that loses its picture starts again.)
  if (share < 1) letGoOfNumbers(tex);
  lookUniforms.uTiles.value = tex;
}

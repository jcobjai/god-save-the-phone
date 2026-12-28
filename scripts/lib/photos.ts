/**
 * CC0 photographs (data/textures, Poly Haven) as graded detail: a photo contributes its grain, joints and stains relative to
 * its own average, and the game's palette supplies the colour.
 */
import { readFileSync } from 'node:fs';
import { decodePng } from './png';

type C = readonly [number, number, number];
interface Photo {
  size: number;
  rgb: Uint8Array;
  mean: C;
}
const cache = new Map<string, Photo>();

function load(name: string): Photo {
  let p = cache.get(name);
  if (!p) {
    const { width, rgb } = decodePng(readFileSync(`data/textures/${name}.png`));
    const sum = [0, 0, 0];
    for (let i = 0; i < rgb.length; i++) sum[i % 3]! += rgb[i]!;
    const n = rgb.length / 3;
    p = { size: width, rgb, mean: [sum[0]! / n, sum[1]! / n, sum[2]! / n] };
    cache.set(name, p);
  }
  return p;
}

export interface Grade {
  /** Repeats across / down the tile. */
  repeat: readonly [number, number];
  /** Strength of light-dark detail (1 = as photographed) and of the photo's own colour variation. */
  contrast: number;
  hue: number;
}

/** Multiplier on a base colour at (u, v) in 0..1 of the tile, bilinear. */
export function photoDetail(name: string, u: number, v: number, g: Grade): C {
  const p = load(name);
  const fx = ((((u * g.repeat[0]) % 1) + 1) % 1) * p.size;
  const fy = ((((v * g.repeat[1]) % 1) + 1) % 1) * p.size;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const at = (x: number, y: number, k: number): number => p.rgb[((y % p.size) * p.size + (x % p.size)) * 3 + k]!;
  const c = [0, 1, 2].map((k) => (at(x0, y0, k) * (1 - tx) + at(x0 + 1, y0, k) * tx) * (1 - ty) + (at(x0, y0 + 1, k) * (1 - tx) + at(x0 + 1, y0 + 1, k) * tx) * ty);
  const lum = (c[0]! * 0.3 + c[1]! * 0.59 + c[2]! * 0.11) / (p.mean[0] * 0.3 + p.mean[1] * 0.59 + p.mean[2] * 0.11);
  const l = Math.max(0.25, 1 + (lum - 1) * g.contrast);
  return [0, 1, 2].map((k) => l * (1 + (c[k]! / p.mean[k]! / Math.max(lum, 0.05) - 1) * g.hue)) as unknown as C;
}

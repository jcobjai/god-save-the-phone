import { giveBack } from '../core/giveBack';
import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { halve } from '../people/pictures';
import { SLABS } from '../render/slabs';

/**
 * High-resolution surfaces for the detailed stretch, painted at load: colour, height (turned into a normal map) and roughness.
 * Everything here is drawn by code; nothing is photographed.
 */
export interface Surface {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

type RGB = readonly [number, number, number];
const clamp = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Smooth tiling value noise, several octaves, 0..1. */
function noise(w: number, h: number, cells: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(w * h);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const nx = cells << o;
    const ny = Math.max(1, Math.round((nx * h) / w));
    const r = new Rng(seed + o * 101);
    const grid = Float32Array.from({ length: nx * ny }, () => r.next());
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * ny;
      const y0 = Math.floor(fy);
      let ty = fy - y0;
      ty = ty * ty * (3 - 2 * ty);
      const a = (y0 % ny) * nx;
      const b = ((y0 + 1) % ny) * nx;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * nx;
        const x0 = Math.floor(fx);
        let tx = fx - x0;
        tx = tx * tx * (3 - 2 * tx);
        const i = x0 % nx;
        const j = (x0 + 1) % nx;
        const top = grid[a + i]! + (grid[a + j]! - grid[a + i]!) * tx;
        const bot = grid[b + i]! + (grid[b + j]! - grid[b + i]!) * tx;
        out[y * w + x]! += (top + (bot - top) * ty) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

/** Working planes for one surface. */
class Plate {
  readonly rgb: Float32Array;
  readonly height: Float32Array;
  readonly rough: Float32Array;
  constructor(
    readonly w: number,
    readonly h: number,
    base: RGB,
    rough: number,
  ) {
    const n = w * h;
    this.rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.rgb.set(base, i * 3);
    this.height = new Float32Array(n);
    this.rough = new Float32Array(n).fill(rough);
  }
  /** Visit a wrapped rectangle: (index, across 0..1, up 0..1). */
  rect(x: number, y: number, w: number, h: number, f: (i: number, u: number, v: number) => void): void {
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let j = Math.round(y); j < y1; j++)
      for (let i = Math.round(x); i < x1; i++) f((((j % this.h) + this.h) % this.h) * this.w + (((i % this.w) + this.w) % this.w), (i - x) / w, (j - y) / h);
  }
  scale(i: number, k: number): void {
    this.rgb[i * 3]! *= k;
    this.rgb[i * 3 + 1]! *= k;
    this.rgb[i * 3 + 2]! *= k;
  }
  paint(i: number, c: RGB, k = 1): void {
    for (let n = 0; n < 3; n++) this.rgb[i * 3 + n] = this.rgb[i * 3 + n]! * (1 - k) + c[n]! * k;
  }
  /** Grain over everything: how much it shades and how much it stands up. */
  grain(cells: number, octaves: number, shade: number, rise: number, seed: number): void {
    const n = noise(this.w, this.h, cells, octaves, seed);
    for (let i = 0; i < n.length; i++) {
      this.scale(i, 1 + (n[i]! - 0.5) * 2 * shade);
      this.height[i]! += (n[i]! - 0.5) * rise;
    }
  }
  speckle(amount: number, seed: number): void {
    const r = new Rng(seed);
    for (let i = 0; i < this.height.length; i++) {
      const k = r.next() - 0.5;
      this.scale(i, 1 + k * amount);
      this.height[i]! += k * amount * 0.4;
    }
  }
  bake(metresW: number, metresH: number, bump: number): Surface {
    const { w, h } = this;
    const a = new Uint8ClampedArray(w * h * 4);
    const b = new Uint8ClampedArray(w * h * 4);
    const c = new Uint8ClampedArray(w * h * 4);
    const H = this.height;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const k = i * 4;
        for (let n = 0; n < 3; n++) a[k + n] = clamp(this.rgb[i * 3 + n]!);
        a[k + 3] = b[k + 3] = c[k + 3] = 255;
        const dx = (H[y * w + ((x + w - 1) % w)]! - H[y * w + ((x + 1) % w)]!) * bump;
        // Canvas rows run downwards, so this is already "up is positive" once flipped.
        const dy = (H[((y + 1) % h) * w + x]! - H[((y + h - 1) % h) * w + x]!) * bump;
        const l = 1 / Math.hypot(dx, dy, 1);
        b[k] = (dx * l * 0.5 + 0.5) * 255;
        b[k + 1] = (dy * l * 0.5 + 0.5) * 255;
        b[k + 2] = (l * 0.5 + 0.5) * 255;
        c[k] = c[k + 1] = c[k + 2] = clamp(this.rough[i]! * 255);
      }
    const raw: Raw = { w, h, metresW, metresH, map: a, normal: b, rough: c };
    if (caught) {
      // Painting to plain numbers (`rawOf`): no canvas is made, and nobody reads what is returned.
      caught.push(raw);
      return NOTHING;
    }
    return surfaceOf(raw);
  }
}

/** A painted surface as plain numbers: what the other thread hands back (GFX-MAP, step 53). */
export interface Raw {
  w: number;
  h: number;
  metresW: number;
  metresH: number;
  map: Uint8ClampedArray<ArrayBuffer>;
  normal: Uint8ClampedArray<ArrayBuffer>;
  rough: Uint8ClampedArray<ArrayBuffer>;
  /** MOBILE: already `lessened`. */
  less?: boolean;
}
/** One call of a painter: which, and what it was given (plain values only). */
export interface PaintCall {
  kind: string;
  args: unknown[];
}
const NOTHING = { map: null, normalMap: null, roughnessMap: null } as unknown as Surface;
let caught: Raw[] | null = null;
let listing: PaintCall[] | null = null;
const ready = new Map<string, Raw>();
const keyOf = (c: PaintCall): string => `${c.kind}:${JSON.stringify(c.args)}`;

/** MOBILE: a picture at the size this machine has room for. */
function smaller(c: HTMLCanvasElement, share: number): HTMLCanvasElement {
  if (share >= 1) return c;
  const out = document.createElement('canvas');
  out.width = Math.round(c.width * share);
  out.height = Math.round(c.height * share);
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, out.width, out.height);
  c.width = c.height = 0;
  return out;
}

/** MOBILE: a painted surface at half the size each way, `share` permitting. On the thread that painted it, so the whole of it never crosses. */
export function lessened(raw: Raw, share: number): Raw {
  if (share >= 1 || raw.less) return raw;
  const half = (a: Uint8ClampedArray<ArrayBuffer>): Uint8ClampedArray<ArrayBuffer> => new Uint8ClampedArray(halve(new Uint8Array(a.buffer), raw.w, raw.h).buffer);
  return { ...raw, w: raw.w / 2, h: raw.h / 2, map: half(raw.map), normal: half(raw.normal), rough: half(raw.rough), less: true };
}

/** The textures of a surface painted to numbers: the only part that needs the page. */
function surfaceOf(whole: Raw): Surface {
  const raw = lessened(whole, GFX.paint.share);
  const tex = (data: Uint8ClampedArray<ArrayBuffer>, srgb: boolean): THREE.Texture => {
    const c = document.createElement('canvas');
    c.width = raw.w;
    c.height = raw.h;
    c.getContext('2d')!.putImageData(new ImageData(data, raw.w, raw.h), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / raw.metresW, 1 / raw.metresH);
    t.anisotropy = 16;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: tex(raw.map, true), normalMap: tex(raw.normal, false), roughnessMap: tex(raw.rough, false) };
}

/**
 * A painter as the rest of the game calls it. Painting every street surface was 2.5 s of the loading screen on the
 * main thread; `prepaint` has other threads do it meanwhile, and the call then only puts the numbers on canvases.
 * Without them (no worker, a test, a surface nobody prepared) it paints here and now, as before.
 */
function painter<A extends unknown[]>(kind: string, paint: (...args: A) => Surface): (...args: A) => Surface {
  PAINTERS.set(kind, paint as (...args: unknown[]) => Surface);
  return (...args: A): Surface => {
    if (listing) {
      listing.push({ kind, args });
      return NOTHING;
    }
    const key = keyOf({ kind, args });
    const raw = ready.get(key);
    ready.delete(key);
    const made = raw ? surfaceOf(raw) : paint(...args);
    // (MOBILE: on its canvases now, and it came from another thread, so nobody else has it.)
    if (raw && GFX.paint.share < 1) giveBack(raw.map, raw.normal, raw.rough);
    if (made.map) calls.set(made.map, { kind, args });
    return made;
  };
}
const PAINTERS = new Map<string, (...args: unknown[]) => Surface>();
/** What each surface was asked for with, by its picture. */
const calls = new WeakMap<THREE.Texture, PaintCall>();

/**
 * GFX-MAP, step 203: let go of a surface's canvases (a wall's are 12 to 19 MB); what is returned paints them again, on this
 * thread, as they were. Only for what is never drawn with its own pictures. Null if it is not a painter's.
 */
export function letGo(s: Surface): (() => void) | null {
  const call = calls.get(s.map);
  if (!call) return null;
  const canvases = [s.map, s.normalMap, s.roughnessMap].map((t) => t.image as HTMLCanvasElement);
  for (const c of canvases) c.width = c.height = 0;
  return () => {
    const raw = lessened(rawOf(call), GFX.paint.share);
    [raw.map, raw.normal, raw.rough].forEach((data, i) => {
      const c = canvases[i]!;
      c.width = raw.w;
      c.height = raw.h;
      c.getContext('2d')!.putImageData(new ImageData(data, raw.w, raw.h), 0, 0);
    });
  };
}

/** What `run` asks to have painted, in order; nothing is painted. */
export function listPaint(run: () => void): PaintCall[] {
  listing = [];
  try {
    run();
    return listing;
  } finally {
    listing = null;
  }
}

/** Paint one call to plain numbers (any thread). */
export function rawOf(call: PaintCall): Raw {
  const paint = PAINTERS.get(call.kind);
  if (!paint) throw new Error(`no painter called ${call.kind}`);
  caught = [];
  try {
    paint(...call.args);
    return caught[0]!;
  } finally {
    caught = null;
  }
}

/** Surfaces painted beforehand: the next call with the same arguments uses each, once. */
export function painted(done: readonly (readonly [PaintCall, Raw])[]): void {
  for (const [call, raw] of done) ready.set(keyOf(call), raw);
}

/** Flemish bond: long and short bricks turn about, joints struck back. `coat`: how much of what one brick differs from the next is under paint (step 715). */
export const brick = painter('brick', (tones: readonly RGB[], mortar: RGB, seed: number, soot: number, coat: number = 0): Surface => {
  const W = 1536;
  const H = 1024;
  const p = new Plate(W, H, mortar, 0.95);
  p.speckle(0.16, seed);
  const r = new Rng(seed);
  const courses = 24;
  const ch = H / courses;
  const pair = W / 8;
  for (let c = 0; c < courses; c++)
    for (let k = 0; k < 8; k++)
      for (const [x0, bw] of [[0, (pair * 2) / 3], [(pair * 2) / 3, pair / 3]] as const) {
        const x = k * pair + x0 + (c % 2 ? pair / 2 : 0) + (r.next() - 0.5) * 2;
        const tone = tones[r.int(tones.length)]!;
        const k2 = 0.82 + r.next() * 0.3;
        const burnt = r.next() < 0.07 ? 0.55 : 1;
        const tilt = (r.next() - 0.5) * 0.5;
        const g = 4.5;
        p.rect(x + g / 2, c * ch + g / 2 + (r.next() - 0.5), bw - g, ch - g, (i, u, v) => {
          const e = Math.min(u * bw, (1 - u) * bw, v * ch, (1 - v) * ch);
          const edge = Math.min(1, e / 3);
          p.paint(i, tone);
          p.scale(i, (1 + (k2 * burnt - 1) * (1 - coat)) * (0.9 + edge * 0.1) * (0.94 + r.next() * 0.12));
          p.height[i] = 2.2 * edge + tilt * (u - 0.5) + (r.next() - 0.5) * 0.35;
          p.rough[i] = 0.78 + r.next() * 0.16;
        });
      }
  p.grain(5, 4, soot, 0, seed + 9);
  p.grain(160, 2, 0.08, 0.5, seed + 19);
  return p.bake(2.7, 1.8, 0.75);
});

/** Coursed stone blocks with fine joints. */
export const ashlar = painter('ashlar', (base: RGB, seed: number, rows: number = 5, cols: number = 3, joint: number = 5, soot: number = 0.16, light: number = 0.55, deep: number = 2.4): Surface => {
  const W = 1024;
  const H = 1024;
  const p = new Plate(W, H, [base[0] * light, base[1] * light * 0.965, base[2] * light * 0.91], 0.95);
  const r = new Rng(seed);
  const ch = H / rows;
  for (let c = 0; c < rows; c++)
    for (let k = 0; k < cols; k++) {
      const bw = W / cols;
      const tone = 0.93 + r.next() * 0.12;
      p.rect(k * bw + (c % 2 ? bw / 2 : 0) + joint / 2, c * ch + joint / 2, bw - joint, ch - joint, (i, u, v) => {
        const e = Math.min(u * bw, (1 - u) * bw, v * ch, (1 - v) * ch);
        p.paint(i, base);
        p.scale(i, tone);
        p.height[i] = deep * Math.min(1, e / 5);
        p.rough[i] = 0.8 + r.next() * 0.1;
      });
    }
  p.grain(4, 5, soot, 0.4, seed + 3);
  p.grain(128, 2, 0.06, 0.7, seed + 5);
  p.speckle(0.06, seed + 7);
  return p.bake(2.4, 2, 0.7);
});

/**
 * Step 675: the pixels of the hairline cracks in 1024 square of render: each keeps to its way, up and down the wall more than along
 * it, in short straight goes with a kink between, here and there a second one leaves it, and it dies out. (They had wandered in loops.)
 */
export function cracks(r: Rng): { x: number; y: number; deep: number; of: number }[] {
  const out: { x: number; y: number; deep: number; of: number }[] = [];
  const run = (of: number, x: number, y: number, way: number, long: number, more: boolean): void => {
    let kink = 0;
    let next = 0;
    for (let n = 0; n < long; n++) {
      if (n >= next) {
        kink = (r.next() - 0.5) * 1.5;
        next = n + 6 + r.next() * 26;
        if (more && n > long * 0.25 && r.next() < 0.09) run(of, x, y, way + (r.next() < 0.5 ? -0.8 : 0.8), long * 0.35, false);
      }
      x += Math.cos(way + kink);
      y += Math.sin(way + kink);
      out.push({ x, y, deep: Math.min(1, (long - n) / (long * 0.5)) * (more ? 1 : 0.7), of });
    }
  };
  for (let k = 0; k < 4; k++) run(k, r.next() * 1024, r.next() * 1024, (r.next() < 0.5 ? 1 : -1) * (Math.PI / 2 + (r.next() - 0.5) * 1.1), 130 + r.next() * 260, true);
  return out;
}

/** Smooth coated wall: paint over render, with rain staining and hairline cracks. */
export const render = painter('render', (base: RGB, seed: number, rough: number = 0.72): Surface => {
  const p = new Plate(1024, 1024, base, rough);
  p.grain(3, 5, 0.07, 0.6, seed);
  p.grain(90, 3, 0.03, 1.1, seed + 1);
  const r = new Rng(seed);
  // Step 675: where the rain has run down it, and where somebody has painted over a patch: both only just there, as it comes round every 3 m.
  for (let k = 0; k < 22; k++) {
    const [x, y, w, h, by] = [r.next() * 1024, r.next() * 1024, 3 + r.next() * 13, 180 + r.next() * 520, 0.025 + r.next() * 0.03];
    p.rect(x, y, w, h, (i, u, v) => p.scale(i, 1 - by * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) ** 0.5));
  }
  for (let k = 0; k < 3; k++) {
    const [w, h, by] = [150 + r.next() * 220, 90 + r.next() * 200, (r.next() - 0.35) * 0.06];
    p.rect(r.next() * 1024, r.next() * 1024, w, h, (i, u, v) => p.scale(i, 1 + by * Math.min(1, 9 * Math.min(u, 1 - u, v, 1 - v))));
  }
  for (const c of cracks(r)) p.rect(c.x, c.y, 1, 1, (i) => {
    p.scale(i, 1 - 0.17 * c.deep);
    p.height[i]! -= 0.7 * c.deep;
  });
  p.speckle(0.03, seed + 4);
  return p.bake(3, 3, 0.6);
});

/** Gloss paint on timber: brush marks and a faint orange peel. */
export const paintwork = painter('paintwork', (seed: number): Surface => {
  const p = new Plate(512, 512, [235, 235, 235], 0.36);
  const long = noise(512, 512, 2, 2, seed);
  const r = new Rng(seed);
  const lines = Float32Array.from({ length: 512 }, () => r.next());
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const i = y * 512 + x;
      p.height[i] = lines[x]! * 0.35 + long[i]! * 0.5;
      p.scale(i, 0.95 + long[i]! * 0.08);
      p.rough[i] = 0.3 + long[i]! * 0.2;
    }
  p.grain(60, 2, 0.03, 0.3, seed + 1);
  return p.bake(1, 1, 0.35);
});

export const wood = painter('wood', (base: RGB, seed: number): Surface => {
  const p = new Plate(1024, 512, base, 0.6);
  const n = noise(1024, 512, 2, 4, seed);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 1024; x++) {
      const i = y * 1024 + x;
      const ring = Math.sin((y / 512) * 90 + n[i]! * 26);
      p.scale(i, 0.86 + ring * 0.1 + n[i]! * 0.2);
      p.height[i] = ring * 0.4;
      if (y % 128 < 3) {
        p.scale(i, 0.4);
        p.height[i] = -3;
      }
    }
  p.speckle(0.08, seed);
  return p.bake(1.6, 0.8, 0.5);
});

/**
 * GFX-MAP, step 92: a tree's bark, a metre round and a metre and a half up. A plane sheds its in plates: cream where one
 * has just gone, olive and grey where one is old, each with a lifted edge; fine cracks run up it.
 */
export const bark = painter('bark', (seed: number): Surface => {
  const [W, H] = [512, 768];
  const p = new Plate(W, H, [150, 142, 124], 0.9);
  const plates = noise(W, H, 7, 4, seed);
  const old = noise(W, H, 9, 3, seed + 5);
  const crack = noise(W, H, 26, 2, seed + 9);
  const grain = noise(W, H, 60, 2, seed + 13);
  for (let i = 0; i < W * H; i++) {
    const fresh = Math.max(0, Math.min(1, (plates[i]! - 0.53) / 0.09));
    const grey = Math.max(0, Math.min(1, (old[i]! - 0.5) / 0.1));
    p.scale(i, (1 - fresh) * (0.8 + 0.12 * grey) + fresh * 1.12);
    p.height[i] = (1 - fresh) * 1.6 + (1 - fresh) * grey * 0.7 + grain[i]! * 0.8;
    // The edge of a plate throws a line of shade.
    if (fresh > 0.05 && fresh < 0.4) p.scale(i, 0.88);
    if (Math.abs(crack[i]! - 0.5) < 0.012 && fresh < 0.5) {
      p.scale(i, 0.66);
      p.height[i]! -= 1.2;
    }
    p.scale(i, 0.9 + grain[i]! * 0.2);
  }
  p.speckle(0.07, seed);
  return p.bake(1, 1.5, 0.9);
});

/** London paving: big sawn slabs, staggered, worn and gummed. */
export const paving = painter('paving', (seed: number): Surface => {
  const W = 2048;
  const H = 2048;
  const p = new Plate(W, H, GFX.slabs.joint.tone, 0.95);
  const gap = GFX.slabs.joint.half;
  const r = new Rng(seed);
  const ch = H / SLABS.length;
  for (const [c, row] of SLABS.entries()) {
    for (const slab of row) {
      const [x, bw] = [slab.x * W, slab.w * W];
      const t = 138 + r.next() * 30;
      const warm = r.next() * 7;
      const tone: RGB = [t + warm, t - 3, t - 13 - warm * 0.6];
      const tilt = (r.next() - 0.5) * 1.6;
      const tilt2 = (r.next() - 0.5) * 1.6;
      p.rect(x + gap, c * ch + gap, bw - gap * 2, ch - gap * 2, (i, u, v) => {
        const e = Math.min(u * bw, (1 - u) * bw, v * ch, (1 - v) * ch);
        p.paint(i, tone);
        p.scale(i, 0.92 + Math.min(1, e / 26) * 0.08);
        p.height[i] = 3 * Math.min(1, e / 6) + tilt * u + tilt2 * v;
        p.rough[i] = 0.74 + r.next() * 0.08;
      });
    }
  }
  p.grain(4, 5, 0.16, 0.3, seed + 1);
  p.grain(150, 3, 0.1, 1.2, seed + 2);
  p.speckle(0.1, seed + 3);
  // Chewing gum, as laid.
  for (let k = 0; k < 130; k++) {
    const gx = r.next() * W;
    const gy = r.next() * H;
    const rad = 4 + r.next() * 8;
    const dark = r.next() < 0.75;
    p.rect(gx - rad, gy - rad, rad * 2, rad * 2, (i, u, v) => {
      if ((u - 0.5) ** 2 + (v - 0.5) ** 2 < 0.2) {
        p.paint(i, dark ? [58, 56, 54] : [196, 192, 184], 0.65);
        p.rough[i] = 0.55;
      }
    });
  }
  return p.bake(GFX.slabs.metres, GFX.slabs.metres, 0.5);
});

/** Tarmac: graded chippings in bitumen, with patches and sealed cracks. */
export const tarmac = painter('tarmac', (seed: number): Surface => {
  const W = 2048;
  const p = new Plate(W, W, [50, 51, 53], 0.92);
  const r = new Rng(seed);
  for (let k = 0; k < 110000; k++) {
    const x = r.next() * W;
    const y = r.next() * W;
    const s = 2 + r.next() * 4.5;
    const t = 40 + r.next() * r.next() * 120;
    const warm = r.next() * 8;
    p.rect(x, y, s, s, (i, u, v) => {
      if ((u - 0.5) ** 2 + (v - 0.5) ** 2 > 0.28) return;
      p.paint(i, [t + warm, t + warm * 0.6, t], 0.75);
      p.height[i] = 1.2 + r.next() * 0.6;
      p.rough[i] = 0.7 + r.next() * 0.2;
    });
  }
  p.grain(3, 5, 0.2, 0.2, seed + 1);
  for (let k = 0; k < 3; k++) {
    const x = r.next() * W;
    const y = r.next() * W;
    const w = 260 + r.next() * 420;
    const h = 200 + r.next() * 300;
    p.rect(x, y, w, h, (i, u, v) => {
      const e = Math.min(u * w, (1 - u) * w, v * h, (1 - v) * h);
      p.scale(i, e < 10 ? 0.35 : 0.8);
      p.height[i]! += e < 10 ? -0.6 : 0.5;
      if (e < 10) p.rough[i] = 0.35;
    });
  }
  for (let k = 0; k < 6; k++) {
    let x = r.next() * W;
    let y = r.next() * W;
    let a = r.next() * 6.3;
    for (let n = 0; n < 900; n++) {
      a += (r.next() - 0.5) * 0.35;
      x += Math.cos(a);
      y += Math.sin(a);
      p.rect(x, y, 3, 3, (i) => {
        p.scale(i, 0.7);
        p.height[i]! -= 0.5;
        p.rough[i] = 0.4;
      });
    }
  }
  return p.bake(5, 5, 0.8);
});

export const granite = painter('granite', (base: RGB, seed: number, rough: number = 0.7): Surface => {
  const p = new Plate(512, 512, base, rough);
  p.speckle(0.5, seed);
  p.grain(120, 2, 0.3, 1, seed + 1);
  p.grain(4, 3, 0.1, 0, seed + 2);
  return p.bake(0.8, 0.8, 0.4);
});

export const metal = painter('metal', (seed: number): Surface => {
  const p = new Plate(512, 512, [225, 225, 225], 0.5);
  p.grain(4, 5, 0.12, 0.2, seed);
  p.grain(70, 3, 0.06, 0.8, seed + 1);
  const n = noise(512, 512, 6, 4, seed + 5);
  for (let i = 0; i < n.length; i++) p.rough[i] = 0.35 + n[i]! * 0.35;
  return p.bake(1, 1, 0.4);
});

/** Step 418: joints of grey cement, no two tiles quite in one plane or of one white, a cracked one here and there. */
export const tiles = painter('tiles', (base: RGB, seed: number, cols: number, rows: number, metresW: number, metresH: number): Surface => {
  const p = new Plate(1024, 1024, [136, 131, 120], 0.9);
  const r = new Rng(seed);
  const cw = 1024 / cols;
  const ch = 1024 / rows;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const k = 0.92 + r.next() * 0.12;
      const [lx, ly] = [(r.next() - 0.5) * 0.05, (r.next() - 0.5) * 0.05];
      // A crack runs across from edge to edge, a little bent.
      const cracked = r.next() < 0.035;
      const [c0, c1, bend] = [0.25 + r.next() * 0.5, 0.25 + r.next() * 0.5, (r.next() - 0.5) * 0.2];
      p.rect(x * cw + (y % 2 ? cw / 2 : 0) + 1.5, y * ch + 1.5, cw - 3, ch - 3, (i, u, v) => {
        const e = Math.min(u * cw, (1 - u) * cw, v * ch, (1 - v) * ch);
        const crack = cracked && Math.abs(u - (c0 + (c1 - c0) * v + bend * v * (1 - v) * 4)) * cw < 0.7;
        p.paint(i, base);
        // Dirt keeps to the edges, more at the foot of each tile.
        p.scale(i, crack ? k * 0.55 : k * (1 - 0.1 * Math.max(0, 1 - e / 4) - 0.03 * v));
        p.height[i] = 2.4 * Math.min(1, e / 7) + (u - 0.5) * cw * lx + (v - 0.5) * ch * ly - (crack ? 0.8 : 0);
        p.rough[i] = crack ? 0.7 : 0.13 + r.next() * 0.04;
      });
    }
  p.grain(5, 4, 0.08, 0.3, seed);
  return p.bake(metresW, metresH, 0.6);
});

/** A printed or painted panel: draw on a canvas, get a texture. */
export function panel(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(w * h >= 512 * 512 ? smaller(c, GFX.paint.share) : c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** The lawn's plate, `W` pixels across. */
function lawnPlate(seed: number, W: number): Plate {
  const L = GFX.lawn;
  const p = new Plate(W, W, [L.tone[0] * 0.62, L.tone[1] * 0.66, L.tone[2] * 0.6], 0.95);
  const r = new Rng(seed);
  const perMetre = W / L.metres;
  const count = Math.round((W * W * L.blades) / 100);
  for (let k = 0; k < count; k++) {
    let x = r.next() * W;
    let y = r.next() * W;
    // Seen from above, blades lie every way; each is one tone, some dry, some in shade.
    const a = r.next() * Math.PI * 2;
    const len = Math.max(2, (L.blade[0] + r.next() * (L.blade[1] - L.blade[0])) * perMetre);
    const t = 0.55 + r.next() * 1.05;
    const dry = r.next() < 0.18 ? 0.2 + r.next() * 0.25 : 0;
    const c: RGB = [L.tone[0] * t * (1 + dry), L.tone[1] * t, L.tone[2] * t * (1 - dry)];
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    for (let n = 0; n < len; n++) {
      // Lighter towards the tip, which stands highest.
      const tip = 0.8 + (0.4 * n) / len;
      const i = (((Math.round(y) % W) + W) % W) * W + (((Math.round(x) % W) + W) % W);
      p.paint(i, [c[0] * tip, c[1] * tip, c[2] * tip], 0.85);
      p.height[i] = 0.4 + n / len;
      x += dx;
      y += dy;
    }
  }
  // From far off the picture is averaged as light: that mean is the baked tile's, whatever the blades came to (step 55:
  // matched as plain numbers, bright tips made it a sixth lighter there). The curve is not quite a power: a few goes.
  const n = W * W;
  const light = (v: number): number => (v <= 10.31475 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  for (let k = 0; k < 3; k++)
    for (let go = 0; go < 3; go++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += light(clamp(p.rgb[i * 3 + k]!));
      const gain = ((light(L.tone[k]!) * n) / sum) ** (1 / 2.4);
      for (let i = 0; i < n; i++) p.rgb[i * 3 + k]! *= gain;
    }
  return p;
}

/** Colour only, 0..255, three to a pixel: what the tests look at. */
export function lawnPixels(seed: number, W: number): Float32Array {
  return lawnPlate(seed, W).rgb;
}

/** Mown grass from above: blades lying every way. */
export const lawn = painter('lawn', (seed: number): Surface => {
  const L = GFX.lawn;
  return lawnPlate(seed, L.size).bake(L.metres, L.metres, 0.6);
});

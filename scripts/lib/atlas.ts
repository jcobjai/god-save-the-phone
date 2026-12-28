/**
 * Paints the city's texture tiles in code (original art, no source images). Deterministic.
 * Each tile has an albedo (RGB) and a glow mask (windows and signs that can light up at night).
 * Pixel (0, 0) is the top-left of a tile.
 */
import { GFX } from '../../src/config';
import { BUS_WORD, CYCLE_SIGN, type RoadSign, paintAt } from './roadPaint';
import { Rng } from '../../src/core/rng';
import { PALETTE as P } from '../../src/palette';
import { FASCIAS_PER_TILE, type Family, GRAND_FASCIAS, PLATES_PER_TILE, PLATE_STREETS, SHEET, SHEET_ROWS, TILES, type VehicleKind } from '../../src/map/tiles';
import { boardPlate, shopPlate } from './plates';
import { BOARDS_PER_TILE, SHOP_ROWS, type ShopTypeId, shopType } from '../../src/map/shops';
import { VENUES_PER_TILE, VENUE_ROWS } from '../../src/map/venues';
import { FIGURE_TILES } from './figureTiles';
import { laid, lettering } from '../../src/map/lettering';
import { type Sign, signOf } from '../../src/map/signs';
import { GAP, wordInk, wordWidth } from './lettering';
import { coverage, flatten } from './outline';
import { type Grade, photoDetail } from './photos';
import { encodePng } from './png';

type C = readonly [number, number, number];
const hex = (h: number): C => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mul = (c: C, k: number): C => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a: C, b: C, t: number): C => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Tiles are drawn in 128-unit coordinates and stored at SHEET.size; surfaces that want detail paint every pixel. */
const N = 128;
const S = SHEET.size;
const R = S / N;

class Tile {
  readonly rgb = new Float32Array(S * S * 3);
  readonly glow = new Float32Array(S * S);
  constructor(readonly rng: Rng) {}

  /** One stored pixel. */
  raw(x: number, y: number, c: C, glow = 0): void {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = y * S + x;
    this.rgb[i * 3] = c[0];
    this.rgb[i * 3 + 1] = c[1];
    this.rgb[i * 3 + 2] = c[2];
    this.glow[i] = glow;
  }
  /** Paint every stored pixel from its position in tile units. */
  fill(f: (x: number, y: number) => C, glow = 0): void {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) this.raw(x, y, f((x + 0.5) / R, (y + 0.5) / R), glow);
  }
  px(x: number, y: number, c: C, glow = 0): void {
    for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) this.raw(Math.round(x * R) + i, Math.round(y * R) + j, c, glow);
  }
  rect(x: number, y: number, w: number, h: number, c: C, glow = 0): void {
    for (let j = Math.round(y * R); j < Math.round((y + h) * R); j++) for (let i = Math.round(x * R); i < Math.round((x + w) * R); i++) this.raw(i, j, c, glow);
  }
  /** Multiply what is already there (shadows, stains). */
  shade(x: number, y: number, w: number, h: number, k: number): void {
    for (let j = Math.max(Math.round(y * R), 0); j < Math.min(Math.round((y + h) * R), S); j++)
      for (let i = Math.max(Math.round(x * R), 0); i < Math.min(Math.round((x + w) * R), S); i++) for (let k3 = 0; k3 < 3; k3++) this.rgb[(j * S + i) * 3 + k3]! *= k;
  }
  noise(amount: number): void {
    for (let i = 0; i < S * S; i++) {
      const k = 1 + (this.rng.next() - 0.5) * 2 * amount;
      for (let k3 = 0; k3 < 3; k3++) this.rgb[i * 3 + k3]! *= k;
    }
  }
  /** Soft vertical dirt streaks. They wrap, because tiles repeat. */
  streaks(count: number, k: number): void {
    for (let s = 0; s < count; s++) {
      const x = this.rng.int(N);
      const y = this.rng.int(N);
      const len = 10 + this.rng.int(40);
      for (let j = 0; j < len; j++) this.shade(x, (y + j) % N, 0.5 + (s % 3) * 0.5, 1, 1 - (1 - k) * (1 - j / len));
    }
  }
  blotches(count: number, r: number, k: number): void {
    for (let s = 0; s < count; s++) {
      const cx = this.rng.int(S);
      const cy = this.rng.int(S);
      const q = r * R;
      for (let j = -q; j <= q; j++)
        for (let i = -q; i <= q; i++) {
          const d = Math.hypot(i, j) / q;
          if (d >= 1) continue;
          const o = (((cy + j + S) % S) * S + ((cx + i + S) % S)) * 3;
          const m = 1 - (1 - k) * (1 - d) * (1 - d);
          for (let k3 = 0; k3 < 3; k3++) this.rgb[o + k3]! *= m;
        }
    }
  }
  /** Soot that gathers towards the top and bottom of a band. */
  soot(y0: number, y1: number, k: number): void {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      this.shade(0, y, N, 1, 1 - (1 - k) * Math.abs(t * 2 - 1) ** 3);
    }
  }
}

/** Stable 0..1 from two integers. */
const rnd = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---------------------------------------------------------------------------
// Wall surfaces
// ---------------------------------------------------------------------------

/** Lay a graded photograph over a base colour. */
function photo(t: Tile, name: string, base: C, g: Grade): void {
  t.fill((x, y) => {
    const d = photoDetail(name, x / N, y / N, g);
    return [base[0] * d[0], base[1] * d[1], base[2] * d[2]];
  });
}
/** Multiply an extra layer of photographic grime over what is there. */
function grime(t: Tile, name: string, g: Grade): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = photoDetail(name, x / S, y / S, g);
      const i = (y * S + x) * 3;
      for (let k = 0; k < 3; k++) t.rgb[i + k]! *= d[k]!;
    }
}
const BRICK: Grade = { repeat: [2, 2], contrast: 1.25, hue: 0.35 };
const STAIN: Grade = { repeat: [1, 1], contrast: 0.4, hue: 0.1 };

/** Stone blocks: painted joints over photographed render, with soot in the joints and an odd replaced block. */
function ashlar(t: Tile, base: C, joint: C, w: number, h: number, vary: number): void {
  t.fill((x, y) => {
    const row = Math.floor(y / h);
    const off = (x + ((row % 2) * w) / 2) % N;
    const fx = off % w;
    const fy = y % h;
    const edge = Math.min(fx, w - fx, fy, h - fy);
    const r = rnd(row, Math.floor(off / w));
    const d = photoDetail('painted_plaster_wall', x / N + r, y / N, { repeat: [2, 2], contrast: 0.9, hue: 0.2 });
    const k = 1 + (r - 0.5) * 2 * vary + (r > 0.93 ? 0.05 : 0);
    const c: C = edge < 0.6 ? joint : mul(base, k * (fy < 1 ? 1.05 : fy > h - 1.4 ? 0.92 : 1));
    return [c[0] * d[0], c[1] * d[1], c[2] * d[2]];
  });
  grime(t, 'large_sandstone_blocks_01', { repeat: [1, 1], contrast: 0.32, hue: 0.06 });
  t.blotches(6, 30, 0.88);
  t.streaks(26, 0.8);
}

function flat(t: Tile, base: C, _noise: number): void {
  photo(t, 'painted_plaster_wall', base, { repeat: [1, 1], contrast: 1.2, hue: 0.25 });
  grime(t, 'concrete_wall_008', STAIN);
  t.blotches(8, 24, 0.9);
  t.streaks(22, 0.85);
}

const WALL: Record<Family, (t: Tile) => void> = {
  stock: (t) => {
    photo(t, 'factory_brick', hex(P.stock), BRICK);
    burntHeaders(t, 0.1);
    t.blotches(7, 28, 0.82);
    t.streaks(20, 0.82);
  },
  red: (t) => {
    photo(t, 'factory_brick', hex(P.red), BRICK);
    t.blotches(6, 26, 0.85);
    t.streaks(18, 0.84);
  },
  sooty: (t) => {
    photo(t, 'brick_wall_10', hex(P.sooty), { repeat: [2, 2], contrast: 0.9, hue: 0.3 });
    t.blotches(7, 28, 0.8);
    t.streaks(18, 0.85);
  },
  stucco: (t) => flat(t, hex(P.stucco), 0.02),
  portland: (t) => ashlar(t, hex(P.stone), hex(P.soot), 32, 16, 0.05),
  glass: (t) => flat(t, hex(P.glass), 0.03),
  concrete: (t) => {
    photo(t, 'concrete_wall_008', hex(P.concrete), { repeat: [2, 2], contrast: 1.5, hue: 0.2 });
    for (const y of [0, 64]) t.shade(0, y, N, 0.8, 0.62);
    for (const x of [0, 64]) t.shade(x, 0, 0.8, N, 0.7);
    t.blotches(10, 18, 0.84);
    t.streaks(26, 0.8);
  },
  painted: (t) => {
    photo(t, 'painted_brick', hex(P.paintedBrick), { repeat: [2, 2], contrast: 0.85, hue: 0.1 });
    t.blotches(6, 24, 0.9);
    t.streaks(22, 0.82);
  },
  warehouse: (t) => {
    photo(t, 'factory_brick', hex(P.red), { repeat: [2, 2], contrast: 1.4, hue: 0.4 });
    t.blotches(9, 26, 0.78);
    t.streaks(26, 0.8);
  },
  circus: (t) => ashlar(t, hex(0xdcd3c2), hex(0x847a6a), 64, 32, 0.03),
  palace: (t) => ashlar(t, hex(0xd5cbba), hex(0x7c7263), 48, 16, 0.04),
  tudor: (t) => {
    flat(t, hex(0xe0d8c4), 0.03);
    for (const x of [0, 42, 85]) t.rect(x, 0, 5, N, hex(0x2e251d));
  },
};
const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toScreen = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** A family's wall, brought to the colour it has close to (`GFX.farWall`, step 252): the stains and the joints stay, the whole of it shifts. */
function wall(f: Family, t: Tile): void {
  WALL[f](t);
  const near = GFX.farWall.near[f];
  if (!near) return;
  for (let k = 0; k < 3; k++) {
    // Twice: what would be brighter than white is lost the first time.
    for (let turn = 0; turn < 2; turn++) {
      let sum = 0;
      for (let i = k; i < t.rgb.length; i += 3) sum += toLinear(Math.min(1, t.rgb[i]! / 255));
      const gain = near[k]! / GFX.farWall.tint / (sum / (S * S));
      for (let i = k; i < t.rgb.length; i += 3) t.rgb[i] = 255 * toScreen(Math.min(1, toLinear(Math.min(1, t.rgb[i]! / 255)) * gain));
    }
  }
}
/** London stock's darker over-fired bricks, scattered a course at a time. */
function burntHeaders(t: Tile, chance: number): void {
  const course = N / 44;
  for (let r = 0; r < 44; r++) for (let c = 0; c < 30; c++) if (rnd(r * 3 + 1, c) < chance) t.shade(((c + (r % 2) * 0.5) * N) / 30, r * course + 0.3, 2.6, course - 0.6, 0.55 + rnd(r, c) * 0.2);
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

interface WindowStyle {
  frame: C;
  cols: number;
  rows: number;
  /** Frame thickness in px. */
  edge: number;
}

/** Glass with a sky gradient, a diagonal glint and an optional curtain or blind. */
function glass(t: Tile, x: number, y: number, w: number, h: number, dark = 1): void {
  const dress = t.rng.next();
  const top = mul(hex(0x59636a), dark);
  const bottom = mul(hex(0x111417), dark);
  const glint = t.rng.int(w + h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let c = mix(top, bottom, Math.min(1, (j / h) * 1.5));
      const d = i + j - glint;
      if (d >= 0 && d < 3) c = mul(c, 1.28);
      t.px(x + i, y + j, c, 1);
    }
  if (dress < 0.16) {
    const cw = Math.max(2, Math.floor(w * 0.22));
    for (const cx of [x, x + w - cw]) t.rect(cx, y, cw, h, mul(hex(0xa39a88), dark), 0.6);
  } else if (dress < 0.3) t.rect(x, y, w, Math.floor(h * (0.25 + t.rng.next() * 0.3)), mul(hex(0xb5ad98), dark), 0.75);
}

function sash(t: Tile, x: number, y: number, w: number, h: number, s: WindowStyle): void {
  t.shade(x - 3, y - 3, w + 6, h + 5, 0.86); // grime round the opening
  t.rect(x - 1.5, y - 1.5, w + 3, h + 3, hex(0x191613)); // reveal
  t.rect(x, y, w, h, s.frame);
  const e = s.edge;
  glass(t, x + e, y + e, w - 2 * e, h - 2 * e);
  const wob = (): number => (t.rng.next() - 0.5) * 0.8;
  for (let i = 1; i < s.cols; i++) t.rect(x + (w * i) / s.cols + wob(), y, 0.9, h, mul(s.frame, 0.94));
  for (let j = 1; j < s.rows; j++) t.rect(x, y + (h * j) / s.rows + wob(), w, 0.9, mul(s.frame, 0.9));
  t.rect(x, y + Math.floor(h / 2) - 1, w, 2, s.frame); // meeting rail
  t.rect(x, y, w, 2, mul(s.frame, 0.62)); // shadow of the reveal
  t.rect(x, y, 1, h, mul(s.frame, 0.7));
}
function sill(t: Tile, x: number, y: number, w: number, c: C): void {
  t.rect(x - 2, y, w + 4, 3, c);
  t.rect(x - 2, y, w + 4, 1, mul(c, 1.12));
  t.shade(x - 2, y + 3, w + 4, 2.5, 0.55);
  // Soot washed down from the cill.
  for (let k = 0; k < 9; k++) {
    const sx = x - 1 + t.rng.next() * (w + 2);
    const len = 2 + t.rng.next() * 9;
    for (let j = 0; j < len; j++) t.shade(sx, y + 5 + j, 0.8, 1, 0.86 + 0.14 * (j / len));
  }
}
/** Run `f` for the four bay/storey cells of an upper-storey tile. */
function cells(f: (x: number, y: number, bay: number, storey: number) => void): void {
  for (let s = 0; s < 2; s++) for (let b = 0; b < 2; b++) f(b * 64, s * 64, b, s);
}

const WHITE = hex(0xe4e0d4);
const STONE = hex(0xcac2ae);
const DARK = hex(0x2a2c30);

/** Storeys of the art-pass families; returns false for the older ones. */
function upperExtra(f: Family, t: Tile, b: boolean): boolean {
  if (f === 'warehouse') {
    cells((x, y) => {
      // A big window of nine lights under a flat brick arch, stone cill: as it is close to (step 252). White frames, or dark ones.
      for (let i = 0; i < 40; i++) t.rect(x + 12 + i, y + 7, 1, 7, mul(hex(0x9a3f2a), i % 4 === 0 ? 0.75 : 1));
      sash(t, x + 15, y + 14, 34, 39, { frame: b ? hex(0x22302a) : WHITE, cols: 3, rows: 6, edge: 2 });
      sill(t, x + 14, y + 53, 36, STONE);
    });
    return true;
  }
  if (f === 'circus') {
    cells((x, y, _bay, storey) => {
      // Piano nobile: pedimented, balustered windows; plainer ones above.
      t.rect(x, y, 5, 64, hex(0xe8e1d2));
      t.shade(x + 5, y, 2, 64, 0.72);
      t.rect(x + 59, y, 5, 64, hex(0xd6cebd));
      t.rect(x + 14, y + 8, 36, 50, hex(0xeae3d5));
      if (b ? storey === 1 : storey === 1) {
        for (let k = 0; k < 8; k++) t.rect(x + 12 + k * 2.5, y + 8 - k * 0.8, 40 - k * 5, 1, hex(0xf0eadd));
        t.shade(x + 12, y + 9, 40, 2, 0.66);
      } else {
        t.rect(x + 11, y + 5, 42, 4, hex(0xefe8da));
        t.shade(x + 11, y + 9, 42, 1.5, 0.7);
      }
      sash(t, x + 19, y + 12, 26, 42, { frame: hex(0xd9d3c6), cols: 2, rows: b ? 2 : 4, edge: 2 });
      if (storey === 1)
        for (let k = 0; k < 8; k++) {
          t.rect(x + 14 + k * 4.5, y + 55, 2.6, 7, hex(0xe4dccc));
          t.shade(x + 16.6 + k * 4.5, y + 55, 1.2, 7, 0.5);
        }
      sill(t, x + 14, y + 54, 36, hex(0xe9e2d3));
      t.shade(x, y + 63, 64, 1, 0.7);
    });
    return true;
  }
  if (f === 'palace' || (f === 'portland' && b)) {
    cells((x, y, _bay, storey) => {
      // Giant order: half of a fluted column at each side of a bay, and a stone-framed window between, as it is close to (step 252).
      for (const [x0, w] of [[0, 6], [58, 6]] as const) {
        t.rect(x + x0, y, w, 64, hex(0xddd5c6));
        for (let k = 0; k < 2; k++) t.shade(x + x0 + 1.5 + k * 2.4, y, 0.9, 64, 0.84);
      }
      t.shade(x + 6, y, 2, 64, 0.62);
      t.rect(x + 12, y + 7, 40, 49, hex(0xd9d1c0));
      t.rect(x + 28, y + 5, 8, 9, hex(0xe0d9c9)); // keystone
      t.shade(x + 12, y + 14, 40, 1.5, 0.75);
      sash(t, x + 17, y + 14, 30, 40, { frame: b ? WHITE : hex(0x2a2d30), cols: 2, rows: 2, edge: 2 });
      if (f === 'palace' && storey === 1) t.rect(x + 14, y + 57, 36, 5, hex(0xcfc6b4));
      sill(t, x + 14, y + 54, 36, hex(0xd9d1c0));
    });
    return true;
  }
  if (f === 'tudor') {
    cells((x, y) => {
      const beam = hex(0x2e251d);
      t.rect(x, y, 64, 64, hex(0xe6dfce));
      t.rect(x, y, 64, 5, beam);
      t.rect(x, y + 58, 64, 6, mul(beam, 0.9));
      for (const k of [0, 59]) t.rect(x + k, y, 5, 64, beam);
      for (let k = 0; k < 14; k++) {
        t.rect(x + 5 + k * 0.6, y + 6 + k * 1.1, 4, 2, beam);
        t.rect(x + 55 - k * 0.6, y + 6 + k * 1.1, 4, 2, beam);
      }
      t.rect(x + 14, y + 12, 36, 40, beam);
      for (let c = 0; c < 4; c++) {
        glass(t, x + 16 + c * 8.4, y + 14, 7, 36, 0.9);
        // Leaded lattice.
        for (let k = 0; k < 7; k++) t.rect(x + 16 + c * 8.4, y + 14 + k * 5.2, 7, 0.5, hex(0x5a5a52));
        t.rect(x + 19.4 + c * 8.4, y + 14, 0.5, 36, hex(0x5a5a52));
      }
      if (b) for (let k = 0; k < 4; k++) t.rect(x + 8 + k * 13, y + 52, 3, 7, beam);
    });
    t.noise(0.03);
    t.streaks(8, 0.9);
    return true;
  }
  return false;
}

function upperA(f: Family, t: Tile): void {
  wall(f, t);
  if (upperExtra(f, t, false)) return;
  cells((x, y) => {
    if (f === 'stock' || f === 'sooty' || f === 'red' || f === 'painted') {
      const brick = f === 'painted' ? hex(P.paintedBrick) : f === 'sooty' ? hex(0x8a5a3e) : f === 'red' ? hex(0xb4684c) : hex(0xb06c48);
      // Gauged flat arch of rubbed brick.
      for (let i = 0; i < 34; i++) t.rect(x + 15 + i, y + 8, 1, 7, mul(brick, i % 4 === 0 ? 0.72 : 1));
      sash(t, x + 18, y + 15, 28, 38, { frame: WHITE, cols: 3, rows: 4, edge: 2 });
      sill(t, x + 18, y + 53, 28, STONE);
    } else if (f === 'stucco') {
      t.rect(x + 13, y + 10, 38, 46, hex(0xeae5d8));
      t.rect(x + 11, y + 6, 42, 4, hex(0xefebdf));
      t.shade(x + 11, y + 10, 42, 2, 0.72);
      sash(t, x + 18, y + 14, 28, 39, { frame: WHITE, cols: 2, rows: 4, edge: 2 });
      sill(t, x + 16, y + 53, 32, hex(0xe6e0d0));
    } else if (f === 'portland') {
      t.rect(x + 12, y + 6, 40, 50, hex(0xd2cab8));
      t.rect(x + 28, y + 4, 8, 10, hex(0xdad3c2)); // keystone
      t.shade(x + 12, y + 14, 40, 2, 0.75);
      sash(t, x + 17, y + 14, 30, 40, { frame: hex(0x3b4148), cols: 2, rows: 4, edge: 2 });
      sill(t, x + 14, y + 54, 36, hex(0xd2cab8));
    } else if (f === 'glass') {
      for (let k = 0; k < 4; k++) {
        glass(t, x + k * 16 + 1, y + 14, 14, 49, 0.8);
        t.rect(x + k * 16 + 1, y + 1, 14, 12, mul(hex(0x2f3942), 0.9 + t.rng.next() * 0.2));
        t.rect(x + k * 16, y, 1, 64, hex(0x8b949a));
        t.rect(x + k * 16 + 15, y, 1, 64, DARK);
      }
      t.rect(x, y + 13, 64, 1, hex(0x8b949a));
      t.rect(x, y + 63, 64, 1, DARK);
    } else {
      // Ribbon windows between concrete spandrels.
      t.rect(x, y + 14, 64, 32, DARK);
      for (let k = 0; k < 3; k++) glass(t, x + Math.round(k * 21.3) + 1, y + 16, 19, 29, 0.9);
      t.shade(x, y + 46, 64, 2, 0.6);
      t.shade(x, y + 10, 64, 4, 0.85);
    }
  });
}

function upperB(f: Family, t: Tile): void {
  wall(f, t);
  if (upperExtra(f, t, true)) return;
  cells((x, y, bay, storey) => {
    if (f === 'stock' || f === 'sooty' || f === 'red' || f === 'painted') {
      const stone = f === 'sooty' ? hex(0xa49a86) : STONE;
      // Victorian: stone surround, plate-glass sash, a string band per storey.
      t.rect(x, y + 60, 64, 4, mul(stone, 0.92));
      t.shade(x, y + 62, 64, 2, 0.75);
      t.rect(x + 14, y + 8, 36, 48, stone);
      t.rect(x + 12, y + 5, 40, 5, mul(stone, 1.08));
      t.shade(x + 13, y + 10, 38, 2, 0.68);
      sash(t, x + 19, y + 13, 26, 40, { frame: hex(0xd8d2c2), cols: 1, rows: 2, edge: 2 });
      sill(t, x + 16, y + 53, 32, stone);
    } else if (f === 'stucco') {
      for (let j = 0; j < 64; j += 8) t.shade(x, y + j, 64, 1, 0.82); // channelled render
      sash(t, x + 19, y + 12, 26, 42, { frame: hex(0x33383d), cols: 2, rows: 3, edge: 2 });
      if (storey === 1) {
        // Little iron balcony.
        t.rect(x + 12, y + 55, 40, 2, hex(0x1c1d1f));
        for (let i = 0; i < 40; i += 4) t.rect(x + 12 + i, y + 45, 1, 11, hex(0x1c1d1f));
        t.rect(x + 12, y + 44, 40, 1, hex(0x1c1d1f));
      } else sill(t, x + 19, y + 54, 26, hex(0xe6e0d0));
    } else if (f === 'glass') {
      for (let k = 0; k < 2; k++) glass(t, x + k * 32 + 1, y + 1, 30, 50, 0.62 + bay * 0.08);
      t.rect(x, y + 52, 64, 12, hex(0x23292e));
      t.rect(x, y + 52, 64, 1, hex(0x707a80));
      t.rect(x, y, 1, 64, hex(0x15181b));
      t.rect(x + 32, y, 1, 64, hex(0x15181b));
    } else {
      // Precast honeycomb: deep splayed frames.
      t.rect(x, y, 64, 64, hex(0xa9a59a));
      for (const ox of [0, 32]) {
        t.rect(x + ox + 4, y + 8, 24, 46, hex(0x6d6a63));
        t.rect(x + ox + 4, y + 8, 5, 46, hex(0x8d897f));
        glass(t, x + ox + 9, y + 13, 14, 36, 0.8);
        t.rect(x + ox + 4, y + 50, 24, 4, hex(0xbab6aa));
      }
      t.shade(x, y + 62, 64, 2, 0.8);
      t.noise(0.01);
    }
  });
}

function ground(f: Family, t: Tile): void {
  wall(f, t);
  if (f === 'glass') {
    for (let k = 0; k < 4; k++) {
      glass(t, k * 32 + 2, 14, 28, 106, 0.8);
      t.rect(k * 32, 0, 2, N, hex(0x767e84));
    }
    t.rect(0, 0, N, 14, hex(0x1f2428));
    t.rect(0, 120, N, 8, hex(0x3b3f42));
    t.rect(62, 70, 4, 22, hex(0xc9cdd0));
    return;
  }
  if (f === 'concrete') {
    // Loading doors and a louvre.
    t.rect(8, 22, 60, 106, hex(0x4d5560));
    for (let y = 24; y < N; y += 5) t.rect(8, y, 60, 1, hex(0x343a42));
    t.rect(80, 30, 40, 36, DARK);
    for (let y = 32; y < 66; y += 4) t.rect(80, y, 40, 1, hex(0x6a6f75));
    t.rect(84, 76, 26, 52, hex(0x5a4d3c));
    return;
  }
  // Rusticated or plain base with a panelled door and fanlight, and one tall sash.
  if (f === 'stucco' || f === 'portland' || f === 'circus' || f === 'palace') for (let y = 0; y < N; y += 14) t.shade(0, y, N, 2, 0.7);
  const door = { stock: 0x1f2f3a, red: 0x24352a, sooty: 0x15171a, stucco: 0x20262e, portland: 0x3a2a20, painted: 0x1b1d20, warehouse: 0x2f3a34, circus: 0x2c2620, palace: 0x3a2f20, tudor: 0x2e251d }[f];
  t.rect(14, 20, 40, 108, f === 'stucco' ? hex(0xeee9dc) : STONE);
  t.rect(11, 16, 46, 6, f === 'stucco' ? hex(0xf2eee2) : mul(STONE, 1.06));
  t.shade(13, 22, 42, 3, 0.7);
  glass(t, 20, 28, 28, 14);
  t.rect(33, 28, 2, 14, WHITE);
  t.rect(20, 44, 28, 80, hex(door));
  for (const py of [50, 88]) for (const px of [23, 36]) t.rect(px, py, 9, 28, mul(hex(door), 0.72));
  t.rect(44, 84, 2, 3, hex(0xc7a64a));
  t.rect(14, 122, 40, 6, hex(0x9d978a)); // step
  sash(t, 78, 32, 34, 62, { frame: WHITE, cols: 3, rows: 4, edge: 2 });
  sill(t, 78, 94, 34, STONE);
  // Area railings.
  t.rect(66, 98, 62, 2, hex(0x17181a));
  for (let x = 66; x < N; x += 5) t.rect(x, 96, 1, 32, hex(0x17181a));
}

// ---------------------------------------------------------------------------
// Shops
// ---------------------------------------------------------------------------

/**
 * A shop type's tile: the room behind the window (top half), the door (bottom left), a strip of stock (bottom middle) and the joinery
 * (bottom right). The bake cuts these out: SHOP_UV in buildings.ts.
 */
function shopTile(id: ShopTypeId, t: Tile): void {
  const ty = shopType(id);
  const frame = hex(ty.frame);
  const room = hex(ty.room);
  const r = (): number => t.rng.next();
  t.rect(0, 0, N, N, frame, 0);
  // --- the room: ceiling lights, back wall, floor
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < N; x++) {
      const side = Math.abs(x / N - 0.5) * 2;
      const k = y < 10 ? 0.72 : y < 46 ? 0.62 - ((y - 10) / 36) * 0.22 : 0.34 + ((y - 46) / 18) * 0.2;
      t.px(x, y, mul(y > 46 ? mix(room, hex(0x6a4a30), 0.55) : room, k * (1 - side * side * 0.4)), 0.75 - y / 160);
    }
  for (let x = 10; x < N; x += 26) {
    t.rect(x, 4, 12, 2, hex(0xfff2d0), 1);
    for (let k = 1; k < 8; k++) t.shade(x - k, 6 + k * 2, 12 + k * 2, 2, 1.035);
  }
  t.shade(0, 45, N, 2, 0.6);
  const item = (cols: readonly number[]): C => hex(cols[Math.floor(r() * cols.length)]!);
  const rack = (y: number, h: number, w: number, cols: readonly number[], from = 4, to = N - 4): void => {
    for (let x = from; x < to; x += w + 0.6) t.rect(x, y + (r() < 0.25 ? 1 : 0), w, h, mul(item(cols), 0.75 + r() * 0.3), 0.6);
    t.rect(from - 1, y + h, to - from + 2, 1.2, mul(room, 0.28), 0.2);
  };
  const person = (x: number, y: number, c: number): void => {
    t.rect(x, y, 4, 4, hex([0xe0b08c, 0x8d5a3b, 0xc69a78, 0x5a3a26][Math.floor(r() * 4)]!), 0.5);
    t.rect(x - 2, y + 4, 8, 12, mul(hex(c), 0.8), 0.45);
  };
  switch (ty.display) {
    case 'mannequins':
      for (const y of [14, 30]) {
        t.rect(6, y, 116, 1, hex(0x2a2a2c));
        for (let x = 7; x < 120; x += 2.6) t.rect(x, y + 1, 2.2, 9 + r() * 3, mul(item([0x2a2c34, 0x7a3a36, 0xb8a888, 0x3a5a6a, 0x5a5a48, 0xd8d0c0]), 0.85), 0.55);
      }
      break;
    case 'books':
      for (const y of [10, 20, 30, 40]) rack(y, 8, 1.6, [0x7a2f26, 0x2f4a66, 0xc2a04e, 0x3a5a3a, 0x8a7a5a, 0x5a2f4a]);
      break;
    case 'records':
      for (const y of [10, 24]) rack(y, 11, 11, [0xd06a3a, 0x3a9aa0, 0xe0c44a, 0x6a3a7a, 0x2a2a30, 0xc8c0b0]);
      for (let x = 6; x < 120; x += 20) t.rect(x, 40, 17, 12, hex(0x4a3424), 0.35);
      break;
    case 'guitars':
      for (let x = 8; x < 120; x += 13) {
        const c = item([0xa8321e, 0xd99a2e, 0x1c1c20, 0x2a5a8a, 0xe8dcc0, 0x4a7a4a]);
        t.rect(x + 2, 10, 1.6, 14, hex(0x5a3a22), 0.6);
        t.rect(x, 24, 6, 6, c, 0.75);
        t.rect(x - 1, 30, 8, 7, c, 0.75);
      }
      for (let x = 4; x < 120; x += 24) t.rect(x, 46, 18, 13, hex(0x1a1a1c), 0.3);
      break;
    case 'tables':
      for (const x of [10, 44, 80]) {
        person(x + 2, 26, [0x5a2f35, 0x2f4a5a, 0x3a3a3c][Math.floor(r() * 3)]!);
        person(x + 22, 27, [0x7a6a48, 0x2a2a30, 0x6a3a4a][Math.floor(r() * 3)]!);
        t.rect(x, 42, 30, 2, hex(0xf0e8d8), 0.8);
        t.rect(x + 13, 44, 3, 14, hex(0x2a1d14), 0.2);
        t.rect(x + 14, 37, 2, 5, hex(0xffd88a), 1);
      }
      break;
    case 'bar':
      for (const y of [12, 22]) rack(y, 7, 2.4, [0x3a6a3a, 0x8a4a1c, 0xc8a03a, 0xb8c8d0, 0x6a1c1c], 24, 104);
      t.rect(0, 40, N, 4, hex(0x8a5a2c), 0.5);
      t.rect(0, 44, N, 20, hex(0x3a2414), 0.25);
      for (const x of [20, 52, 88]) person(x, 24, [0x2f3a4a, 0x5a3a2a, 0x3a3a3a][Math.floor(r() * 3)]!);
      for (let x = 30; x < 100; x += 14) t.rect(x, 32, 2, 8, hex(0xd8b04a), 0.8);
      break;
    case 'counter':
      t.rect(14, 10, 100, 14, hex(0x16181a), 0.9);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) t.rect(18 + k * 25, 13 + j * 3.4, 12 + r() * 8, 1.4, hex(0xe8dcb8), 1);
      person(58, 26, 0x2a2a2c);
      t.rect(0, 40, N, 3, hex(0xc8c0b0), 0.7);
      for (let x = 4; x < 120; x += 9) t.rect(x, 34, 7, 6, item([0xc98a3a, 0x8a4a22, 0xd8c08a, 0xe4d2b0]), 0.85);
      t.rect(0, 43, N, 21, mul(frame, 0.9), 0.3);
      break;
    case 'ducks':
      t.rect(0, 12, N, 1, hex(0x9a9a9a), 0.5);
      for (let x = 8; x < 120; x += 13) {
        t.rect(x + 2, 13, 2, 4, hex(0x8a5a30), 0.6);
        t.rect(x, 17, 6, 12, item([0x8a4418, 0x9c521e, 0x7c3a14]), 0.7);
      }
      for (const x of [26, 90]) person(x, 30, 0xf0ece0);
      t.rect(0, 46, N, 4, hex(0xd8c8a0), 0.6);
      break;
    case 'cakes':
      for (const y of [16, 30, 44]) {
        rack(y, 7, 8, [0xf0d8dc, 0xb8803c, 0xfaf2e2, 0xd86a7a, 0x8a5a2c], 10, 118);
        for (let x = 12; x < 116; x += 8.6) t.rect(x + 2, y - 2, 3, 2, item([0xc02a3a, 0xfff2e0]), 0.8);
      }
      break;
    case 'bottles':
      for (const y of [12, 23, 34]) rack(y, 8, 3.4, [0x3a8a6a, 0xe8e2d0, 0x8a3a5a, 0x3a6a9a, 0xc8a04a]);
      break;
    case 'shelves':
      for (const y of [10, 21, 32, 43]) rack(y, 8, 4, [0xd8902a, 0x8ab03a, 0xc2382c, 0x2a6ab0, 0xe8e0c8, 0x5a3a7a]);
      break;
    case 'shoes':
      for (const y of [16, 26, 36]) {
        t.rect(8, y + 4, 112, 1, mul(room, 0.3));
        for (let x = 11; x < 116; x += 10) {
          const c = item([0x5a2f1c, 0x1c1c1e, 0xb03a2e, 0xe0d8c8, 0x3a4a5a]);
          t.rect(x, y + 1.5, 7, 2.5, c, 0.7);
          t.rect(x, y, 3, 2, c, 0.7);
        }
      }
      break;
    case 'jewels':
      for (let x = 8; x < 118; x += 14) {
        t.rect(x, 20, 10, 12, hex(0xe8e0d0), 0.9);
        t.rect(x + 3, 24, 4, 4, item([0xe9cf8a, 0xcfe8f2, 0xd04a5a, 0x4aa06a]), 1);
      }
      t.rect(0, 40, N, 2, hex(0xe9cf8a), 0.6);
      break;
    case 'glasses':
      for (const y of [12, 20, 28, 36]) for (let x = 10; x < 116; x += 11) {
        t.rect(x, y, 3.4, 2.6, hex(0x2a2a2c), 0.6);
        t.rect(x + 4.4, y, 3.4, 2.6, hex(0x2a2a2c), 0.6);
        t.rect(x + 3, y + 0.5, 2, 0.8, hex(0x2a2a2c), 0.6);
      }
      break;
    case 'art':
      for (const [x, w, h] of [[8, 24, 22], [42, 18, 26], [70, 30, 18], [106, 16, 24]] as const) {
        t.rect(x - 1, 13, w + 2, h + 2, hex(0x2a2420), 0.4);
        t.rect(x, 14, w, h, item([0xc8503a, 0x3a6a8a, 0xe0b84a, 0x5a3a6a, 0x2a2a2c]), 0.9);
        for (let k = 0; k < 4; k++) t.rect(x + r() * (w - 6), 14 + r() * (h - 5), 3 + r() * 6, 2 + r() * 5, item([0xf2ead8, 0x1c1c1e, 0xd86a4a, 0x4a8a7a]), 0.9);
      }
      break;
    case 'plants':
      for (let k = 0; k < 260; k++) t.rect(r() * 124, 12 + r() * 40, 2 + r() * 4, 2 + r() * 3, item([0x3a6a2c, 0x4f7a3a, 0x6a8a3a, 0x2c5228]), 0.5);
      for (let k = 0; k < 80; k++) t.rect(r() * 124, 12 + r() * 40, 2.4, 2.4, item([0xd85a7a, 0xf0d04a, 0xf2f0ea, 0x9a5ac0, 0xe0603a]), 0.8);
      break;
    case 'barber':
      for (const x of [10, 52, 94]) {
        t.rect(x, 12, 24, 22, hex(0x3a4248), 0.3);
        t.rect(x + 1, 13, 22, 20, hex(0xaec0c8), 0.8);
        person(x + 10, 28, 0x9a2a2a);
        t.rect(x + 4, 44, 16, 14, hex(0x8a1f1c), 0.4);
      }
      break;
    case 'screens':
      for (const y of [14, 30]) for (let x = 8; x < 116; x += 18) {
        t.rect(x, y, 15, 10, hex(0x101014), 0.5);
        t.rect(x + 1, y + 1, 13, 8, item([0x6a2f8a, 0x35c6d0, 0xe86a9a, 0x4a7ae0, 0x7dd06a]), 1);
      }
      t.rect(0, 46, N, 3, hex(0xd8dcde), 0.7);
      break;
    case 'toys':
      for (const y of [12, 26, 40]) rack(y, 10, 8, [0xc02a22, 0x2a5a9a, 0xe0b02a, 0x3a8a4a, 0x9a6a3a, 0xe8e2d0]);
      break;
    case 'lobby':
      t.rect(34, 30, 60, 3, hex(0xb89a5a), 0.6);
      t.rect(34, 33, 60, 22, hex(0x4a3020), 0.3);
      person(60, 18, 0x1c2430);
      for (const x of [12, 108]) {
        t.rect(x, 22, 8, 6, hex(0xffe0a0), 1);
        t.rect(x + 3, 28, 2, 26, hex(0x6a5030));
      }
      break;
    case 'boarded':
      for (let x = 0; x < N; x += 21) {
        t.rect(x, 0, 20, 64, mul(hex(0x9a8058), 0.8 + r() * 0.25));
        t.shade(x, 0, 1, 64, 0.5);
      }
      for (const [x, y, w, h, c] of [[20, 12, 26, 34, 0xd8cdb0], [60, 20, 22, 28, 0x8a2f3a], [92, 10, 20, 26, 0x2f5a6a]] as const) t.rect(x, y, w, h, hex(c));
      text(t, 'GIG', 60, 24, 22, 10, 1.6, 2, hex(0xf2e8d0), 0);
      break;
    case 'sweets':
      for (const y of [8, 20, 32, 44]) for (let x = 5; x < 120; x += 9) {
        t.rect(x, y + 1, 7, 9, item([0xe0486a, 0xf2c14a, 0x62b6a8, 0x8a6ac0, 0xf0f0e0, 0xf08a3a]), 0.85);
        t.rect(x + 1, y - 1, 5, 2, hex(0xd8d2c4), 0.7);
      }
      t.rect(20, 52, 88, 9, hex(0xfbf6e2), 0.9);
      text(t, 'WE BUY PHONES, ASK INSIDE', 20, 52, 88, 9, 0.7, 1.2, hex(0x5a1f3a), 0.2);
      break;
    case 'vape':
      for (const y of [10, 24, 38]) for (let x = 6; x < 120; x += 6) {
        t.rect(x, y, 3, 10, item([0xa8e03a, 0x3ad0c8, 0xe04fc0, 0xe8e8e0]), 1);
        t.rect(x, y - 2, 3, 2, hex(0x3a3a3a), 0.4);
      }
      text(t, 'NOT FOR ANYONE SENSIBLE', 14, 53, 100, 9, 0.8, 1.2, hex(0xa8e03a), 1);
      break;
    case 'bikes':
      for (const x of [16, 56, 96]) for (const dx of [0, 16]) for (let a = 0; a < 40; a++) t.px(x + dx - 4 + Math.cos(a / 6.4) * 7, 34 + Math.sin(a / 6.4) * 7, hex(0x1a1a1c), 0.4);
      for (const [x, c] of [[12, 0xc02a22], [52, 0x2a6a8a], [92, 0xe0b02a]] as const) t.rect(x, 24, 18, 2, hex(c), 0.7);
      text(t, 'NO QUESTIONS ASKED', 24, 8, 80, 9, 0.8, 1.2, hex(0x23262a), 0.2);
      break;
    case 'wash':
      for (let x = 4; x < 124; x += 10) t.rect(x, 8, 7, 48, item([0x2a7ab0, 0x3a9ad0, 0xc03a3a]), 0.6);
      for (let k = 0; k < 90; k++) t.rect(r() * 124, 10 + r() * 50, 2, 2, hex(0xf2fafc), 0.8);
      break;
    case 'grand':
      // Tall bays with swagged cloth, a figure in each, and a chandelier.
      for (const x of [6, 46, 86]) {
        t.rect(x, 8, 36, 44, mul(hex(0x4a2430), 0.8), 0.45);
        for (let k = 0; k < 36; k += 3) t.shade(x + k, 8, 1, 44, 0.75);
        t.rect(x, 8, 36, 4, hex(0xb08a48), 0.6);
        t.rect(x + 16, 18, 4, 5, hex(0xe6dcc8), 0.7);
        t.rect(x + 13, 23, 10, 14, mul(item([0x2f5a58, 0x1b2742, 0x8a5a2c, 0xd8c8a8]), 0.95), 0.6);
        t.rect(x + 11, 37, 14, 13, mul(item([0x2f5a58, 0x6a2f44, 0xb08a48]), 0.85), 0.5);
      }
      for (let x = 50; x < 80; x += 4) t.rect(x, 3 + Math.abs(x - 64) / 8, 2, 2, hex(0xfff0c0), 1);
      break;
    case 'piles':
      // Everything in heaps, up to the ceiling.
      for (let x = 2; x < 122; x += 15) {
        const top = 16 + Math.floor(r() * 18);
        for (let y = top; y < 60; y += 3) t.rect(x + r() * 2, y, 13 - r() * 2, 2.5, mul(item([0xc04a3a, 0x3a6a5a, 0xd0b04a, 0x4a5a8a, 0xd8d0c0, 0x8a4a6a]), 0.8 + r() * 0.25), 0.6);
        t.rect(x + 2, top - 6, 9, 5, hex(0xf6efd8), 0.9);
        text(t, ['2', '3', '5', 'OFF'][Math.floor(r() * 4)]!, x + 2, top - 6, 9, 5, 0.6, 0.8, hex(0x7a2a1c), 0.2);
      }
      break;
    case 'glassbox':
      // Nothing but light, and a few figures a long way apart.
      for (let y = 8; y < 48; y++) for (let x = 2; x < 126; x++) t.px(x, y, mul(room, 0.82 - Math.abs(x - 64) / 260), 0.95);
      for (const x of [14, 40, 66, 92, 114]) {
        t.rect(x, 14, 4, 5, hex(0xe4dccb), 0.8);
        t.rect(x - 3, 19, 10, 15, item([0x8a8f86, 0x2c2e32, 0xc2b08c, 0x5a6470]), 0.7);
        t.rect(x - 2, 34, 3, 16, hex(0x2a2c30), 0.5);
        t.rect(x + 3, 34, 3, 16, hex(0x2a2c30), 0.5);
      }
      break;
    case 'hall':
      // Knitwear one side, groceries the other, and a polite counter.
      for (const y of [10, 21, 32]) {
        rack(y, 8, 9, [0x8a6a5a, 0xb0a078, 0x6a7a8a, 0x8a8a6a, 0xd8ccb0], 4, 58);
        rack(y, 8, 4, [0xc85a3a, 0x7a9a4a, 0xe0c060, 0xf0e8d4, 0x6a4a6a], 68, 124);
      }
      t.rect(0, 46, N, 3, hex(0xe6dcc2), 0.7);
      t.rect(0, 49, N, 15, hex(0x6f7a62), 0.4);
      person(62, 28, 0x4a5c44);
      break;
    case 'coffee':
      // A round sign with nothing in it, a machine, cups in a row.
      t.rect(0, 0, N, 40, mul(hex(0x4a2f1f), 0.6), 0.3);
      for (const x of [22, 106]) {
        disc(t, x, 20, 11, hex(0xf2e4c8), 0.9);
        disc(t, x, 20, 8.5, hex(0x5a3c28), 0.7);
      }
      t.rect(50, 12, 28, 10, hex(0x1c1512), 0.5);
      for (let k = 0; k < 3; k++) t.rect(53, 14 + k * 2.6, 12 + r() * 9, 1.2, hex(0xf2e4c8), 1);
      person(60, 24, 0x2c2018);
      t.rect(36, 30, 18, 12, hex(0xa8a49a), 0.6);
      t.rect(0, 42, N, 3, hex(0xc0986a), 0.6);
      for (let x = 4; x < 122; x += 7) t.rect(x, 37, 4, 5, x % 3 ? hex(0xf2e4c8) : hex(0x7a5a3c), 0.85);
      t.rect(0, 45, N, 19, hex(0x5a3c28), 0.35);
      break;
    case 'steamers':
      for (let x = 6; x < 118; x += 19) {
        const n = 2 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          t.rect(x, 42 - k * 6, 16, 5, hex(0xc89a58), 0.7);
          t.rect(x, 44 - k * 6, 16, 1, hex(0x7a5228), 0.5);
        }
        for (let k = 0; k < 8; k++) t.shade(x + 2 + r() * 10, 4 + r() * (34 - n * 6), 4, 4, 1.12);
      }
      for (let x = 5; x < 120; x += 9) t.rect(x, 48, 6, 4, item([0xf2e6cc, 0xd8a048, 0xe8c890]), 0.85);
      t.rect(0, 52, N, 3, hex(0xd8b060), 0.6);
      disc(t, 64, 14, 7, hex(0xf0c860), 1);
      break;
    case 'onetrainer':
      // Loud, and almost nothing in it: the hero on its plinth.
      for (let x = 0; x < N; x += 16) t.rect(x, 8, 8, 40, mul(item([0xe0602c, 0x4a3a8a, 0x3ab0a0, 0xe0c85a]), 0.8), 0.6);
      t.rect(48, 36, 32, 16, hex(0xf2ead8), 0.8);
      t.rect(50, 26, 24, 7, hex(0x3ab0a0), 0.9);
      t.rect(52, 22, 10, 5, hex(0x3ab0a0), 0.9);
      t.rect(49, 32, 28, 3.5, hex(0xfbf6ea), 1);
      for (let k = 0; k < 4; k++) disc(t, 56 + k * 4, 29, 1, hex(0xe0602c), 0.9);
      break;
    case 'curtain':
      // Drawn, and that is all anybody is going to see.
      for (let x = 0; x < N; x += 4) t.rect(x, 4, 4, 58, mul(hex(0x7a1a2c), 0.6 + (x % 8 ? 0.25 : 0) + r() * 0.12), 0.5);
      t.rect(0, 2, N, 4, hex(0xb08a48), 0.5);
      disc(t, 64, 32, 9, hex(0xd8b46a), 0.8);
      disc(t, 64, 32, 7.4, hex(0x2a0f16), 0.5);
      text(t, '18', 56, 26, 16, 12, 1, 1.6, hex(0xd8b46a), 0.8);
      break;
    case 'trainers':
      for (let x = 8; x < 116; x += 18) {
        const h = 8 + (Math.floor(x / 18) % 3) * 8;
        t.rect(x, 52 - h, 14, h, hex(0x2a2d33), 0.4);
        t.rect(x + 1, 48 - h, 11, 4, item([0xff7a5c, 0x3a9a8a, 0xe8e4d8, 0xc8c04a]), 0.85);
        t.rect(x + 1, 45 - h, 5, 4, item([0xff7a5c, 0x3a9a8a, 0xe8e4d8]), 0.85);
        t.rect(x, 51 - h, 13, 1.4, hex(0xf2f0e8), 0.9);
      }
      // Coral strips and an invented mark: one chevron.
      for (const y of [9, 58]) t.rect(0, y, N, 1.6, hex(0xff7a5c), 1);
      for (let k = 0; k < 8; k++) for (const s of [-1, 1]) t.rect(64 + s * k, 15 + k, 2, 3, hex(0xff7a5c), 1);
      break;
    case 'demo':
      // Pale stone, warm lamps, and slabs laid out on long tables.
      for (let x = 0; x < N; x += 32) t.shade(x, 6, 1, 40, 0.8);
      for (const x of [20, 64, 108]) {
        t.rect(x - 4, 8, 8, 4, hex(0xffe0a0), 1);
        for (let k = 1; k < 7; k++) t.shade(x - 4 - k, 12 + k * 3, 8 + k * 2, 3, 1.06);
      }
      for (const [y, h] of [[34, 5], [47, 7]] as const) {
        t.rect(6, y, 116, h, hex(0xa87848), 0.55);
        for (let x = 12; x < 114; x += 11) t.rect(x, y - 4, 5, 5, item([0x14161a, 0x2a3a44, 0x8ab0b0, 0xe0c080]), 0.85);
      }
      break;
    case 'chiller':
      t.rect(4, 8, 84, 44, hex(0xdfe8e4), 0.9);
      for (const y of [10, 20, 30, 40]) {
        for (let x = 6; x < 84; x += 7.5) {
          t.rect(x, y + 1, 6, 7, item([0xe4d2a0, 0xc8a05a, 0x7aa04a, 0xd8703a, 0xf0e8d0]), 0.85);
          t.rect(x, y + 5, 6, 1.4, item([0x6a8a3a, 0xc0483a, 0xf0c84a]), 0.8);
        }
        t.rect(4, y + 9, 84, 1, hex(0x8a9a98), 0.6);
      }
      person(100, 26, 0x2f7f78);
      t.rect(90, 42, 36, 18, mul(frame, 0.8), 0.35);
      break;
    case 'mirrors':
      for (const x of [8, 40, 72, 104]) {
        for (let k = 0; k < 5; k++) {
          t.rect(x - 2, 11 + k * 5, 2, 2, hex(0xfff0c8), 1);
          t.rect(x + 17, 11 + k * 5, 2, 2, hex(0xfff0c8), 1);
        }
        t.rect(x, 9, 17, 26, hex(0xc8d2d6), 0.85);
        t.shade(x + 3, 9, 4, 26, 1.15);
      }
      for (let x = 4; x < 122; x += 4.5) t.rect(x, 38 + r() * 3, 3, 8, item([0xe0a0a8, 0xd8b04a, 0x8a4a6a, 0xf2e6da, 0xb0506a]), 0.8);
      t.rect(0, 46, N, 3, hex(0xb88f72), 0.6);
      break;
    case 'foyer':
      // Red velvet either side, gilt, a staircase and rows of bulbs.
      t.rect(0, 0, N, 5, hex(0xb08a48), 0.5);
      for (let x = 3; x < N; x += 6) t.rect(x, 1.5, 2.4, 2.4, hex(0xfff0b8), 1);
      for (const x of [0, 92]) for (let k = 0; k < 36; k += 4) {
        t.rect(x + k, 5, 4, 52, mul(hex(0x8a1a24), 0.75 + (k % 8 ? 0.25 : 0)), 0.5);
      }
      for (let k = 0; k < 7; k++) t.rect(40 + k * 2, 52 - k * 4, 48 - k * 4, 4, mul(hex(0xa8323a), 0.6 + k * 0.07), 0.45);
      t.rect(50, 12, 28, 10, hex(0x1c120e), 0.8);
      text(t, 'SOLD OUT', 50, 12, 28, 10, 0.9, 1.2, hex(0xffdf8a), 1);
      break;
    case 'plain':
      break;
  }
  // A supplied plate (art/shopfronts) takes the place of the painted room.
  shopPlate(id, (x, y, c, glow) => t.px(x, y, c, glow));
  // --- the door
  t.rect(0, 64, 44, 64, mul(frame, 0.85));
  t.rect(3, 67, 38, 61, mul(frame, 1.25));
  t.rect(5, 69, 34, 57, mul(frame, 1.02));
  for (let y = 72; y < 108; y++) for (let x = 9; x < 35; x++) t.px(x, y, mul(room, 0.3 + (108 - y) / 120), 0.45);
  for (let k = 0; k < 10; k++) t.shade(9 + k * 2, 72 + k * 3, 5, 3, 1.25);
  t.rect(9, 112, 26, 11, mul(frame, 0.75));
  t.rect(36, 94, 2, 12, hex(0xc9a64a));
  if (ty.display === 'boarded') t.rect(9, 72, 26, 36, hex(0x8a7450));
  else {
    t.rect(13, 76, 18, 6, hex(0xf4f0e2), 0.6);
    text(t, 'OPEN', 13, 76, 18, 6, 1, 0.9, hex(0xa8221e), 0.2);
  }
  // --- stock: a strip of it for the display boxes
  t.rect(44, 64, 50, 64, mul(room, 0.5), 0.3);
  for (let k = 0; k < 40; k++) t.rect(45 + r() * 44, 66 + r() * 56, 3 + r() * 8, 2 + r() * 6, mul(hex([ty.board, ty.ink, ty.frame, 0xd8d0c0, 0x8a3f3a][Math.floor(r() * 5)]!), 0.8), 0.4);
  // --- joinery: a panelled riser above, plain timber below
  t.rect(94, 64, 34, 34, frame);
  for (const x of [97, 112]) {
    t.rect(x, 68, 12, 26, mul(frame, 0.72));
    t.rect(x + 1, 69, 10, 24, mul(frame, 1.08));
  }
  if (ty.display === 'bar') for (let y = 68; y < 94; y += 6) for (let x = 95; x < 127; x += 6) t.rect(x, y, 5.4, 5.4, mul(hex(0x1f5a44), 0.8 + r() * 0.4)); // glazed tiles
  t.rect(94, 98, 34, 30, frame);
  for (let y = 100; y < 128; y += 7) t.shade(94, y, 34, 1, 0.82);
  t.noise(0.03);
}

/** Painted lettering centred in a box. `sx` x `sy` set the size: cap height is 5 sy, and words squeeze to fit `bw`. */
function text(t: Tile, s: string, bx: number, by: number, bw: number, bh: number, sx: number, sy: number, c: C, glow: number): void {
  const h = Math.min(5 * sy, bh - 2);
  const natural = wordWidth(s, GAP) * h;
  const wanted = Math.min(bw - 3, Math.max(s.length * 5 * sx, natural * 0.55), natural * 1.15);
  const squeeze = wanted / Math.max(natural, 1e-6);
  const x0 = bx + (bw - wanted) / 2;
  const y0 = by + (bh - h) / 2;
  const ink = wordInk(s, 0.17, 1 / (h * R), false, GAP);
  for (let py = Math.floor((y0 - 2) * R); py <= (y0 + h + 2) * R; py++)
    for (let px = Math.floor((x0 - 2) * R); px <= (x0 + wanted + 2) * R; px++) {
      if (px < 0 || py < 0 || px >= S || py >= S) continue;
      const k = ink(((px + 0.5) / R - x0) / (h * squeeze), ((py + 0.5) / R - y0) / h, squeeze);
      if (k <= 0) continue;
      const o = (py * S + px) * 3;
      t.raw(px, py, mix([t.rgb[o]!, t.rgb[o + 1]!, t.rgb[o + 2]!], c, k), Math.max(t.glow[py * S + px]!, glow * k));
    }
}

/** How much of a board's picture is the cornice over it: what is left of the shop's front over the name (`frontGrid.ts`). */
const CORNICE = 0.28;
/** One painted board across row k of a stacked tile, as its sign near by is (`src/map/signs.ts`): its colours, and its very letters (step 266). */
function board(t: Tile, k: number, name: string, sign: Sign, light: number, frame = sign.board): void {
  const { board: ground, ink, finish } = sign;
  // Step 250: the shop's cornice over it, as close to.
  const over = Math.round((N / FASCIAS_PER_TILE) * CORNICE);
  const h = N / FASCIAS_PER_TILE - over;
  const y = k * (h + over) + over;
  for (let j = 0; j < over; j++) t.rect(0, y - over + j, N, 1, mul(hex(frame), j < 2 ? 1.5 : j < over - 3 ? 1 : 0.5));
  for (let j = 0; j < h; j++) t.rect(0, y + j, N, 1, mul(hex(ground), 1.1 - (j / h) * 0.25));
  t.rect(0, y, N, 1, mul(hex(ground), 1.7));
  t.rect(0, y + h - 2, N, 2, mul(hex(ground), 0.55));
  if (finish === 'rule') for (const at of [2, h - 4]) t.rect(0, y + at, N, 0.8, mix(hex(ground), hex(ink), 0.6));
  // As on the near board; a tile is one shop of the usual width, so its letters stand closer than they are high.
  const near = GFX.merge.signs;
  const at = laid(name, sign, near.w, near.h);
  if (!at) throw new Error(`${name} has no outline: npm run letter-signs`);
  const down = h / near.h;
  const across = Math.min(GFX.signs.far.across, GFX.signs.far.most / at.long);
  const runs = flatten(lettering(name)!.path).map((run) => run.map(([x, v]) => [(N / 2 + (at.x + x * at.k - near.w / 2) * across) * R, (y + (at.y + v * at.k) * down) * R] as const));
  const [top, tall] = [Math.floor(y * R), Math.ceil(h * R)];
  const fill = (dx: number, dy: number, c: C, glow: number): void =>
    coverage(runs, -dx * R, top - dy * R, S, tall).forEach((cover, i) => {
      if (cover <= 0) return;
      const [px, py] = [i % S, top + Math.floor(i / S)];
      const o = (py * S + px) * 3;
      t.raw(px, py, mix([t.rgb[o]!, t.rgb[o + 1]!, t.rgb[o + 2]!], c, Math.min(1, cover)), Math.max(t.glow[py * S + px]!, glow * cover));
    });
  if (finish !== 'plain' && finish !== 'rule') fill(0.6, 0.6, mul(hex(ground), 0.4), 0); // drop shade
  fill(0, 0, hex(ink), light);
}
/** Four boards in their kinds' colours. */
function shopBoards(i: number, t: Tile): void {
  for (let k = 0; k < BOARDS_PER_TILE; k++) {
    const r = SHOP_ROWS[i * BOARDS_PER_TILE + k];
    if (!r) continue;
    const ty = shopType(r.type);
    board(t, k, r.name, signOf(r.name, ty.board, ty.ink, ty.serif === true), r.type === 'bar' ? 1 : 0.9, ty.frame);
    boardPlate(r.name, (x, y, c, glow) => t.px(x, k * (N / FASCIAS_PER_TILE) + y, c, glow));
  }
  t.noise(0.025);
}

/** The boards of the game's own businesses. */
function venueBoards(tileIndex: number, t: Tile): void {
  for (let k = 0; k < VENUES_PER_TILE; k++) {
    const r = VENUE_ROWS[tileIndex * VENUES_PER_TILE + k];
    if (!r) continue;
    board(t, k, r.name, signOf(r.name, 0x1d1d20, 0xf4ead0, false), 1);
    boardPlate(r.name, (x, y, c, glow) => t.px(x, k * (N / VENUES_PER_TILE) + y, c, glow));
  }
  t.noise(0.02);
}

/** The arcades' whole-unit front. */
function arcadeFront(t: Tile): void {
  const frame = hex(0x4a3120);
  t.rect(0, 0, N, N, frame);
    // A barrel vault going back through the block, lamp after lamp.
    for (let j = 6; j < N; j++)
      for (let i = 10; i < N - 10; i++) {
        const u = (i - N / 2) / (N / 2 - 10);
        const top = 12 + 26 * u * u;
        if (j < top) continue;
        const deep = Math.max(Math.abs(u), Math.abs((j - 74) / 60));
        const ring = Math.floor((1 - deep) * 9);
        t.px(i, j, mul(mix(hex(0x1c1510), hex(0xc99b58), ring % 2 ? 0.55 : 0.32), 0.5 + deep * 0.6), 0.35 + (1 - deep) * 0.5);
      }
    disc(t, 64, 44, 5, hex(0xfff0c0));
    t.rect(56, 64, 16, 34, hex(0x9fb0b0), 0.7); // daylight at the far end
    for (const x of [4, N - 10]) t.rect(x, 0, 6, N, mul(frame, 1.5));
    t.noise(0.03);
}

function awning(v: number, t: Tile): void {
  const a = hex([0x7d2523, 0x2c4436, 0x27344c][v]!);
  const b = hex(0xcfc7b2);
  t.fill((x) => (Math.floor(x / 8) % 2 === 0 ? a : b));
  for (let y = 0; y < N; y += 32) t.shade(0, y, N, 2, 0.85);
  t.noise(0.05);
}

// ---------------------------------------------------------------------------
// Roofs, trims, ground
// ---------------------------------------------------------------------------

function slates(t: Tile, name: string, base: C, repeat: number): void {
  photo(t, name, base, { repeat: [repeat, repeat], contrast: 0.95, hue: 0.12 });
  t.blotches(5, 26, 0.82);
  t.streaks(14, 0.84);
}
function speckle(t: Tile, base: C, amount: number, spots: number, spot: number): void {
  t.rect(0, 0, N, N, base);
  t.noise(amount);
  for (let i = 0; i < spots; i++) t.shade(t.rng.int(N), t.rng.int(N), 1, 1, spot * (0.8 + t.rng.next() * 0.4));
}

/** Step 226: something written on the road, over the tile's first `h` rows; the top of it is further on, or nearer (`up` -1). */
function roadSign(t: Tile, sign: RoadSign, c: C, h: number, up = 1): void {
  for (let py = 0; py < h * R; py++)
    for (let px = 0; px < S; px++) {
      const k = paintAt(sign, ((px + 0.5) / S - 0.5) * sign.wide * up, (0.5 - (py + 0.5) / (h * R)) * sign.long * up, sign.wide / S);
      if (k <= 0) continue;
      const o = (py * S + px) * 3;
      t.raw(px, py, mix([t.rgb[o]!, t.rgb[o + 1]!, t.rgb[o + 2]!], c, k), t.glow[py * S + px]!);
    }
}

/** Repairs: squares darker or lighter than the rest, their edges tarred. */
function patches(t: Tile, count: number, dark: number, light: number): void {
  for (let i = 0; i < count; i++) {
    const [w, h] = [8 + t.rng.int(24), 6 + t.rng.int(18)];
    const [x, y] = [t.rng.int(N - w), t.rng.int(N - h)];
    t.shade(x - 0.7, y - 0.7, w + 1.4, h + 1.4, 0.76);
    t.shade(x, y, w, h, (t.rng.next() < 0.6 ? dark : light) / 0.76);
  }
}

/** Where water stood: a dark ring with paler silt in it. */
function ponds(t: Tile, count: number): void {
  for (let i = 0; i < count; i++) {
    const [cx, cy, r] = [t.rng.int(N), t.rng.int(N), 6 + t.rng.int(13)];
    const turn = t.rng.next() * 6;
    for (let y = -r - 3; y <= r + 3; y += 1 / R)
      for (let x = -r - 3; x <= r + 3; x += 1 / R) {
        const a = Math.atan2(y, x);
        const d = Math.hypot(x, y) / (r * (0.8 + 0.14 * Math.sin(a * 3 + turn) + 0.06 * Math.sin(a * 7 - turn)));
        if (d > 1.06) continue;
        t.shade((cx + x + N) % N, (cy + y + N) % N, 1 / R, 1 / R, d > 0.94 ? 0.86 : 1 + 0.07 * (1 - d));
      }
  }
}

const OTHER: Record<string, (t: Tile) => void> = {
  roof_slate: (t) => slates(t, 'roof_slates_02', hex(P.slate), 1),
  roof_clay: (t) => slates(t, 'clay_roof_tiles_02', hex(P.clay), 1),
  roof_asphalt: (t) => {
    speckle(t, hex(0x5d5e60), 0.08, 700, 0.85);
    for (let x = 0; x < N; x += 32) t.shade(x, 0, 0.6, N, 0.78);
    patches(t, 5, 0.86, 1.2);
    t.blotches(9, 26, 0.84);
  },
  // Felt in strips a metre wide: laps, a torn end here and there, repairs, the marks of old puddles.
  roof_felt: (t) => {
    speckle(t, hex(0x77787a), 0.07, 900, 0.88);
    for (let x = 0; x < N; x += 16) {
      t.shade(x, 0, 16, N, 0.94 + t.rng.next() * 0.12);
      t.shade(x, 0, 0.7, N, 0.68);
      t.shade(x, t.rng.int(N - 2), 16, 0.7, 0.72);
    }
    patches(t, 7, 0.76, 1.22);
    ponds(t, 7);
    t.noise(0.03);
  },
  // Slabs on a roof that is walked on: moss in the joints, no two of one colour.
  roof_paved: (t) => {
    flat(t, hex(0xa39d90), 0.03);
    for (let y = 0; y < N; y += 16) for (let x = 0; x < N; x += 16) t.shade(x, y, 16, 16, 0.93 + t.rng.next() * 0.12);
    for (let k = 0; k < N; k += 16) {
      t.shade(k, 0, 0.8, N, 0.74);
      t.shade(0, k, N, 0.8, 0.74);
    }
    t.blotches(9, 26, 0.84);
    t.noise(0.05);
  },
  // Painted against the sun, and dirty since.
  roof_silver: (t) => {
    speckle(t, hex(0xb4b5b2), 0.04, 500, 0.92);
    for (let x = 0; x < N; x += 32) t.shade(x, 0, 0.7, N, 0.8);
    patches(t, 5, 0.86, 1.08);
    ponds(t, 9);
    t.blotches(6, 34, 0.84);
  },
  roof_gravel: (t) => speckle(t, hex(0x8f8b80), 0.16, 1600, 0.75),
  roof_lead: (t) => {
    flat(t, hex(0x6d737a), 0.04);
    for (let x = 0; x < N; x += 16) {
      t.shade(x, 0, 1, N, 1.25);
      t.shade(x + 1, 0, 2, N, 0.7);
    }
  },
  trim_stone: (t) => {
    flat(t, hex(0xc6bba8), 0.025);
    for (let x = 0; x < N; x += 64) t.shade(x, 0, 1, N, 0.75);
    t.streaks(24, 0.8);
  },
  trim_dark: (t) => flat(t, hex(0x3c3d40), 0.05),
  chimney_pot: (t) => {
    flat(t, hex(0xa8613f), 0.06);
    for (let y = 0; y < N; y += 32) t.shade(0, y, N, 6, 0.7);
  },
  // Ground tiles keep "how wet" in the glow channel: the road shader reflects the sky there.
  gnd_asphalt: (t) => {
    photo(t, 'asphalt_04', hex(P.asphaltDry), { repeat: [2, 2], contrast: 1.3, hue: 0.15 });
    grime(t, 'asphalt_02', { repeat: [1, 1], contrast: 0.8, hue: 0 });
    t.blotches(8, 26, 0.84);
    t.noise(0.04);
    t.shade(20, 30, 34, 60, 0.93); // a patched trench
    for (const x of [20, 53.4]) t.shade(x, 30, 0.6, 60, 0.7);
    for (let i = 0; i < 5; i++) {
      let x = t.rng.int(N);
      for (let y = 0; y < N; y += 0.5) {
        x = (x + (t.rng.next() - 0.5) * 1.6 + N) % N;
        if (t.rng.next() < 0.75) t.shade(x, y, 0.5, 0.5, 0.62);
      }
    }
    // Puddles and damp: smooth blobs that wrap.
    const wet = new Float32Array(S * S).fill(0.3);
    for (let b = 0; b < 26; b++) {
      const cx = t.rng.int(S);
      const cy = t.rng.int(S);
      const rx = (6 + t.rng.int(26)) * R;
      const ry = (3 + t.rng.int(8)) * R;
      for (let j = -ry; j <= ry; j++)
        for (let i = -rx; i <= rx; i++) {
          const d = (i / rx) ** 2 + (j / ry) ** 2;
          if (d < 1) {
            const o = ((cy + j + S) % S) * S + ((cx + i + S) % S);
            wet[o] = Math.min(1, wet[o]! + 0.3 * (1 - d) ** 2);
          }
        }
    }
    for (let i = 0; i < S * S; i++) {
      t.glow[i] = wet[i]!;
      const k = (wet[i]! - 0.3) / 0.7;
      const target = hex(P.asphaltWet);
      for (let c = 0; c < 3; c++) t.rgb[i * 3 + c] = t.rgb[i * 3 + c]! * (1 - k * 0.6) + target[c]! * k * 0.6;
    }
  },
  gnd_paving: (t) => {
    // York stone: coursed slabs of different lengths.
    t.fill((x, y) => {
      const row = Math.floor(y / 32);
      const lens = [44, 30, 54];
      let off = (x + row * 23) % N;
      let cell = 0;
      while (off >= lens[cell % 3]!) off -= lens[cell++ % 3]!;
      const fy = y % 32;
      if (fy > 31.3 || off < 0.6) return hex(P.yorkJoint);
      const d = photoDetail('concrete_pavement', x / N + rnd(row, cell) * 0.5, y / N, { repeat: [1.5, 1.5], contrast: 1.3, hue: 0.25 });
      const c = mul(mix(hex(P.yorkStone), hex(0x8b8574), rnd(row, cell)), 0.9 + rnd(row + 9, cell) * 0.16);
      return [c[0] * d[0], c[1] * d[1], c[2] * d[2]];
    });
    grime(t, 'large_sandstone_blocks_01', { repeat: [1, 1], contrast: 0.28, hue: 0 });
    t.noise(0.04);
    t.blotches(6, 18, 0.9);
    for (let i = 0; i < 18; i++) t.shade(t.rng.int(N), t.rng.int(N), 1.5, 1, 0.76); // chewing gum
    t.glow.fill(0.22);
  },
  gnd_plaza: (t) => {
    ashlar(t, hex(0x9f9684), hex(0x756d5e), 32, 16, 0.08);
    t.glow.fill(0.22);
  },
  gnd_setts: (t) => {
    photo(t, 'square_cobblestone', hex(0x6a6764), { repeat: [1, 1], contrast: 1.25, hue: 0.1 });
    t.blotches(5, 22, 0.86);
    t.glow.fill(0.55);
  },
  gnd_grass: (t) => {
    photo(t, 'leafy_grass', hex(P.grass), { repeat: [1, 1], contrast: 1, hue: 0.25 });
    for (let i = 0; i < 1200; i++) t.shade(t.rng.next() * N, t.rng.next() * N, 0.5, 1 + t.rng.next() * 2, t.rng.next() < 0.5 ? 0.78 : 1.18);
    t.blotches(8, 26, 0.86);
  },
  gnd_kerb: (t) => {
    // Warm grey, as the hand-built street's kerbs are (step 82): under the sky's light a bluish one came out blue.
    speckle(t, hex(0xa8a49c), 0.07, 900, 0.82);
    for (let x = 0; x < N; x += 64) t.rect(x, 0, 2, N, hex(0x6f6c66));
  },
  gnd_water: (t) => {
    t.rect(0, 0, N, N, hex(0x4a7084));
    t.noise(0.06);
    for (let i = 0; i < 50; i++) t.shade(t.rng.int(N), t.rng.int(N), 10, 1, 1.2);
  },
};

// ---------------------------------------------------------------------------
// Props, vehicles, skyline
// ---------------------------------------------------------------------------

const disc = (t: Tile, cx: number, cy: number, r: number, c: C, glow = 0): void => {
  for (let y = Math.floor((cy - r) * R); y <= (cy + r) * R; y++) for (let x = Math.floor((cx - r) * R); x <= (cx + r) * R; x++) if (Math.hypot(x - cx * R, y - cy * R) <= r * R) t.raw(x, y, c, glow);
};

function leaves(t: Tile, base: C, dark: C): void {
  // Coverage goes in the glow channel: clusters of small leaves thinning out towards the rim.
  t.rect(0, 0, N, N, mul(dark, 0.9), 0);
  const clusters = Array.from({ length: 34 }, () => {
    const a = t.rng.next() * Math.PI * 2;
    const r = Math.sqrt(t.rng.next()) * 44;
    return { x: 64 + Math.cos(a) * r, y: 62 + Math.sin(a) * r * 0.95, s: 8 + t.rng.next() * 9 };
  });
  for (let i = 0; i < 2600; i++) {
    const c = clusters[t.rng.int(clusters.length)]!;
    const a = t.rng.next() * Math.PI * 2;
    const r = Math.sqrt(t.rng.next()) * c.s;
    const x = (c.x + Math.cos(a) * r) * R;
    const y = (c.y + Math.sin(a) * r) * R;
    // Lit from above within each cluster and across the crown.
    const k = 0.62 + (1 - y / S) * 0.42 + (-Math.sin(a) * r) / c.s * 0.22 + (t.rng.next() - 0.5) * 0.22;
    const col = mul(t.rng.next() < 0.7 ? base : dark, k);
    const lx = 1.6 + t.rng.next() * 2.2;
    const ly = 1 + t.rng.next() * 1.4;
    const ang = t.rng.next() * Math.PI;
    for (let j = -4; j <= 4; j++)
      for (let q = -4; q <= 4; q++) {
        const u = (q * Math.cos(ang) + j * Math.sin(ang)) / lx;
        const v = (-q * Math.sin(ang) + j * Math.cos(ang)) / ly;
        if (u * u + v * v < 1) t.raw(Math.round(x + q), Math.round(y + j), mul(col, 1 - v * 0.08), 1);
      }
  }
}

function plates(index: number, t: Tile): void {
  const h = N / PLATES_PER_TILE;
  for (let k = 0; k < PLATES_PER_TILE; k++) {
    const name = PLATE_STREETS[index * PLATES_PER_TILE + k]!.toUpperCase();
    const y = k * h;
    const blue = hex(0x1d3a7a);
    t.rect(0, y, N, h, hex(0xf1efe6));
    t.rect(2, y + 2, N - 4, h - 4, blue);
    const words = name.split(' ');
    const split = Math.ceil(words.length / 2);
    const lines = name.length <= 13 && words.length < 3 ? [name] : [words.slice(0, split).join(' '), words.slice(split).join(' ')];
    const w = Math.max(...lines.map((l) => l.length));
    const sx = Math.max(1, Math.min(2, Math.floor(118 / (w * 5))));
    const sy = lines.length === 1 ? 3 : 2;
    lines.forEach((l, i) => text(t, l, 0, lines.length === 1 ? y : y + 3 + i * 13, N, lines.length === 1 ? h : 13, sx, sy, hex(0xf6f4ea), 0));
  }
}

interface Bodywork {
  body: C;
  /** Window band(s): [top, bottom] as fractions from the top of the tile. */
  bands: readonly (readonly [number, number])[];
  pillars: readonly number[];
  wheels: readonly number[];
}
const WHITE_BODY = hex(0xe9e7e1); // tinted per instance
const BODY: Record<VehicleKind | 'patrol', Bodywork> = {
  patrol: { body: hex(0xeceff1), bands: [[0.1, 0.4]], pillars: [0.3, 0.52, 0.76], wheels: [0.19, 0.8] },
  car: { body: WHITE_BODY, bands: [[0.1, 0.4]], pillars: [0.3, 0.52, 0.76], wheels: [0.19, 0.8] },
  cab: { body: hex(0x16211b), bands: [[0.12, 0.42]], pillars: [0.22, 0.5, 0.74], wheels: [0.17, 0.81] },
  van: { body: WHITE_BODY, bands: [[0.16, 0.4]], pillars: [0.2], wheels: [0.19, 0.79] },
  bus: { body: hex(P.busRed), bands: [[0.11, 0.33], [0.52, 0.74]], pillars: [0.06, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9], wheels: [0.2, 0.74] },
};
/** Side view with the nose at the left. */
function vehicleSide(kind: VehicleKind | 'patrol', t: Tile): void {
  const b = BODY[kind];
  t.rect(0, 0, N, N, b.body);
  for (let y = 0; y < N; y++) t.shade(0, y, N, 1, 1.06 - (y / N) * 0.28);
  const y = (f: number): number => Math.round(f * N);
  for (const [a, c] of b.bands) {
    const from = kind === 'van' ? 8 : kind === 'bus' ? 4 : 18;
    const to = kind === 'van' ? 44 : kind === 'bus' ? N - 4 : N - 14;
    t.rect(from, y(a), to - from, y(c) - y(a), hex(0x14171b), 0);
    for (let j = y(a) + 1; j < y(c) - 1; j++) for (let i = from + 1; i < to - 1; i++) t.px(i, j, mix(hex(0x6d7d88), hex(0x1c2228), (j - y(a)) / (y(c) - y(a))), kind === 'bus' ? 0.9 : 0.12);
    for (const p of b.pillars) if (y(p) > from && y(p) < to) t.rect(y(p) - 1, y(a), 3, y(c) - y(a), mul(b.body, 0.85));
  }
  if (kind === 'bus') {
    t.rect(0, y(0.36), N, y(0.04), hex(0xe8e0cc)); // cream band between decks
    t.rect(16, y(0.41), 92, y(0.09), hex(0xd9b13a)); // plain advert panel
    t.rect(18, y(0.42), 88, y(0.07), hex(0x24527a));
    for (let i = 0; i < 6; i++) t.rect(26 + i * 12, y(0.43) + (i % 2) * 3, 8, 4, hex([0xe8e0cc, 0xd9b13a][i % 2]!));
    t.rect(6, y(0.55), 14, y(0.36), hex(0x15181b)); // door
    t.rect(8, y(0.57), 10, y(0.3), hex(0x55636c), 0.9);
  } else {
    for (const p of b.pillars) t.rect(y(p), y(0.42), 1, y(0.42), mul(b.body, 0.55)); // door shuts
    t.rect(0, y(0.62), N, 2, mul(b.body, 0.7));
    for (const p of b.pillars) t.rect(y(p) + 4, y(0.5), 7, 2, hex(0x9a9a98));
  }
  if (kind === 'cab') {
    // Pale roof edge and an invented advert across the rear door.
    t.rect(20, 0, 92, y(0.09), hex(0xc9c6b8));
    t.rect(58, y(0.45), 40, y(0.34), hex(0xb8372c));
    text(t, 'CIRCUS', 58, y(0.46), 40, y(0.16), 1.4, 3, hex(0xf4ead0), 0);
    text(t, 'TEA', 58, y(0.6), 40, y(0.17), 1.8, 3.4, hex(0xf4ead0), 0);
  }
  if (kind === 'van') t.rect(58, y(0.3), 56, y(0.3), mul(b.body, 0.93));
  if (kind === 'patrol') {
    // Generic blue and yellow blocks, two rows offset, and the invented force's name. No crest.
    for (let x = 0; x < N; x += 16)
      for (const r of [0, 1]) t.rect(x, y(0.43 + r * 0.1), 16, y(0.1), hex((x / 16 + r) % 2 ? 0x1f3f8f : 0xd8d23a));
    t.rect(30, y(0.645), 68, 15, hex(0xeceff1));
    text(t, 'CITY PATROL', 30, y(0.645), 68, 15, 1.1, 2, hex(0x1d2330), 0);
  }
  for (const w of b.wheels) disc(t, y(w), N - 6, kind === 'bus' ? 11 : 19, hex(0x111214)); // arches
  t.rect(0, N - 8, N, 8, hex(0x17181a));
  t.rect(0, y(0.68), 4, 8, hex(0xfff2c8), 1);
  t.rect(N - 4, y(0.66), 4, 9, hex(0xc21d18), 0.8);
}
function vehicleEnd(kind: VehicleKind | 'patrol', front: boolean, t: Tile): void {
  const b = BODY[kind];
  t.rect(0, 0, N, N, b.body);
  for (let y = 0; y < N; y++) t.shade(0, y, N, 1, 1.04 - (y / N) * 0.25);
  const win = (x: number, y: number, w: number, h: number, glow: number): void => {
    t.rect(x - 1, y - 1, w + 2, h + 2, hex(0x101214));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) t.px(x + i, y + j, mix(hex(0x74858f), hex(0x1a2026), j / h), glow);
  };
  if (kind === 'bus') {
    win(8, 12, 112, 30, 0.8);
    t.rect(0, 47, N, 5, hex(0xe8e0cc));
    if (front) {
      t.rect(22, 54, 84, 12, hex(0x0f0f10));
      text(t, 'CIRCUS', 22, 54, 84, 12, 2.4, 2, hex(0xffb52e), 1);
      win(10, 70, 108, 28, 0.7);
    } else {
      t.rect(20, 60, 88, 34, hex(0x8f1916));
      for (let y = 72; y < 92; y += 4) t.rect(24, y, 80, 1, hex(0x5e100e));
      t.rect(38, 54, 52, 11, hex(0x0f0f10));
      text(t, 'SOHO', 38, 54, 52, 11, 2, 1.8, hex(0xffb52e), 1);
    }
  } else {
    win(14, kind === 'van' && !front ? 14 : 10, 100, kind === 'van' ? 44 : 46, 0.1);
    if (kind === 'van' && !front) t.rect(63, 0, 2, N, hex(0x77756f));
    if (front) {
      t.rect(34, 76, 60, 20, hex(0x17191c)); // grille
      for (let x = 36; x < 94; x += 5) t.rect(x, 77, 2, 18, kind === 'cab' ? hex(0xb9b9b4) : hex(0x55585c));
    }
  }
  const ly = kind === 'bus' ? 104 : 78;
  for (const x of [6, 106]) {
    if (front) {
      disc(t, x + 8, ly + 8, 9, hex(0xd9d9d4));
      disc(t, x + 8, ly + 8, 7, hex(0xfff4d0), 1);
    } else t.rect(x, ly, 14, kind === 'bus' ? 10 : 16, hex(0xc21d18), 1);
  }
  t.rect(42, 100, 44, 12, front ? hex(0xe6e4d8) : hex(0xd6b736));
  text(t, { car: 'PS21 ABC', cab: 'A12 TXY', van: 'VN04 XYZ', bus: 'BU5 101', patrol: 'CP01 AAA' }[kind], 42, 100, 44, 12, 0.9, 1.7, hex(0x17181a), 0); // made-up plate
  t.rect(0, 114, N, 14, hex(0x1a1b1d));
}

/** Sun-bleached, rain-streaked paper. */
function weather(t: Tile): void {
  t.noise(0.05);
  t.streaks(26, 0.8);
  t.blotches(5, 24, 0.86);
  for (const [x, y, w, h] of [[0, 0, N, 2], [0, 126, N, 2], [0, 0, 2, N], [126, 0, 2, N]] as const) t.shade(x, y, w, h, 0.5);
}

/** Four hanging signs to a tile. */
const HANGS: readonly (readonly [string, string, number, number])[] = [
  ['REEL', 'HOUSE', 0x17171a, 0xd8b45a], ['BLUE', 'DOOR', 0x1c2c48, 0xefe6cf], ['TEA', 'ROOM', 0x20362a, 0xe2c777], ['INK &', 'PAPER', 0xd6cdb8, 0x1c1c1e],
  ['WUN', 'TON', 0x6f1d1c, 0xf0d27a], ['CROWN', 'BAR', 0x3c1a22, 0xe9dcbc], ['SHOE', 'REPAIR', 0x2a1d17, 0xe8d3a2], ['HAIR', 'CUTS', 0x27344c, 0xf2ead6],
];
function hangs(t: Tile, first: number): void {
  for (let k = 0; k < 4; k++) {
    const [a, b, ground, ink] = HANGS[first + k]!;
    const x = (k % 2) * 64;
    const y = Math.floor(k / 2) * 64;
    t.rect(x, y, 64, 64, mul(hex(ground), 0.6));
    t.rect(x + 3, y + 3, 58, 58, hex(ground));
    t.rect(x + 6, y + 6, 52, 1, hex(ink));
    t.rect(x + 6, y + 57, 52, 1, hex(ink));
    text(t, a, x, y + 10, 64, 22, Math.min(2.2, 52 / (a.length * 5)), 3, hex(ink), 1);
    text(t, b, x, y + 32, 64, 22, Math.min(2.2, 52 / (b.length * 5)), 3, hex(ink), 1);
  }
  t.noise(0.03);
}

const PROPS: Record<string, (t: Tile) => void> = {
  prop_white: (t) => {
    t.rect(0, 0, N, N, hex(0xf4f2ee));
    t.noise(0.05);
    t.streaks(16, 0.85);
  },
  phonebox: (t) => {
    const red = hex(P.kioskRed);
    t.rect(0, 0, N, N, red);
    t.rect(0, 0, 5, N, mul(red, 0.75));
    t.rect(N - 5, 0, 5, N, mul(red, 0.75));
    t.rect(14, 8, 100, 15, hex(0xf0e9d2), 1);
    text(t, 'TELEPHONE', 14, 8, 100, 15, 2, 2, hex(0x1a1a1a), 0.3);
    for (let r = 0; r < 8; r++)
      for (const [x, w] of [[16, 14], [34, 60], [98, 14]] as const) {
        const y = 29 + r * 10;
        for (let j = 0; j < 8; j++) for (let i = 0; i < w; i++) t.px(x + i, y + j, mix(hex(0x9fadb0), hex(0x3d484c), (j + r * 6) / 54), 0.75);
      }
    t.rect(14, 112, 100, 10, mul(red, 0.8));
    t.rect(0, 124, N, 4, hex(0x3a1512));
  },
  postbox: (t) => {
    const red = hex(P.kioskRed);
    t.rect(0, 0, N, N, red);
    for (let x = 0; x < N; x++) t.shade(x, 0, 1, N, 0.82 + 0.26 * Math.sin((x / N) * Math.PI));
    t.rect(26, 14, 76, 9, hex(0x120b0a)); // slot
    t.rect(22, 11, 84, 3, mul(red, 1.2));
    t.rect(36, 36, 56, 40, hex(0xefe9da)); // collection card
    for (let y = 42; y < 70; y += 6) t.rect(42, y, 44, 2, hex(0x8a857a));
    t.rect(20, 30, 88, 1, mul(red, 0.5));
    t.rect(20, 92, 88, 2, mul(red, 0.5));
    t.rect(0, 110, N, 18, hex(0x161412));
  },
  leaves_a: (t) => leaves(t, hex(P.leaf), hex(P.leafDark)),
  leaves_b: (t) => leaves(t, hex(P.leafPale), hex(0x4a5432)),
  belisha: (t) => {
    for (let y = 0; y < N; y++) t.rect(0, y, N, 1, Math.floor(y / 32) % 2 === 0 ? hex(0xece9e0) : hex(0x18181a));
  },
  // The Deep Line's name, in the middle of its green diamond (Dressing.ts models that). Not any operator's mark (D-050).
  station: (t) => {
    t.rect(0, 0, N, N, hex(0x14603c), 0.8);
    text(t, 'DEEP', 8, 16, N - 16, 44, 4.4, 7, hex(0xf4f1e4), 1);
    text(t, 'LINE', 8, 68, N - 16, 44, 4.4, 7, hex(0xf4f1e4), 1);
  },
  sign_tower: (t) => {
    t.rect(0, 0, N, N, hex(0x5b5953));
    t.rect(0, 40, N, 48, hex(0x2b2b2a));
    text(t, 'CENTRE POINT', 0, 40, N, 48, 2, 5, hex(0xf6f2e0), 1);
  },
  tower_ring: (t) => {
    t.rect(0, 0, N, N, hex(0x6f8085));
    for (let y = 0; y < N; y += 32) {
      for (let j = 0; j < 20; j++) t.rect(0, y + j, N, 1, mix(hex(0x8ea3aa), hex(0x34464c), j / 20), 0.5);
      t.rect(0, y + 20, N, 3, hex(0x9db0b2));
    }
    for (let x = 0; x < N; x += 16) t.shade(x, 0, 2, N, 0.7);
  },
  tower_band: (t) => {
    for (let x = 0; x < N; x++) t.rect(x, 0, 1, N, hex([0xd23a6a, 0x3a7ad2, 0x8a3ad2, 0x2fb6b0][Math.floor(x / 32)]!), 1);
    for (let y = 0; y < N; y += 8) t.shade(0, y, N, 2, 0.6);
  },
  glow_white: (t) => t.rect(0, 0, N, N, hex(0xffffff), 1),
  mrk_cycle: (t) => {
    speckle(t, hex(0x4b6a58), 0.1, 900, 0.8);
    t.rect(0, 0, 6, N, hex(0xd8d8cc));
    // Half the tile is one step of the lane: a bicycle, then none. A lane is laid with the tile's foot foremost.
    roadSign(t, CYCLE_SIGN, hex(0xdcdcd0), N / 2, -1);
  },
  fascia_grand: (t) => {
    GRAND_FASCIAS.forEach((name, k) => board(t, k, name, signOf(name, [0x23261f, 0x1d2430, 0x5a1a1c, 0x2a1b2c][k]!, 0xe4cf92, true), 1));
    t.noise(0.02);
  },
  hang_0: (t) => hangs(t, 0),
  hang_1: (t) => hangs(t, 4),
  poster_0: (t) => {
    t.rect(0, 0, N, N, hex(0xd9cdb0));
    disc(t, 64, 56, 34, hex(0x9c2a24));
    for (let k = 0; k < 5; k++) t.rect(14 + k * 4, 30 + k * 12, 100 - k * 8, 5, hex(0x22303c));
    text(t, 'LATE SHOW', 0, 98, N, 22, 2, 3, hex(0x22303c), 0);
    weather(t);
  },
  poster_1: (t) => {
    t.rect(0, 0, N, N, hex(0x22384a));
    for (let k = 0; k < 9; k++) t.rect(0, 70 + k * 6, N, 3, hex(k % 2 ? 0x3f6a7a : 0x8fa9a6));
    disc(t, 92, 34, 16, hex(0xe0c070));
    text(t, 'TEA BY THE SEA', 0, 8, N, 14, 1.6, 2.4, hex(0xeadfc4), 0);
    weather(t);
  },
  poster_2: (t) => {
    t.rect(0, 0, N, N, hex(0xb9b2a2));
    for (let k = 0; k < 6; k++) t.rect(10, 12 + k * 9, 108 - ((k * 23) % 40), 5, hex(0x3a3a3c));
    t.rect(14, 72, 100, 44, hex(0x6f5a2a));
    text(t, 'VINYL FAIR', 14, 72, 100, 44, 1.9, 4, hex(0xf0e2b8), 0);
    weather(t);
  },
  balustrade: (t) => {
    t.rect(0, 0, N, N, hex(0x5d564b));
    for (let x = 0; x < N; x += 16) {
      t.rect(x + 3, 24, 10, 80, hex(0xd2c9bb));
      t.shade(x + 10, 24, 3, 80, 0.75);
      t.rect(x + 5, 24, 6, 10, hex(0xb3a795));
      t.rect(x + 5, 94, 6, 10, hex(0xb3a795));
    }
    t.rect(0, 0, N, 24, hex(0xdad1c2));
    t.rect(0, 104, N, 24, hex(0xcbc1b0));
    t.shade(0, 22, N, 3, 0.6);
    t.streaks(14, 0.85);
  },
  dormer: (t) => {
    t.rect(0, 0, N, N, hex(0x6a6f76));
    t.rect(14, 12, 100, 112, hex(0xd8d2c4));
    sash(t, 24, 20, 80, 100, { frame: WHITE, cols: 2, rows: 4, edge: 4 });
  },
  plant: (t) => {
    flat(t, hex(0x8b8d8c), 0.04);
    for (let y = 8; y < 120; y += 7) t.rect(8, y, 112, 4, hex(0x5a5e60));
    t.rect(0, 0, N, 5, hex(0xa8aaa8));
  },
  aircon: (t) => {
    t.rect(0, 0, N, N, hex(0xc9c8c0));
    disc(t, 64, 64, 46, hex(0x3a3d3f));
    for (let k = 0; k < 8; k++) t.rect(20, 24 + k * 11, 88, 2, hex(0x7a7d7e));
    t.streaks(14, 0.8);
  },
  // Cut-out: spear-headed railings (glow = coverage).
  railing: (t) => {
    t.rect(0, 0, N, N, hex(P.castIron), 0);
    t.rect(0, 26, N, 5, hex(0x2a2f2a), 1);
    t.rect(0, 112, N, 5, hex(0x2a2f2a), 1);
    for (let x = 4; x < N; x += 16) {
      t.rect(x, 12, 5, 116, hex(0x1f251f), 1);
      for (let k = 0; k < 10; k++) t.rect(x + 2.5 - k * 0.45, 2 + k, 0.9 * k + 0.5, 1, hex(0x3a3f36), 1);
    }
    t.rect(0, 0, 8, N, hex(0x1f251f), 1);
  },
  mrk_bus: (t) => {
    photo(t, 'asphalt_04', hex(P.asphaltDry), { repeat: [2, 2], contrast: 1.3, hue: 0.15 });
    roadSign(t, BUS_WORD, hex(0xc4c1b3), N);
    t.noise(0.05);
  },
  busflag: (t) => {
    t.rect(0, 0, N, N, hex(0x20262b));
    t.rect(6, 6, 116, 34, hex(P.busRed));
    text(t, 'CITY BUS', 6, 6, 116, 34, 2, 4, hex(0xf4eddc), 0.5);
    for (let k = 0; k < 4; k++) t.rect(12, 50 + k * 18, 104, 12, hex(0xe9e2cf));
    for (let k = 0; k < 4; k++) t.rect(16, 54 + k * 18, 40 + ((k * 31) % 44), 3, hex(0x4a4a48));
  },
  keepleft: (t) => {
    t.rect(0, 0, N, N, hex(0xe0b92c));
    t.rect(0, 0, N, 8, hex(0xf2efe4), 0.7);
    disc(t, 64, 50, 40, hex(0xf2efe4), 0.9);
    disc(t, 64, 50, 36, hex(0x24509a), 0.8);
    // White arrow down to the left.
    for (let k = 0; k < 34; k++) t.rect(78 - k, 32 + k, 8, 3, hex(0xf2efe4), 1);
    t.rect(38, 52, 8, 20, hex(0xf2efe4), 1);
    t.rect(38, 66, 24, 7, hex(0xf2efe4), 1);
    t.rect(0, 100, N, 28, hex(0x17181a));
  },
  newsstand: (t) => {
    t.rect(0, 0, N, N, hex(0x2c3b33));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      t.rect(6 + c * 24, 10 + r * 28, 20, 22, hex([0xe2dccb, 0x7d2f2a, 0x3b566a, 0xc7b06a, 0xd8d3c4, 0x55513f][(r * 5 + c * 3) % 6]!));
      t.rect(8 + c * 24, 13 + r * 28, 16, 3, hex(0x1b1b1c));
    }
    t.shade(0, 0, N, 8, 0.5);
  },
  finger: (t) => {
    t.rect(0, 0, N, N, hex(0x1d2a24));
    for (const [k, w] of [['SOHO SQUARE'], ['CIRCUS'], ['THEATRES'], ['MARKET']].entries()) {
      t.rect(2, 2 + k * 32, 124, 28, hex(0x24382f));
      text(t, w[0]!, 2, 2 + k * 32, 124, 28, 2, 3, hex(0xf0ead6), 0);
    }
  },
  cut_sign: (t) => {
    const cream = hex(0xfff4d6);
    for (const [k, word] of ['CUT THROUGH', 'QUIET MEWS'].entries()) {
      const y = k * 40;
      t.rect(0, y, N, 40, hex(0x7dffb0), 0.5);
      t.rect(0, y + 3, N, 34, hex(0x0c4a33), 0.1);
      text(t, word, 11, y + 4, 106, 32, 2.4, 4, cream, 0.75);
    }
    t.rect(0, 80, N, 20, cream, 0.2);
    text(t, 'BY ANCIENT RIGHT   NO CARRIAGES', 7, 81, 114, 18, 1.4, 2, hex(0x14181a), 0);
    // Arrows on the ground, pointing along +u.
    t.rect(0, 100, N, 28, hex(0x2f7d57));
    for (let j = 0; j < 28; j++)
      for (let i = 0; i < N; i++) {
        const u = (i + Math.abs(j - 13.5) * 1.1) % 42;
        if (u > 18 && u < 31 && j > 2 && j < 25) t.px(i, 100 + j, hex(0xe6f5dc), 0);
      }
  },
  edge_sign: (t) => {
    const R = N / 5;
    t.rect(0, 0, N, R, hex(0xc02a22), 0.35);
    text(t, 'ROAD CLOSED', 4, 0, 120, R, 2.6, 3.8, hex(0xfff4d6), 0.6);
    for (const [k, [place, note]] of ([['MAYFAIR', 'BY INVITATION ONLY'], ['COVENT GARDEN', 'FULL SINCE 1632'], ['FITZROVIA', 'IS RESTING'], ['PICCADILLY', 'AWAITING PROCESSION']] as const).entries()) {
      const y = (k + 1) * R;
      t.rect(0, y, N, R, hex(0x17181a));
      t.rect(0, y + 1.2, N, R - 2.4, hex(0xf0c22e), 0.25);
      text(t, place, 4, y + 0.6, 120, 14, 2, 2.3, hex(0x17181a), 0.1);
      text(t, note, 4, y + 13.4, 120, 11, 1.3, 1.6, hex(0x17181a), 0.1);
    }
  },
  ride_sign: (t) => {
    t.rect(0, 0, N, 64, hex(0x0c4a33), 0.3);
    t.rect(3, 3, 122, 58, hex(0xffc62e), 0.6);
    t.rect(6, 6, 116, 52, hex(0x0c4a33), 0.3);
    text(t, 'NEW RIDES', 8, 7, 112, 30, 2.6, 4.2, hex(0xffc62e), 1);
    text(t, 'PURVEYORS TO NOBODY', 8, 38, 112, 18, 1.4, 2, hex(0xfff4d6), 0.6);
    t.rect(0, 64, N, 32, hex(0xffc62e), 0.5);
    text(t, 'ASK WITHIN', 4, 64, 120, 32, 2.4, 3.8, hex(0x14181a), 0.1);
    t.rect(0, 96, N, 32, hex(0xfff4d6), 0.25);
    text(t, 'FOR SALE', 4, 96, 120, 32, 2.6, 4, hex(0xc02a22), 0.1);
  },
  aboard: (t) => {
    t.rect(0, 0, N, N, hex(0x5a4630));
    t.rect(8, 8, 112, 112, hex(0x23282a));
    text(t, 'LUNCH', 8, 12, 112, 28, 3, 3.4, hex(0xe9e2cf), 0);
    for (let k = 0; k < 5; k++) t.rect(22, 52 + k * 12, 50 + ((k * 29) % 34), 3, hex(0xb9b6a8));
  },
  canopy: (t) => {
    t.rect(0, 0, N, N, hex(0x3a1418));
    t.rect(0, 0, N, 12, hex(0xc9a552));
    t.rect(0, 116, N, 12, hex(0xc9a552));
    for (let x = 4; x < N; x += 10) disc(t, x, 122, 3, hex(0xfff0c0), 1);
    for (let x = 4; x < N; x += 10) disc(t, x, 6, 3, hex(0xfff0c0), 1);
    t.rect(6, 22, 116, 84, hex(0xefe8d4), 0.9);
    text(t, 'TONIGHT', 6, 24, 116, 40, 3, 5, hex(0x1c1c1e), 0.3);
    text(t, 'A LONDON PLAY', 6, 66, 116, 34, 1.6, 4, hex(0x7a1c1e), 0.3);
  },
};

function paint(name: string, t: Tile): void {
  const figure = FIGURE_TILES[name];
  if (figure) {
    figure({
      N,
      rect: (x, y, w, h, c, glow) => t.rect(x, y, w, h, c, glow),
      px: (x, y, c, glow) => t.px(x, y, c, glow),
      shade: (x, y, w, h, k) => t.shade(x, y, w, h, k),
      noise: (k) => t.noise(k),
      text: (str, x, y, w, h, sx, sy, c) => text(t, str, x, y, w, h, sx, sy, c, 1),
      rand: () => t.rng.next(),
    });
    return;
  }
  const other = OTHER[name] ?? PROPS[name];
  if (other) return other(t);
  const [head, tail] = name.split('_') as [string, string];
  if (head === 'sf') return shopTile(tail as ShopTypeId, t);
  if (head === 'board') return shopBoards(Number(tail), t);
  if (head === 'venue') return venueBoards(Number(tail), t);
  if (head === 'front') return arcadeFront(t);
  if (head === 'awning') return awning(Number(tail), t);
  if (head === 'plate') return plates(Number(tail), t);
  if (head === 'veh') {
    const [, kind, part] = name.split('_') as [string, VehicleKind | 'patrol', string];
    return part === 'side' ? vehicleSide(kind, t) : vehicleEnd(kind, part === 'front', t);
  }
  const f = head as Family;
  if (tail === 'a') return upperA(f, t);
  if (tail === 'b') return upperB(f, t);
  if (tail === 'blank') return wall(f, t);
  return ground(f, t);
}

/** One painted tile (tests). */
export function paintTile(name: string): { rgb: Float32Array; glow: Float32Array } {
  const t = new Tile(new Rng(0x7115 + TILES.indexOf(name) * 977));
  paint(name, t);
  return t;
}

/** The whole sheet as two PNGs: albedo (RGB) and glow mask (greyscale). */
export function bakeAtlas(): { albedo: Uint8Array; glow: Uint8Array; width: number; height: number } {
  const width = SHEET.columns * S;
  const height = SHEET_ROWS * S;
  const rgb = new Uint8Array(width * height * 3);
  const glow = new Uint8Array(width * height);
  TILES.forEach((name, index) => {
    const t = new Tile(new Rng(0x7115 + index * 977));
    paint(name, t);
    const ox = (index % SHEET.columns) * S;
    const oy = Math.floor(index / SHEET.columns) * S;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const s = y * S + x;
        const d = (oy + y) * width + ox + x;
        for (let k = 0; k < 3; k++) rgb[d * 3 + k] = Math.max(0, Math.min(255, Math.round(t.rgb[s * 3 + k]! / 4) * 4)); // 6 bits a channel: the sheet packs far smaller
        glow[d] = Math.max(0, Math.min(255, Math.round(t.glow[s]! * 255)));
      }
  });
  return { albedo: encodePng(width, height, 3, rgb), glow: encodePng(width, height, 1, glow), width, height };
}

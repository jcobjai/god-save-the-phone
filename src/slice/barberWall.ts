import { Color } from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 713: what hangs between a barber's glasses, where there was bare wall: the cloths one is put under, rolled
 * towels in a rack, a board with the dryer, the clippers and the scissors, a shelf of tonics. All of it is on the wall, seen
 * from the front.
 */
export const BETWEEN = ['cloths', 'towels', 'board', 'tonics'] as const;
const [CREAM, CHROME, BLACK, WOOD] = [0xf4efe2, 0xc8ced2, 0x1a1b1e, 0x6a4428];
type P2 = readonly [number, number];

/** A flat thing with an edge to it: `l` goes round it anticlockwise, bulging everywhere; lighter above. */
function slab(o: Faces, l: readonly P2[], z0: number, z1: number, c: number, low = 0.8, high = 1.1): void {
  const [lo, hi] = [Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[1]))];
  const tone = (p: P2): Color => col(c, low + ((high - low) * (p[1] - lo)) / (hi - lo || 1));
  for (let i = 1; i < l.length - 1; i++) o.tri([...l[0]!, z1], [...l[i]!, z1], [...l[i + 1]!, z1], tone(l[0]!), tone(l[i]!), tone(l[i + 1]!));
  for (let i = 0; i < l.length; i++) {
    const [a, b] = [l[i]!, l[(i + 1) % l.length]!];
    // The edge underneath is dark, the one on top catches the light.
    const t = col(c, a[0] > b[0] ? 1.35 : 0.5);
    o.tri([...a, z0], [...b, z0], [...b, z1], t);
    o.tri([...a, z0], [...b, z1], [...a, z1], t);
  }
}
/** A flex, hung from point to point. */
function flex(o: Faces, l: readonly P2[], z: number): void {
  for (let i = 1; i < l.length; i++) o.stick([...l[i - 1]!, z], [l[i]![0] + 0.0001, l[i]![1], z], 0.007, col(0x101012));
}
function loop(o: Faces, x: number, y: number, z: number, r: number, t: number, c: number): void {
  for (let i = 0; i < 8; i++) {
    const at = (j: number, d: number): number[] => [x + Math.cos((j / 8) * 6.2832) * d, y + Math.sin((j / 8) * 6.2832) * d, z];
    o.tri(at(i, r - t), at(i, r), at(i + 1, r), col(c, 1.1));
    o.tri(at(i, r - t), at(i + 1, r), at(i + 1, r - t), col(c, 0.8));
  }
}

/** One of them, its middle at x and the wall at `z`. */
export function between(k: Kit, x: number, z: number, n: number, leather: number): void {
  const what = BETWEEN[n % BETWEEN.length]!;
  // The leather of the chairs, unless that is black or cream, beside which nothing would show.
  const { r, g, b } = new Color(leather);
  const c = Math.max(r, g, b) < 0.12 || Math.min(r, g, b) > 0.35 ? 0x9a2430 : leather;
  const o = new Faces();
  if (what === 'cloths') {
    slab(o, [[x - 0.2, 2.07], [x + 0.2, 2.07], [x + 0.2, 2.12], [x - 0.2, 2.12]], z + 0.001, z + 0.022, WOOD);
    for (const [i, e] of [-0.1, 0.1].entries()) {
      // From a peg, gathered at the neck and falling open in folds, striped along its length.
      o.stick([x + e, 2.075, z + 0.02], [x + e, 2.09, z + 0.075], 0.014, col(CHROME));
      const rows = [[0.012, 2.08], [0.034, 2.02], [0.062, 1.9], [0.08, 1.66], [0.092, 1.3 - i * 0.05]] as const;
      const M = 9;
      const at = (j: number, r: number): number[] => {
        const [half, y] = rows[r]!;
        const u = (j / M) * 2 - 1;
        return [x + e + u * half + (r === 4 ? 0.008 * (i ? 1 : -1) : 0), y - (r === 4 ? 0.02 * Math.cos(u * 4 + i) : 0), z + 0.055 + (j % 2 ? 0.018 : -0.012) * Math.min(1, r / 2)];
      };
      const tone = (j: number, r: number, s: number): Color => col(s % 2 ? CREAM : i ? 0x2a3f5a : c, (j % 2 ? 1.12 : 0.62) * (1 - 0.05 * r));
      for (let r = 1; r < rows.length; r++) for (let j = 0; j < M; j++) {
        o.tri(at(j, r - 1), at(j, r), at(j + 1, r), tone(j, r - 1, j), tone(j, r, j), tone(j + 1, r, j));
        o.tri(at(j, r - 1), at(j + 1, r), at(j + 1, r - 1), tone(j, r - 1, j), tone(j + 1, r, j), tone(j + 1, r - 1, j));
      }
    }
  } else if (what === 'towels') {
    for (let row = 0; row < 3; row++) {
      const y = 1.4 + row * 0.24;
      for (const e of [0.05, 0.215]) o.stick([x - 0.2, y - 0.012, z + e], [x + 0.2, y - 0.012, z + e], 0.012, col(CHROME));
      for (let i = 0; i < 3; i++) {
        const [cx, cy, R, f] = [x + (i - 1) * 0.128, y + 0.061, 0.06, z + 0.225];
        const towel = (row + n) % 3 === 1 ? c : CREAM;
        const at = (j: number, r: number, d: number): number[] => [cx + Math.cos((j / 8) * 6.2832) * r, cy + Math.sin((j / 8) * 6.2832) * r, d];
        for (let j = 0; j < 8; j++) {
          const lit = (q: number): Color => col(towel, 0.82 + 0.22 * Math.sin((q / 8) * 6.2832));
          if (j < 4) {
            o.tri(at(j, R, z + 0.03), at(j + 1, R, z + 0.03), at(j + 1, R, f), lit(j));
            o.tri(at(j, R, z + 0.03), at(j + 1, R, f), at(j, R, f), lit(j));
          }
          o.tri(at(j, R, f), at(j + 1, R, f), [cx, cy, f], lit(j), lit(j + 1), col(towel, 0.8));
        }
        // How it is rolled up.
        for (let j = 0; j < 11; j++) {
          const r = (q: number): number => R * (0.88 - q * 0.068);
          o.tri(at(j, r(j), f + 0.001), at(j + 1, r(j + 1), f + 0.001), at(j + 1, r(j + 1) - 0.007, f + 0.001), col(towel, 0.5));
          o.tri(at(j, r(j), f + 0.001), at(j + 1, r(j + 1) - 0.007, f + 0.001), at(j, r(j) - 0.007, f + 0.001), col(towel, 0.58));
        }
      }
    }
    for (const e of [-1, 1]) for (const d of [0.05, 0.215]) slab(o, [[x + e * 0.202 - 0.006, 1.36], [x + e * 0.202 + 0.006, 1.36], [x + e * 0.202 + 0.006, 2.06], [x + e * 0.202 - 0.006, 2.06]], z + d - 0.005, z + d + 0.006, CHROME);
  } else if (what === 'board') {
    slab(o, [[x - 0.2, 1.32], [x + 0.2, 1.32], [x + 0.2, 2.1], [x - 0.2, 2.1]], z + 0.001, z + 0.02, WOOD, 0.85, 1.05);
    slab(o, [[x - 0.18, 1.34], [x + 0.18, 1.34], [x + 0.18, 2.08], [x - 0.18, 2.08]], z + 0.02, z + 0.021, 0xd8c8a4, 0.85, 1.02);
    const f = z + 0.024;
    // The dryer: barrel, nozzle, handle.
    slab(o, [[x - 0.02, 1.76], [x + 0.03, 1.76], [x + 0.02, 1.9], [x - 0.035, 1.9]], f, f + 0.04, BLACK);
    slab(o, [[x - 0.09, 1.905], [x + 0.05, 1.885], [x + 0.085, 1.92], [x + 0.085, 1.97], [x + 0.05, 2.0], [x - 0.09, 1.985]], f, f + 0.075, c, 0.75, 1.3);
    slab(o, [[x - 0.14, 1.915], [x - 0.09, 1.92], [x - 0.09, 1.97], [x - 0.14, 1.975]], f + 0.01, f + 0.06, BLACK, 0.9, 1.6);
    flex(o, [[x + 0.005, 1.765], [x + 0.03, 1.71], [x + 0.1, 1.7], [x + 0.15, 1.78], [x + 0.155, 1.95]], f + 0.004);
    // Clippers, teeth down.
    slab(o, [[x - 0.145, 1.44], [x - 0.095, 1.44], [x - 0.088, 1.53], [x - 0.1, 1.64], [x - 0.14, 1.64], [x - 0.152, 1.53]], f, f + 0.04, BLACK, 0.9, 1.9);
    slab(o, [[x - 0.142, 1.462], [x - 0.098, 1.462], [x - 0.098, 1.482], [x - 0.142, 1.482]], f + 0.04, f + 0.043, 0xd6b060);
    for (let i = 0; i < 6; i++) o.quad(x - 0.145 + i * 0.0088, 1.42, x - 0.14 + i * 0.0088, 1.44, f + 0.02, col(CHROME, 1.1));
    flex(o, [[x - 0.12, 1.64], [x - 0.11, 1.7], [x - 0.15, 1.73], [x - 0.165, 1.66]], f + 0.004);
    // Scissors, open a little, and a comb.
    for (const s of [-1, 1]) {
      o.tri([x + 0.02 + s * 0.008, 1.55, f + 0.012], [x + 0.02 - s * 0.006, 1.56, f + 0.012], [x + 0.02 + s * 0.022, 1.4, f + 0.012], col(CHROME, s > 0 ? 1.15 : 0.85));
      o.tri([x + 0.02 - s * 0.006, 1.55, f + 0.013], [x + 0.02 + s * 0.006, 1.55, f + 0.013], [x + 0.02 - s * 0.026, 1.615, f + 0.013], col(CHROME, 0.8));
      loop(o, x + 0.02 + s * 0.03, 1.635, f + 0.013, 0.023, 0.007, BLACK);
    }
    slab(o, [[x + 0.128, 1.4], [x + 0.146, 1.4], [x + 0.146, 1.63], [x + 0.128, 1.63]], f, f + 0.008, 0x8a4a22, 0.9, 1.4);
    for (let i = 0; i < 14; i++) o.quad(x + 0.1, 1.408 + i * 0.0158, x + 0.128, 1.416 + i * 0.0158, f + 0.005, col(0x8a4a22, 1.1));
  } else {
    const HUES = [0x2f6a4a, 0xb8722a, 0x7a1c2a, 0x2a4a7a, 0xd8d0b8];
    for (const [row, y] of [1.4, 1.68, 1.96].entries()) {
      slab(o, [[x - 0.21, y - 0.022], [x + 0.21, y - 0.022], [x + 0.21, y], [x - 0.21, y]], z + 0.001, z + 0.13, WOOD);
      for (let i = 0; i < 3; i++) {
        const [cx, cz, hue, tall] = [x + (i - 1) * 0.128, z + 0.072, HUES[(i * 2 + row * 3 + n) % HUES.length]!, 0.12 + ((i + row) % 3) * 0.018];
        o.turned(cx, cz, [[0.038, y, col(hue, 0.55)], [0.04, y + tall, col(hue, 1.15)], [0.013, y + tall + 0.03, col(hue, 1.5)], [0.013, y + tall + 0.055, col(CHROME)]], 6);
        // (A corner of the six is not turned to one: a side is.)
        o.quad(cx - 0.018, y + 0.022, cx + 0.018, y + tall * 0.72, cz + 0.0375, col(CREAM));
        o.quad(cx - 0.012, y + tall * 0.42, cx + 0.012, y + tall * 0.5, cz + 0.0385, col(hue, 0.8));
      }
    }
  }
  k.fine(() => o.put(k));
}

/** One in each gap between two chairs of a row. */
export function betweenGlasses(k: Kit, chairs: readonly number[], back: number, look: number, c: number): void {
  for (let i = 1; i < chairs.length; i++) between(k, (chairs[i - 1]! + chairs[i]!) / 2, back + 0.002, i + (look >>> 6) % 4, c);
}

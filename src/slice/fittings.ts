import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { panel } from './vitrine';

/**
 * GFX-MAP, step 651: what a shop is fitted with. The clothes shops' counter was a plain box, the bench one tries shoes on a
 * slab on four pins, and the lengths of cloth in a department store hung like boards.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const OUT = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const BRASS = 0xc89a44;

/** A counter, `w` along x, its front to +z: fielded panels, reeds or drawers by `look`, on a recessed foot under a top with a lip. */
export function fittedCounter(k: Kit, shade: Shade, x: number, z: number, w: number, h: number, d: number, wood: number, top: number, look: number): void {
  k.box('shop', x, 0, z - 0.02, w - 0.06, 0.1, d - 0.1, 0x1c1814, 0, shade);
  k.box('shop', x, 0.1, z, w, h - 0.1, d, wood, 0, shade);
  k.box('shop', x, h, z, w + 0.08, 0.04, d + 0.08, top, 0.008, shade);
  k.fine(() => {
    const o = new Faces();
    const f = z + d / 2;
    const by = shade(new THREE.Vector3(x, h / 2, f), OUT);
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    const [x0, x1] = [x - w / 2, x + w / 2];
    // The shadow the top throws, and a line of brass at the foot.
    const dark = [c(wood, 0.45), c(wood, 0.95)] as const;
    o.tri([x0, h - 0.07, f + 0.002], [x1, h - 0.07, f + 0.002], [x1, h, f + 0.002], dark[1], dark[1], dark[0]);
    o.tri([x0, h - 0.07, f + 0.002], [x1, h, f + 0.002], [x0, h, f + 0.002], dark[1], dark[0], dark[0]);
    o.quad(x0, 0.1, x1, 0.118, f + 0.003, c(BRASS, 0.9));
    const kind = Math.abs(look) % 3;
    if (kind === 0) {
      const n = Math.max(2, Math.round(w / 0.42));
      for (let i = 0; i < n; i++) panel(o, x0 + 0.03 + ((w - 0.06) * i) / n + 0.02, 0.16, x0 + 0.03 + ((w - 0.06) * (i + 1)) / n - 0.02, h - 0.1, f, wood, by * 1.08, 0.035);
    } else if (kind === 1) {
      const n = Math.max(6, Math.round(w / 0.07));
      for (let i = 0; i < n; i++) {
        const [a, b] = [x0 + (w * (i + 0.12)) / n, x0 + (w * (i + 0.88)) / n];
        const m = (a + b) / 2;
        for (const [p, q, e, g, t] of [[a, m, 0.002, 0.016, 0.8], [m, b, 0.016, 0.002, 1.14]] as const) {
          o.tri([p, 0.14, f + e], [q, 0.14, f + g], [q, h - 0.08, f + g], c(wood, t));
          o.tri([p, 0.14, f + e], [q, h - 0.08, f + g], [p, h - 0.08, f + e], c(wood, t));
        }
      }
    } else {
      const n = Math.max(2, Math.round(w / 0.55));
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
        const [a, b] = [x0 + 0.03 + ((w - 0.06) * i) / n, x0 + 0.03 + ((w - 0.06) * (i + 1)) / n];
        const [p, q] = [0.15 + ((h - 0.24) * j) / 3, 0.15 + ((h - 0.24) * (j + 1)) / 3];
        panel(o, a + 0.012, p + 0.012, b - 0.012, q - 0.012, f, wood, by * 1.08, 0.018);
        const m = (a + b) / 2;
        o.quad(m - 0.05, (p + q) / 2 - 0.004, m + 0.05, (p + q) / 2 + 0.014, f + 0.02, c(BRASS, 1.05));
        o.quad(m - 0.05, (p + q) / 2 - 0.014, m + 0.05, (p + q) / 2 - 0.004, f + 0.012, c(0x14100c));
      }
    }
    o.put(k);
  });
}

/** What one sits on to try shoes: a cushion in buttoned squares on turned legs, a rug under it, and a glass for the feet. */
export function settee(k: Kit, shade: Shade, x: number, z: number, w: number, hue: number, look: number): void {
  const d = 0.5;
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.tube('shop', x + a * (w / 2 - 0.1), 0.02, z + b * (d / 2 - 0.08), 0.014, 0.026, 0.3, 0x2a1a12, 12, true);
  k.box('shop', x, 0.3, z, w - 0.04, 0.07, d - 0.04, 0x3a2418, 0, shade);
  const o = new Faces();
  const lit = (p: readonly number[], n: THREE.Vector3): number => shade(new THREE.Vector3(p[0], p[1], p[2]), n);
  const [n, m] = [Math.max(2, Math.round(w / 0.25)), 2];
  const [y0, y1, e] = [0.37, 0.475, 0.045];
  // Its sides, drawn in at the top.
  const ring = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as const;
  ring.forEach(([a, b], i) => {
    const [p, q] = ring[(i + 1) % 4]!;
    const t = [0.5, 0.72, 1, 0.66][i]!;
    const [s0, s1] = [[x + a, y0, z + b], [x + p, y0, z + q]];
    const [t0, t1] = [[x + a * (1 - (e * 2) / w), y1, z + b * (1 - (e * 2) / d)], [x + p * (1 - (e * 2) / w), y1, z + q * (1 - (e * 2) / d)]];
    const by = lit([x, y0, z], OUT) * t;
    o.tri(s1, s0, t0, col(hue, by * 0.62), col(hue, by * 0.62), col(hue, by * 1.05));
    o.tri(s1, t0, t1, col(hue, by * 0.62), col(hue, by * 1.05), col(hue, by * 1.05));
  });
  // Its top in pillows: each a low hill, dark where they are buttoned down.
  const by = lit([x, y1, z], UP) * 1.3;
  const [tw, td] = [w - e * 2, d - e * 2];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const [a, b] = [x - tw / 2 + (tw * i) / n, x - tw / 2 + (tw * (i + 1)) / n];
    const [f, g] = [z + td / 2 - (td * j) / m, z + td / 2 - (td * (j + 1)) / m];
    const peak = [(a + b) / 2, y1 + 0.022, (f + g) / 2];
    const at = [[a, y1, f], [b, y1, f], [b, y1, g], [a, y1, g]];
    at.forEach((p, s) => o.tri(p, at[(s + 1) % 4]!, peak, col(hue, by * 0.5), col(hue, by * 0.5), col(hue, by * [1.12, 0.98, 0.84, 0.94][s]!)));
  }
  // The rug, flat on the boards, with a border and a stripe.
  const rug = [[0x6a2a2a, 0xd8b878], [0x24405a, 0xd8d0b8], [0x3a5240, 0xc89a5a]][Math.abs(look) % 3]!;
  const [rw, rd] = [w / 2 + 0.3, d / 2 + 0.42];
  const flat = (a: number, b: number, y: number, c: number, t: number): void => {
    const tone = col(c, lit([x, 0, z], UP) * t * 1.25);
    o.tri([x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], tone);
    o.tri([x - a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], tone);
  };
  flat(rw, rd, 0.03, rug[0]!, 0.85);
  flat(rw - 0.07, rd - 0.07, 0.033, rug[1]!, 0.8);
  flat(rw - 0.11, rd - 0.11, 0.036, rug[0]!, 0.95);
  o.put(k);
  // The glass leans back on the floor at one end, for shoes only.
  const s = look % 2 ? 1 : -1;
  k.fine(() => k.move(x + s * (w / 2 + 0.36), 0.03, z + 0.12, () => {
    k.box('shop', 0, 0, 0, 0.36, 0.42, 0.03, 0x3a2418, 0, shade);
    const g = new Faces();
    const [dim, pale] = [col(0x6a7a80, 0.8), col(0xcfe0e4, 0.95)];
    g.tri([-0.15, 0.03, 0.0165], [0.15, 0.03, 0.0165], [0.15, 0.39, 0.0165], dim, dim, pale);
    g.tri([-0.15, 0.03, 0.0165], [0.15, 0.39, 0.0165], [-0.15, 0.39, 0.0165], dim, pale, pale);
    g.put(k);
  }, -s * 0.5, -0.3));
}

/** A length of cloth over the edge of a shelf at `y`: gathered at the edge, in folds that open as it falls, its hem uneven. */
export function drape(k: Kit, x: number, y: number, z: number, w: number, long: number, c: number, stripe: number | undefined, n: number): void {
  const o = new Faces();
  const folds = 10;
  const at = (i: number, t: number): number[] => {
    const u = i / folds - 0.5;
    const deep = Math.sin(i * 1.7 + n) * (0.006 + 0.022 * t);
    return [x + u * w * (0.72 + 0.28 * t), y - long * t - (t === 1 ? Math.sin(i * 1.7 + n + 0.6) * 0.016 : 0), z + 0.026 + deep];
  };
  const tone = (i: number, t: number): THREE.Color => {
    // By which way the cloth turns there.
    const turn = Math.cos(i * 1.7 + n);
    return col(stripe !== undefined && i % 4 === 1 ? stripe : c, (0.86 - turn * 0.3 * (0.4 + 0.6 * t)) * (1.08 - 0.16 * t));
  };
  // Over the edge, then down.
  for (let i = 0; i < folds; i++) {
    const [a, b] = [at(i, 0), at(i + 1, 0)];
    const back = (p: number[]): number[] => [p[0]!, y + 0.006, z - 0.05];
    o.tri(a, b, back(b), tone(i, 0));
    o.tri(a, back(b), back(a), tone(i, 0));
    for (const [t0, t1] of [[0, 0.4], [0.4, 1]] as const) {
      const [p, q, r, s] = [at(i, t1), at(i + 1, t1), at(i + 1, t0), at(i, t0)];
      o.tri(p, q, r, tone(i, t1), tone(i + 1, t1), tone(i + 1, t0));
      o.tri(p, r, s, tone(i, t1), tone(i + 1, t0), tone(i, t0));
    }
  }
  o.put(k);
}

import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type Pt = readonly [number, number];
/** GFX-MAP, step 626: what is on the badge of a pump: a crown, a pigeon, a telephone, an ear of barley, an anchor, a sun. */
export const CLIPS = 6;
const GOLD = 0xd9ae48;
const CARD = [0x7a1420, 0x1c4a34, 0x20305c, 0x5a3014, 0xe6dcc2, 0x241c30] as const;
const HANDLE = [0x22140e, 0xe9e2d0, 0x5a1c16, 0x1c2a22] as const;

/** A beer pump on a bar, its foot at y, its badge to the room (+z); `n` is which beer. */
export function handpull(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y + 0.2, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.afar(() => k.box('shop', x, y, z, 0.05, 0.5, 0.05, HANDLE[n % 4]!, 0, shade));
  k.fine(() => {
    const o = new Faces();
    const [brass, wood] = [(t: number) => c(GOLD, t), (t: number) => c(HANDLE[n % 4]!, t)];
    // Turned: a brass foot, the neck, a collar, the handle that swells and narrows, a brass end.
    o.turned(x, z, [[0.036, y, brass(0.6)], [0.036, y + 0.02, brass(0.95)], [0.02, y + 0.04, brass(0.7)], [0.018, y + 0.2, brass(0.95)], [0.026, y + 0.215, brass(1.15)], [0.014, y + 0.235, wood(0.7)], [0.028, y + 0.36, wood(1.25)], [0.019, y + 0.46, wood(0.9)], [0.021, y + 0.475, brass(1.1)], [0, y + 0.495, brass(1.3)]], 7);
    // The badge: a shield, a round or an arched board, with a gilt edge.
    const [bx, byy, f] = [x, y + 0.2, z + 0.04];
    const SHAPES: readonly (readonly Pt[])[] = [
      [[0, -0.075], [0.045, -0.035], [0.055, 0.02], [0.055, 0.065], [0, 0.075], [-0.055, 0.065], [-0.055, 0.02], [-0.045, -0.035]],
      Array.from({ length: 12 }, (_, i): Pt => [Math.cos((i * Math.PI) / 6) * 0.066, Math.sin((i * Math.PI) / 6) * 0.066]),
      [[-0.05, -0.065], [0.05, -0.065], [0.05, 0.03], [0.034, 0.062], [0, 0.076], [-0.034, 0.062], [-0.05, 0.03]],
    ];
    const plate = (grow: number, up: number, hex: THREE.Color): void => {
      const s = SHAPES[n % 3]!;
      for (let i = 1; i + 1 < s.length; i++) o.tri(...([s[0]!, s[i]!, s[i + 1]!].map(([u, v]) => [bx + u * grow, byy + v * grow, f + up]) as [number[], number[], number[]]), hex);
    };
    const card = CARD[n % CLIPS]!;
    plate(1.1, 0, brass(1.05));
    plate(1, 0.001, c(card));
    const ink = card === 0xe6dcc2 ? c(0x20305c) : c(0xf0dca0);
    const tri = (a: Pt, b: Pt, d: Pt, t = ink): void => o.tri([bx + a[0], byy + a[1], f + 0.002], [bx + b[0], byy + b[1], f + 0.002], [bx + d[0], byy + d[1], f + 0.002], t);
    const bar = (u0: number, v0: number, u1: number, v1: number, t = ink): void => (tri([u0, v0], [u1, v0], [u1, v1], t), tri([u0, v0], [u1, v1], [u0, v1], t));
    const kind = n % CLIPS;
    if (kind === 0) {
      bar(-0.03, -0.012, 0.03, 0);
      for (const e of [-1, 0, 1]) tri([e * 0.02 - 0.01, 0.002], [e * 0.02 + 0.01, 0.002], [e * 0.026, e ? 0.034 : 0.04]);
    } else if (kind === 1) {
      // A pigeon, going.
      tri([-0.034, 0.002], [0.012, -0.014], [0.018, 0.02]);
      tri([-0.012, 0.004], [0.012, 0.006], [-0.018, 0.044]);
      tri([0.01, 0.006], [0.03, 0.022], [0.012, 0.03]);
      tri([0.028, 0.018], [0.04, 0.02], [0.027, 0.025], brass(1.2));
    } else if (kind === 2) {
      bar(-0.017, -0.022, 0.017, 0.044);
      bar(-0.012, -0.012, 0.012, 0.036, c(card, 0.7));
      bar(-0.004, -0.019, 0.004, -0.015, c(card));
    } else if (kind === 3) {
      bar(-0.0015, -0.024, 0.0015, 0.03);
      for (let i = 0; i < 4; i++) for (const e of [-1, 1]) tri([0, -0.008 + i * 0.012], [e * 0.016, 0.004 + i * 0.012], [e * 0.004, 0.01 + i * 0.012]);
      tri([-0.005, 0.034], [0.005, 0.034], [0, 0.05]);
    } else if (kind === 4) {
      bar(-0.0025, -0.02, 0.0025, 0.036);
      bar(-0.014, 0.022, 0.014, 0.027);
      for (const e of [-1, 1]) {
        tri([0, -0.024], [e * 0.024, -0.004], [0, -0.014]);
        tri([e * 0.03, -0.008], [e * 0.016, -0.002], [e * 0.026, 0.008]);
      }
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        tri([Math.cos(a - 0.3) * 0.014, 0.012 + Math.sin(a - 0.3) * 0.014], [Math.cos(a + 0.3) * 0.014, 0.012 + Math.sin(a + 0.3) * 0.014], [Math.cos(a) * 0.033, 0.012 + Math.sin(a) * 0.033]);
      }
      bar(-0.01, 0.002, 0.01, 0.022);
    }
    // Where its name goes.
    bar(-0.034, -0.038, 0.034, -0.029);
    o.put(k);
  });
}

/** The looking glass behind a bar, `w` by `h`, its foot at y: a gilt line round it cut in at the corners, and a crown over two scrolls. */
export function barGlass(k: Kit, shade: Shade, x: number, y: number, z: number, w: number, h: number): void {
  k.box('shop', x, y, z, w, h, 0.03, 0x9aa8a8, 0, shade);
  k.fine(() => {
    const f = z + 0.0165;
    const by = shade(new THREE.Vector3(x, y + h / 2, f), new THREE.Vector3(0, 0, 1));
    const [gold, pale, o] = [col(GOLD, by), col(0xb9c6c6, by), new Faces()];
    // A sheen across it.
    for (const [at, wide] of [[-0.2, 0.12], [0.02, 0.04]] as const) {
      const [a, s] = [x + at * w, h * 0.25];
      o.tri([a, y + 0.03, f], [a + wide * w, y + 0.03, f], [a + wide * w + s, y + h - 0.03, f], pale);
      o.tri([a, y + 0.03, f], [a + wide * w + s, y + h - 0.03, f], [a + s, y + h - 0.03, f], pale);
    }
    const [L, B, T, t, d] = [w / 2 - 0.06, y + 0.06, y + h - 0.06, 0.012, 0.09];
    for (const e of [-1, 1]) {
      o.quad(x + e * L - t / 2, B + d, x + e * L + t / 2, T - d, f + 0.001, gold);
      for (const v of [B + d, T - d]) o.quad(x + e * (L - d / 2) - d / 2, v - t / 2, x + e * (L - d / 2) + d / 2, v + t / 2, f + 0.001, gold);
      for (const [v0, v1] of [[B, B + d], [T - d, T]] as const) o.quad(x + e * (L - d) - t / 2, v0, x + e * (L - d) + t / 2, v1, f + 0.001, gold);
    }
    for (const v of [B, T]) o.quad(x - L + d, v - t / 2, x + L - d, v + t / 2, f + 0.001, gold);
    const R = Math.min(0.2, w * 0.22);
    const m = y + h * 0.56;
    o.quad(x - R, m, x + R, m + R * 0.28, f + 0.002, gold);
    for (const e of [-1, 0, 1]) o.tri([x + (e * 0.67 - 0.3) * R, m + R * 0.34, f + 0.002], [x + (e * 0.67 + 0.3) * R, m + R * 0.34, f + 0.002], [x + e * R * 0.88, m + R * (e ? 1.05 : 1.25), f + 0.002], gold);
    // Under it, two leaves and a line.
    for (const e of [-1, 1]) for (const [u, v] of [[0.35, -0.3], [0.8, -0.24], [1.2, -0.1]] as const) o.tri([x + e * R * (u - 0.3), m + R * (v - 0.12), f + 0.002], [x + e * R * (u + 0.12), m + R * (v - 0.1), f + 0.002], [x + e * R * (u + 0.16), m + R * (v + 0.18), f + 0.002], gold);
    o.quad(x - R * 0.8, m - R * 0.78, x + R * 0.8, m - R * 0.7, f + 0.002, gold);
    o.put(k);
  });
}

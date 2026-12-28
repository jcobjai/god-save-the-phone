import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 631: what a shop rings things up on. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const OUT = new THREE.Vector3(0, 0, 1);
const [CASE, EDGE, GLOW, PAPER] = [0x2a2e32, 0x4c5258, 0x8af0b8, 0xf2efe4];
/** Which of the seven strokes each figure has: top, two upper sides, middle, two lower sides, foot. */
const FIGURES = [0b1110111, 0b0010010, 0b1011101, 0b1011011, 0b0111010, 0b1101011, 0b1101111, 0b1010010, 0b1111111, 0b1111011] as const;

/** On a counter at height y, its drawer's middle at (x, z), whoever serves at -z: a drawer, a screen that turns its back on us, what we owe, and where to tap. `n`: which price. */
export function till(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  k.fine(() => {
    const by = shade(new THREE.Vector3(x, y, z), OUT);
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    k.box('shop', x, y, z, 0.32, 0.085, 0.3, CASE, 0, shade);
    k.box('shop', x, y + 0.085, z - 0.05, 0.05, 0.08, 0.05, EDGE, 0, shade);
    k.move(x, y + 0.13, z - 0.05, () => k.box('shop', 0, 0, 0, 0.29, 0.2, 0.022, CASE, 0, shade), 0, 0.28);
    // Where one taps, on its foot.
    k.box('shop', x + 0.245, y, z + 0.06, 0.07, 0.03, 0.09, EDGE, 0, shade);
    k.move(x + 0.245, y + 0.03, z + 0.06, () => k.box('shop', 0, 0, 0, 0.078, 0.13, 0.018, CASE, 0, shade), 0, -0.5);
    const o = new Faces();
    const f = z + 0.151;
    // The drawer's edge, its lock, and the last one's receipt.
    o.quad(x - 0.15, y + 0.066, x + 0.15, y + 0.07, f, c(EDGE, 1.2));
    o.quad(x - 0.008, y + 0.03, x + 0.008, y + 0.046, f, c(0xc8b070));
    o.tri([x - 0.13, y + 0.087, z + 0.06], [x - 0.07, y + 0.087, z + 0.06], [x - 0.07, y + 0.1, z + 0.145], c(PAPER));
    o.tri([x - 0.13, y + 0.087, z + 0.06], [x - 0.07, y + 0.1, z + 0.145], [x - 0.13, y + 0.1, z + 0.145], c(PAPER));
    // What is owed, on a little screen of its own.
    const [px, py, pz] = [x + 0.03, y + 0.087, z + 0.1];
    o.quad(px - 0.075, py, px + 0.085, py + 0.066, pz, c(CASE, 0.7));
    o.quad(px - 0.069, py + 0.006, px + 0.079, py + 0.06, pz + 0.001, col(0x0c2018));
    const lit = col(GLOW);
    for (let i = 0; i < 3; i++) {
      const on = FIGURES[Math.floor(hash01((n + Math.round((x - z) * 50) * 17) * 3 + i, 631) * 9.99)]!;
      const [a, b, t] = [px - 0.056 + i * 0.044 + (i ? 0.008 : 0), py + 0.014, 0.0055];
      const [w, h] = [0.026, 0.038];
      const bar = (bit: number, u0: number, v0: number, u1: number, v1: number): void => void (on & bit && o.quad(a + u0, b + v0, a + u1, b + v1, pz + 0.002, lit));
      bar(64, 0, h - t, w, h);
      bar(32, 0, h / 2, t, h);
      bar(16, w - t, h / 2, w, h);
      bar(8, 0, h / 2 - t / 2, w, h / 2 + t / 2);
      bar(4, 0, 0, t, h / 2);
      bar(2, w - t, 0, w, h / 2);
      bar(1, 0, 0, w, t);
    }
    o.quad(px - 0.022, py + 0.014, px - 0.016, py + 0.02, pz + 0.002, lit);
    // The keys and the screen of the other, leaning back.
    const lean = (u: number, v: number): number[] => [x + 0.245 + u, y + 0.03 + v * Math.cos(0.5) + 0.0095 * Math.sin(0.5), z + 0.06 - v * Math.sin(0.5) + 0.0125 * Math.cos(0.5)];
    const flat = (u0: number, v0: number, u1: number, v1: number, t: THREE.Color): void => {
      o.tri(lean(u0, v0), lean(u1, v0), lean(u1, v1), t);
      o.tri(lean(u0, v0), lean(u1, v1), lean(u0, v1), t);
    };
    flat(-0.031, 0.082, 0.031, 0.121, col(0xbfe0f0));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) flat(-0.03 + i * 0.022, 0.012 + r * 0.021, -0.014 + i * 0.022, 0.026 + r * 0.021, c(r ? 0xd8dadc : [0xc83a30, 0xe0b040, 0x3a9a5a][i]!));
    o.put(k);
  });
  k.afar(() => k.box('shop', x, y, z, 0.3, 0.25, 0.22, CASE, 0, shade));
}

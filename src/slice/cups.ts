import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { print } from './prints';

/** GFX-MAP, step 597: what stands on a café's tables and benches: a cup with a handle, a laptop with keys, a book with a cover. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
/** What is drawn in the milk; black has none. */
export const FOAM = ['leaf', 'heart', 'crown', 'black'] as const;
const CUPS = [0xf6f4ee, 0xf6f4ee, 0x2f5a5a, 0xb8502e] as const;

export function coffee(k: Kit, shade: Shade, x: number, y: number, z: number, n: number, turn: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const china = CUPS[(n * 3 + Math.floor(turn * 7)) % CUPS.length]!;
  k.fine(() => k.move(x, y, z, () => {
    const o = new Faces();
    o.turned(0, 0, [[0.05, 0, c(china, 0.55)], [0.074, 0.009, c(china)], [0.045, 0.004, c(china, 0.85)], [0.03, 0.005, c(china, 0.6)]], 11);
    const foam = FOAM[n % FOAM.length]!;
    const black = foam === 'black';
    o.turned(0, 0, [[0.022, 0.005, c(china, 0.6)], [0.038, 0.03, c(china, 0.86)], [0.043, 0.062, c(china)], [0.0395, 0.062, c(china, 0.95)], [0.0385, 0.055, c(black ? 0x1c0e08 : 0x7a4420)], [0, 0.055, c(black ? 0x2e180e : 0xb87a40)]], 11);
    const pale = c(0xf6e6c8);
    const flat = (...l: (readonly [number, number])[]): void => {
      for (let i = 1; i < l.length - 1; i++) o.tri([l[0]![0], 0.0562, l[0]![1]], [l[i]![0], 0.0562, l[i]![1]], [l[i + 1]![0], 0.0562, l[i + 1]![1]], pale);
    };
    if (foam === 'leaf') for (const v of [-0.018, -0.006, 0.006]) for (const s of [-1, 1]) flat([0, v], [s * 0.016, v + 0.006], [s * 0.012, v + 0.013], [0, v + 0.008]);
    else if (foam === 'heart') flat([0, -0.022], [0.02, 0.001], [0.018, 0.013], [0.008, 0.016], [0, 0.008], [-0.008, 0.016], [-0.018, 0.013], [-0.02, 0.001]);
    else if (foam === 'crown') for (const s of [-1, 0, 1]) flat([s * 0.012 - 0.008, -0.013], [s * 0.012 + 0.008, -0.013], [s * 0.017, 0.016 - Math.abs(s) * 0.003]);
    // The handle, and a spoon in the saucer.
    const bend: [number, number][] = [[0.04, 0.052], [0.058, 0.05], [0.062, 0.036], [0.05, 0.024], [0.034, 0.022]];
    for (let i = 1; i < bend.length; i++) {
      const [[a, b], [d, e]] = [bend[i - 1]!, bend[i]!];
      for (const s of [-1, 1]) {
        o.tri([a, b, s * 0.004], [d, e, s * 0.004], [d, e - 0.007, s * 0.004], c(china, 0.8));
        o.tri([a, b, s * 0.004], [d, e - 0.007, s * 0.004], [a, b - 0.007, s * 0.004], c(china, 0.8));
      }
      o.tri([a, b, -0.004], [d, e, -0.004], [d, e, 0.004], c(china));
      o.tri([a, b, -0.004], [d, e, 0.004], [a, b, 0.004], c(china));
    }
    o.stick([-0.04, 0.009, 0.05], [0.045, 0.009, 0.054], 0.004, c(0xc4c8ca));
    o.turned(-0.046, 0.05, [[0.009, 0.011, c(0xdfe3e5)], [0, 0.009, c(0x8a9094)]], 6, 1.4, 1);
    o.put(k);
  }, turn));
}

/** Its keys to −z, where whoever has it sits; its lid's back to the street. */
export function laptop(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const shell = [0xb8bcbe, 0x4a4e54, 0xc8b49c][n % 3]!;
  k.box('shop', x, y, z, 0.31, 0.014, 0.21, shell, 0, shade);
  k.move(x, y + 0.014, z + 0.105, () => k.box('shop', 0, 0, 0, 0.31, 0.205, 0.008, shell, 0, shade), 0, 0.28);
  k.fine(() => {
    k.move(x, y + 0.0152, z, () => {
      const o = new Faces();
      const flat = (x0: number, z0: number, x1: number, z1: number, t: THREE.Color, h = 0): void => {
        o.tri([x0, h, z0], [x1, h, z0], [x1, h, z1], t);
        o.tri([x0, h, z0], [x1, h, z1], [x0, h, z1], t);
      };
      flat(-0.135, -0.02, 0.135, 0.085, c(0x1c1e20));
      for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) flat(-0.13 + i * 0.0445 + row * 0.002, -0.014 + row * 0.024, -0.092 + i * 0.0445 + row * 0.002, 0.003 + row * 0.024, c(0x4a4e52), 0.0008);
      flat(-0.045, -0.09, 0.045, -0.03, c(shell, 0.8));
      o.put(k);
    });
    // The lid: lit within, a crown stuck on its back.
    k.move(x, y + 0.014, z + 0.105, () => {
      const l = new Faces();
      const [s, g] = [c(0xdfe8f0, 1.1), c(shell, 0.55)];
      l.quad(-0.145, 0.012, 0.145, 0.195, -0.0052, s);
      for (let i = 0; i < 5; i++) l.quad(-0.12, 0.165 - i * 0.026, -0.02 + ((i * 7 + n) % 5) * 0.028, 0.175 - i * 0.026, -0.006, c(i ? 0x8a96a4 : 0x2f4a66));
      for (const e of [-1, 0, 1]) l.tri([e * 0.012 - 0.009, 0.092, 0.0052], [e * 0.012 + 0.009, 0.092, 0.0052], [e * 0.017, 0.122 - Math.abs(e) * 0.004, 0.0052], g);
      l.put(k);
    }, 0, 0.28);
  });
}

/** A book left lying, its cover up; its foot to whoever sits at −z. */
export function reading(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const [w, h] = [0.14, 0.21];
  k.box('shop', x, y + 0.003, z, w - 0.006, 0.022, h - 0.008, 0xe6dcc4, 0, shade);
  k.fine(() => {
    k.box('shop', x, y, z, w, 0.003, h, 0x2a2420, 0, shade);
    k.move(x, y + 0.027, z, () => print(k, 'cover', n, 0, 0, 0, w, h, 0, 0.92), Math.PI, -Math.PI / 2);
  });
}

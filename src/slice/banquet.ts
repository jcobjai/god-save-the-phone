import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 598: the round table of a Chinese restaurant, its middle at (x, z): a cloth in folds, a tray that turns with a pot
 * and dishes on it, and four places with bowl, spoon and chopsticks.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
export const ROUND = 0.56;
const TOP = 0.75;
const [CHINA, BLUE, LACQUER, DARK] = [0xf4f2ea, 0x35598a, 0x7a1c18, 0x2a1a12];

/** What is on the tray, each on a plate of its own about (x, z), `y` the plate's hollow. */
const DISHES: readonly ((o: Faces, x: number, y: number, z: number, c: (hex: number, by?: number) => THREE.Color) => void)[] = [
  // Greens, laid one way.
  (o, x, y, z, c) => {
    for (let i = 0; i < 6; i++) {
      const u = x - 0.03 + i * 0.012;
      o.stick([u, y, z - 0.035], [u + 0.006, y + 0.008, z + 0.012], 0.01, c(0xcfe0a8, 0.9 + (i % 2) * 0.12));
      o.tri([u - 0.006, y + 0.014, z + 0.008], [u + 0.018, y + 0.016, z + 0.012], [u + 0.008, y + 0.01, z + 0.045], c(0x3f7a2c), c(0x5a9a3a), c(0x2f6224));
    }
  },
  // Roast meat in slices, leaning on each other.
  (o, x, y, z, c) => {
    for (let i = 0; i < 7; i++) {
      const u = x - 0.04 + i * 0.012;
      for (const [w, t, d] of [[0.024, 0x9a3c14, 0], [0.02, 0xe0a878, 0.002]] as const) {
        o.tri([u + d, y, z - w], [u + d, y, z + w], [u + d + 0.012, y + 0.024, z + w * 0.8], c(t));
        o.tri([u + d, y, z - w], [u + d + 0.012, y + 0.024, z + w * 0.8], [u + d + 0.012, y + 0.024, z - w * 0.8], c(t, 1.15));
      }
    }
  },
  // Dumplings.
  (o, x, y, z, c) => {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.57;
      const r = i === 4 ? 0 : 0.03;
      o.turned(x + Math.cos(a) * r, z + Math.sin(a) * r, [[0.015, y, c(0xc8b48c)], [0.017, y + 0.01, c(0xf4ead0)], [0.004, y + 0.021, c(0xfcf6e4)], [0.008, y + 0.027, c(0xe4d4ac)]], 6);
    }
  },
  // Rice, heaped.
  (o, x, y, z, c) => {
    o.turned(x, z, [[0.045, y, c(0xd8d0bc)], [0.036, y + 0.02, c(0xf8f4e8)], [0, y + 0.034, c(0xfffcf2)]], 9);
    for (let i = 0; i < 5; i++) o.stick([x + Math.cos(i * 2.1) * 0.012, y + 0.028, z + Math.sin(i * 2.1) * 0.012], [x + Math.cos(i * 2.1 + 0.6) * 0.022, y + 0.024, z + Math.sin(i * 2.1 + 0.6) * 0.022], 0.005, c(0x5a9a3a));
  },
];

export function banquet(k: Kit, shade: Shade, x: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, TOP, z), new THREE.Vector3(0, 1, 0));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.move(x, 0, z, () => {
    k.tube('shop', 0, 0, 0, 0.24, 0.28, 0.03, DARK, 12);
    k.tube('shop', 0, 0.03, 0, 0.05, 0.05, 0.7, DARK, 6, true);
    // The cloth: its top, then the fall of it, out and in.
    const o = new Faces();
    const N = 28;
    o.turned(0, 0, [[ROUND, TOP, c(CHINA, 0.96)], [0, TOP, c(CHINA)]], N);
    for (let i = 0; i < N; i++) {
      const at = (j: number, hem: boolean): number[] => {
        const a = (j / N) * Math.PI * 2;
        const r = hem ? ROUND + (j % 2 ? 0.032 : 0.004) : ROUND;
        return [Math.cos(a) * r, hem ? TOP - 0.25 - (j % 4 === 1 ? 0.012 : 0) : TOP, Math.sin(a) * r];
      };
      const hem = (j: number): THREE.Color => c(CHINA, j % 2 ? 0.86 : 0.56);
      o.tri(at(i, false), at(i + 1, false), at(i + 1, true), c(CHINA, 0.88), c(CHINA, 0.88), hem(i + 1));
      o.tri(at(i, false), at(i + 1, true), at(i, true), c(CHINA, 0.88), hem(i + 1), hem(i));
    }
    o.put(k);
    k.fine(() => {
      const l = new Faces();
      // The tray, gilt round its edge.
      const y = TOP + 0.034;
      l.turned(0, 0, [[0.21, TOP + 0.014, c(LACQUER, 0.5)], [0.218, y - 0.002, c(0xc9a24a)], [0.209, y, c(0xe0bc64)], [0.2085, y, c(LACQUER)], [0, y, c(LACQUER, 1.2)]], 18);
      // The pot in the middle: body, lid, knob, spout, handle.
      const pot = [0xf0eee4, 0x35598a, 0x6a3a24, 0x7a9a84][n % 4]!;
      l.turned(0, 0, [[0.036, y, c(pot, 0.55)], [0.062, y + 0.035, c(pot, 0.95)], [0.045, y + 0.074, c(pot, 1.05)], [0.03, y + 0.08, c(pot, 0.65)], [0.006, y + 0.092, c(pot, 1.1)], [0.011, y + 0.103, c(pot, 1.1)], [0, y + 0.11, c(pot, 1.15)]], 9);
      l.stick([0.052, y + 0.03, 0], [0.09, y + 0.072, 0], 0.014, c(pot, 0.95));
      const loop = [[-0.048, 0.062], [-0.08, 0.066], [-0.09, 0.042], [-0.056, 0.022]] as const;
      for (let i = 1; i < loop.length; i++) l.stick([loop[i - 1]![0], y + loop[i - 1]![1], 0], [loop[i]![0], y + loop[i]![1], 0], 0.009, c(pot, 0.85));
      // Three dishes about it.
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + n * 0.7 + 0.5;
        const [px, pz] = [Math.cos(a) * 0.137, Math.sin(a) * 0.137];
        l.turned(px, pz, [[0.062, y + 0.013, c(BLUE)], [0.056, y + 0.013, c(CHINA)], [0, y + 0.004, c(CHINA, 0.86)]], 8);
        DISHES[(i + n) % DISHES.length]!(l, px, y + 0.005, pz, c);
      }
      l.put(k);
      for (let i = 0; i < 4; i++) k.move(0, 0, 0, () => {
        // A place, whoever eats there at +x: bowl on its plate, spoon in the bowl, chopsticks on their rest.
        const p = new Faces();
        p.turned(0.4, 0, [[0.084, TOP + 0.011, c(BLUE)], [0.078, TOP + 0.011, c(CHINA)], [0.028, TOP + 0.003, c(CHINA, 0.62)], [0.053, TOP + 0.034, c(BLUE)], [0.058, TOP + 0.05, c(CHINA)], [0.03, TOP + 0.02, c(CHINA, 0.55)], [0, TOP + 0.018, c(CHINA, 0.65)]], 8);
        p.stick([0.405, TOP + 0.03, 0.01], [0.375, TOP + 0.066, 0.05], 0.01, c(CHINA));
        for (const d of [0, 0.011]) p.stick([0.3, TOP + 0.011, 0.105 + d], [0.5, TOP + 0.005, 0.11 + d], 0.005, c(LACQUER, 0.9));
        p.stick([0.33, TOP, 0.095], [0.33, TOP, 0.13], 0.01, c(BLUE));
        // A small cup of tea.
        p.turned(0.31, -0.1, [[0.016, TOP, c(CHINA, 0.6)], [0.025, TOP + 0.034, c(CHINA)], [0.021, TOP + 0.03, c(0x9a6a24)], [0, TOP + 0.03, c(0xb8842e)]], 6);
        p.put(k);
      }, (i * Math.PI) / 2);
    });
  });
}

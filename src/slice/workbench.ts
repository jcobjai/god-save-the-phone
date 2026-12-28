import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 602: what lies on a mender's bench, one thing to a place about (x, z), the bench's top at `y`; its front to +z. */
export const TOOLS = ['vice', 'oil', 'spanners', 'pump', 'chain', 'box'] as const;
const [STEEL, DARK] = [0xb4b9bd, 0x2a2d30];
export function bench(k: Kit, x: number, y: number, z: number, n: number): void {
  const what = TOOLS[((n % TOOLS.length) + TOOLS.length) % TOOLS.length]!;
  const c = (hex: number, by = 1): THREE.Color => col(hex, by);
  k.fine(() => k.move(x, y, z, () => {
    const o = new Faces();
    const block = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number): void => {
      o.quad(x0, y0, x1, y1, z1, c(hex, 0.92));
      o.tri([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], c(hex, 1.15));
      o.tri([x0, y1, z1], [x1, y1, z0], [x0, y1, z0], c(hex, 1.15));
      for (const [u, s] of [[x0, 0.7], [x1, 0.62]] as const) {
        o.tri([u, y0, z0], [u, y0, z1], [u, y1, z1], c(hex, s));
        o.tri([u, y0, z0], [u, y1, z1], [u, y1, z0], c(hex, s));
      }
    };
    if (what === 'vice') {
      const blue = 0x2f5a8a;
      o.turned(0, 0, [[0.075, 0, c(blue, 0.6)], [0.06, 0.035, c(blue)], [0.04, 0.06, c(blue, 0.8)]], 9);
      block(-0.075, 0.055, -0.05, -0.008, 0.16, 0.05, blue);
      block(0.022, 0.055, -0.05, 0.075, 0.16, 0.05, blue);
      block(-0.014, 0.14, -0.052, -0.004, 0.168, 0.052, STEEL);
      block(0.018, 0.14, -0.052, 0.028, 0.168, 0.052, STEEL);
      block(-0.02, 0.07, -0.02, 0.12, 0.095, 0.02, STEEL);
      block(0.12, 0.025, -0.006, 0.132, 0.14, 0.006, STEEL);
    } else if (what === 'oil') {
      for (const [u, v, h, hex] of [[-0.07, 0, 0.13, 0xc8402f], [0.02, 0.03, 0.1, 0x2f7a4a], [0.1, -0.02, 0.15, 0xe0b030]] as const) {
        o.turned(u, v, [[0.034, 0, c(hex, 0.6)], [0.034, h * 0.3, c(hex)], [0.0345, h * 0.3, c(0xf4ecd8)], [0.0345, h * 0.72, c(0xf4ecd8)], [0.034, h * 0.72, c(hex)], [0.034, h, c(hex, 1.1)], [0.009, h + 0.025, c(STEEL)], [0.004, h + 0.07, c(STEEL, 1.1)]], 9);
      }
    } else if (what === 'spanners') {
      // In a roll of canvas, smallest first.
      block(-0.17, 0, -0.09, 0.17, 0.006, 0.11, 0x6a5a3c);
      for (let i = 0; i < 6; i++) {
        const [u, l] = [-0.135 + i * 0.053, 0.05 + i * 0.008];
        o.stick([u, 0.006, -l], [u + 0.008, 0.006, l], 0.01, c(STEEL, 1.05));
        for (const s of [-1, 1]) o.turned(u + (s > 0 ? 0.008 : 0), s * l, [[0.014, 0.012, c(STEEL)], [0.007, 0.017, c(DARK)], [0, 0.0165, c(DARK)]], 6);
      }
    } else if (what === 'pump') {
      o.turned(0, 0, [[0.05, 0, c(DARK)], [0.045, 0.02, c(DARK, 1.6)], [0.018, 0.022, c(0xd0a030, 0.8)], [0.018, 0.2, c(0xe0b84a)], [0.022, 0.205, c(DARK, 1.4)], [0.006, 0.215, c(STEEL)], [0.005, 0.28, c(STEEL)]], 8);
      block(-0.07, 0.275, -0.014, 0.07, 0.3, 0.014, 0x5a3418);
      const hose = [[0.02, 0.04], [0.09, 0.07], [0.12, 0.02], [0.17, 0.06]] as const;
      for (let i = 1; i < hose.length; i++) o.stick([hose[i - 1]![0], i === 1 ? 0.03 : 0.002, hose[i - 1]![1]], [hose[i]![0], 0.002, hose[i]![1]], 0.011, c(DARK, 1.3));
    } else if (what === 'chain') {
      // A cog leaning on nothing much, a chain in a heap round it.
      o.turned(-0.03, 0, [[0.085, 0.004, c(STEEL, 0.7)], [0.078, 0.012, c(STEEL, 1.1)], [0.05, 0.012, c(STEEL, 0.85)], [0.048, 0.004, c(DARK)], [0.02, 0.014, c(STEEL)], [0, 0.016, c(STEEL, 1.1)]], 16);
      for (let i = 0; i < 16; i++) {
        const at = (j: number): number[] => [0.09 + Math.cos(j * 0.8) * (0.02 + j * 0.0035), 0.002 + (j % 3) * 0.003, Math.sin(j * 0.8) * (0.02 + j * 0.003)];
        o.stick(at(i), at(i + 1), 0.009, c(i % 2 ? STEEL : 0x6a6e72));
      }
    } else {
      // A red box, its lid up, screwdrivers standing in it.
      block(-0.15, 0, -0.07, 0.15, 0.1, 0.07, 0xb02a22);
      block(-0.15, 0.1, -0.085, 0.15, 0.2, -0.07, 0xc8382c);
      block(-0.02, 0.07, 0.07, 0.02, 0.095, 0.076, STEEL);
      for (let i = 0; i < 5; i++) {
        const u = -0.11 + i * 0.05;
        o.turned(u, -0.01, [[0.005, 0.1, c(STEEL)], [0.011, 0.105, c([0xe8b030, 0x2f6a9a, 0xe8b030, 0x1c1c1e, 0x3f8a4a][i]!, 0.8)], [0.011, 0.15 + (i % 2) * 0.015, c([0xe8b030, 0x2f6a9a, 0xe8b030, 0x1c1c1e, 0x3f8a4a][i]!, 1.1)], [0, 0.156 + (i % 2) * 0.015, c(0xf4ecd8)]], 6);
      }
    }
    o.put(k);
  }));
}

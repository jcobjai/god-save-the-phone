import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 620: what can be on a telephone or a laptop that is for sale: asleep on a view, its programs, a map, messages, a crown. */
export const DISPLAYS = 5;
const PLAIN = [0xc87a5a, 0x3a4a7a, 0xb8c0ac, 0xd8dce0, 0x6a4a9a] as const;
const WHITE = 0xe4e8ea;

/** Lit, in the frame's x and y, facing +z: `w` by `h`, its middle at x and its foot at y. */
export function display(k: Kit, x: number, y: number, z: number, w: number, h: number, n: number): void {
  const kind = ((n % DISPLAYS) + DISPLAYS) % DISPLAYS;
  const wide = w > h;
  k.afar(() => k.box('bulb', x, y, z, w, h, 0.002, PLAIN[kind]!));
  k.fine(() => {
    const o = new Faces();
    /** In shares of the screen, 0..1 both ways. */
    const P = (u: number, v: number, up: number): number[] => [x + (u - 0.5) * w, y + v * h, z + up * 0.0006];
    const rect = (u0: number, v0: number, u1: number, v1: number, up: number, foot: number, head = foot): void => {
      const [a, b] = [col(foot), col(head)];
      o.tri(P(u0, v0, up), P(u1, v0, up), P(u1, v1, up), a, a, b);
      o.tri(P(u0, v0, up), P(u1, v1, up), P(u0, v1, up), a, b, b);
    };
    const tri = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], up: number, hex: number): void => o.tri(P(...a, up), P(...b, up), P(...c, up), col(hex));
    /** The hour, in four strokes and two dots of it. */
    const clock = (v: number, s: number): void => {
      for (const [u0, u1] of [[-1, -0.72], [-0.6, -0.2], [0.2, 0.6], [0.72, 1]] as const) rect(0.5 + u0 * s, v, 0.5 + u1 * s, v + 0.09, 3, WHITE);
    };
    if (kind === 0) {
      rect(0, 0, 1, 1, 0, 0xe8a060, 0x4a4a8a);
      tri([0, 0], [0.75, 0], [0.3, 0.46], 1, 0x6a3a5a);
      tri([0.3, 0], [1, 0], [1, 0.4], 2, 0x3a2848);
      rect(0.62, 0.42, 0.62 + (wide ? 0.1 : 0.18), 0.42 + (wide ? 0.16 : 0.088), 1, 0xfff0c0);
      clock(0.7, wide ? 0.14 : 0.32);
    } else if (kind === 1) {
      rect(0, 0, 1, 1, 0, 0x2a3a6a, 0x3a7a9a);
      const [nx, ny] = wide ? [6, 2] : [3, 4];
      const HUE = [0xe0523a, 0x4ac06a, 0xf0b83a, 0x58a0e8, 0xe87ab0, 0xe4e8ea, 0x9a6ae0];
      for (let i = 0; i < nx * ny; i++) {
        const [u, v] = [(i % nx) / nx + 0.24 / nx, 0.9 - (Math.floor(i / nx) + 1) * (0.72 / ny)];
        rect(u, v, u + 0.52 / nx, v + 0.42 / ny, 1, HUE[(i * 3 + (i >> 2)) % 7]!);
      }
      rect(0.08, 0.03, 0.92, 0.13, 1, 0x8ab0c8);
    } else if (kind === 2) {
      rect(0, 0, 1, 1, 0, 0xc4ccb4);
      rect(0, 0.56, 0.4, 0.84, 1, 0x8abf84);
      for (const v of [0.24, 0.5]) rect(0, v, 1, v + 0.045, 1, 0xf0eee4);
      for (const u of [0.42, 0.78]) rect(u, 0, u + 0.06, 1, 1, 0xf0eee4);
      // The way there, and where one's telephone was last seen.
      rect(0.435, 0.02, 0.465, 0.53, 2, 0x2f6fe0);
      rect(0.435, 0.507, 0.82, 0.533, 2, 0x2f6fe0);
      rect(0.795, 0.507, 0.825, 0.74, 2, 0x2f6fe0);
      tri([0.81, 0.72], [0.92, 0.86], [0.7, 0.86], 3, 0xd8322a);
      rect(0.74, 0.86, 0.88, 0.92, 3, 0xd8322a);
    } else if (kind === 3) {
      rect(0, 0, 1, 1, 0, 0xd4dade);
      rect(0, 0.88, 1, 1, 1, 0x3a5a7a);
      for (const [i, [long, mine]] of ([[0.5, 0], [0.34, 1], [0.6, 0], [0.42, 0], [0.24, 1]] as const).entries()) {
        const v = 0.74 - i * 0.15;
        const u = mine ? 0.94 - long : 0.06;
        rect(u, v, u + long, v + 0.1, 1, mine ? 0x4ab06a : 0xf4f6f6);
        rect(u + 0.04, v + 0.04, u + long - 0.05, v + 0.062, 2, mine ? 0xc8ecd0 : 0x8a949c);
      }
      rect(0.06, 0.02, 0.94, 0.09, 1, 0xf4f6f6);
    } else {
      rect(0, 0, 1, 1, 0, 0x2a1a4a, 0x9a4a9a);
      const [a, b] = wide ? [0.4, 0.6] : [0.24, 0.76];
      rect(a, 0.36, b, 0.42, 1, 0xf0c04a);
      for (let i = 0; i < 3; i++) {
        const s = (b - a) / 3;
        tri([a + i * s, 0.42], [a + (i + 1) * s, 0.42], [a + s * (0.1 + i * 1.4), i === 1 ? 0.62 : 0.57], 1, 0xf0c04a);
      }
      clock(0.76, wide ? 0.14 : 0.32);
      rect(0.34, 0.05, 0.66, 0.065, 1, WHITE);
    }
    o.put(k, 'bulb');
  });
}

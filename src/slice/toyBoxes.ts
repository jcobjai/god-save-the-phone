import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/** GFX-MAP, step 612: what is printed on the boxes of a toy shop. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P2 = readonly [number, number];
type Shape = readonly [hex: number, points: readonly P2[]];
const [RED, BLUE, GOLD, GREEN, WHITE, DARK, BROWN, SKY, ORANGE, GREY] = [0xc8281e, 0x2458b0, 0xf0b428, 0x2f9a4a, 0xf8f4e8, 0x1c1e24, 0x8a5230, 0x7cc4ec, 0xf07c1c, 0xa8b0b8];
const round = (x: number, y: number, r: number, n = 8, ry = r): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos(((i + 0.5) / n) * Math.PI * 2) * r, y + Math.sin(((i + 0.5) / n) * Math.PI * 2) * ry] as const);
const block = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** In a square from -1 to 1; every shape convex, the later over the earlier. */
const PICTURES: readonly (readonly Shape[])[] = [
  // A motor car.
  [[RED, block(-0.9, -0.35, 0.9, 0.1)], [RED, [[-0.55, 0.1], [0.5, 0.1], [0.28, 0.55], [-0.38, 0.55]]], [SKY, [[-0.42, 0.14], [-0.06, 0.14], [-0.06, 0.45], [-0.3, 0.45]]], [SKY, [[0.04, 0.14], [0.38, 0.14], [0.23, 0.45], [0.04, 0.45]]], [DARK, round(-0.5, -0.38, 0.25)], [DARK, round(0.5, -0.38, 0.25)], [GREY, round(-0.5, -0.38, 0.1, 6)], [GREY, round(0.5, -0.38, 0.1, 6)]],
  // A rocket.
  [[RED, [[-0.55, -0.6], [-0.2, -0.45], [-0.2, 0.1]]], [RED, [[0.55, -0.6], [0.2, 0.1], [0.2, -0.45]]], [WHITE, [[-0.24, -0.5], [0.24, -0.5], [0.3, 0.1], [0.18, 0.5], [-0.18, 0.5], [-0.3, 0.1]]], [RED, [[-0.18, 0.5], [0.18, 0.5], [0, 0.92]]], [BLUE, round(0, 0.16, 0.14)], [ORANGE, [[-0.18, -0.5], [0, -0.95], [0.18, -0.5]]], [GOLD, [[-0.09, -0.5], [0, -0.75], [0.09, -0.5]]]],
  // A duck.
  [[GOLD, round(-0.08, -0.28, 0.66, 10, 0.4)], [GOLD, [[-0.72, -0.2], [-0.4, -0.1], [-0.86, 0.22]]], [GOLD, round(0.32, 0.32, 0.34, 9)], [ORANGE, [[0.6, 0.18], [0.95, 0.26], [0.6, 0.42]]], [DARK, round(0.4, 0.42, 0.07, 6)], [ORANGE, round(-0.16, -0.2, 0.32, 7, 0.17)]],
  // A bear.
  [[BROWN, round(-0.45, 0.52, 0.22, 7)], [BROWN, round(0.45, 0.52, 0.22, 7)], [BROWN, round(0, 0.12, 0.64, 11)], [0xe0b888, round(0, -0.08, 0.3, 8, 0.24)], [DARK, round(-0.24, 0.3, 0.08, 6)], [DARK, round(0.24, 0.3, 0.08, 6)], [DARK, round(0, 0.03, 0.1, 6, 0.07)], [RED, [[-0.4, -0.72], [0, -0.58], [-0.4, -0.42]]], [RED, [[0.4, -0.72], [0.4, -0.42], [0, -0.58]]]],
  // An engine.
  [[GREEN, block(-0.7, -0.3, 0.6, 0.12)], [GREEN, block(-0.75, 0.12, -0.25, 0.55)], [SKY, block(-0.62, 0.2, -0.38, 0.44)], [DARK, block(-0.84, 0.55, -0.16, 0.65)], [DARK, [[0.28, 0.12], [0.46, 0.12], [0.54, 0.5], [0.2, 0.5]]], [GOLD, block(0.0, 0.12, 0.14, 0.3)], [RED, [[0.6, -0.5], [0.92, -0.5], [0.6, -0.1]]], [DARK, round(-0.45, -0.42, 0.24)], [DARK, round(0.06, -0.48, 0.17, 7)], [DARK, round(0.42, -0.48, 0.17, 7)]],
  // A robot.
  [[GREY, block(-0.4, -0.42, 0.4, 0.2)], [GREY, block(-0.3, 0.26, 0.3, 0.68)], [GREY, block(-0.68, -0.3, -0.48, 0.16)], [GREY, block(0.48, -0.3, 0.68, 0.16)], [GREY, block(-0.32, -0.82, -0.08, -0.46)], [GREY, block(0.08, -0.82, 0.32, -0.46)], [RED, round(-0.13, 0.5, 0.08, 6)], [RED, round(0.13, 0.5, 0.08, 6)], [DARK, block(-0.16, 0.32, 0.16, 0.37)], [GOLD, block(-0.24, -0.2, 0.24, 0.06)], [GREY, [[-0.03, 0.68], [0.03, 0.68], [0, 0.95]]]],
  // A boat.
  [[RED, [[-0.6, -0.62], [0.5, -0.62], [0.85, -0.24], [-0.8, -0.24]]], [WHITE, [[-0.06, -0.16], [-0.06, 0.82], [-0.7, -0.16]]], [GOLD, [[0.04, -0.16], [0.62, -0.16], [0.04, 0.6]]], [BLUE, block(-0.9, -0.76, 0.9, -0.62)]],
  // A crown, with the paper kind of jewel.
  [[GOLD, block(-0.7, -0.5, 0.7, -0.2)], [GOLD, [[-0.7, -0.2], [-0.25, -0.2], [-0.78, 0.45]]], [GOLD, [[-0.4, -0.2], [0.4, -0.2], [0, 0.65]]], [GOLD, [[0.25, -0.2], [0.7, -0.2], [0.78, 0.45]]], [RED, round(-0.4, -0.35, 0.08, 6)], [BLUE, round(0, -0.35, 0.08, 6)], [RED, round(0.4, -0.35, 0.08, 6)]],
  // A dinosaur, on its best behaviour.
  [[GREEN, round(-0.05, -0.2, 0.5, 9, 0.34)], [GREEN, [[-0.4, -0.35], [-0.35, 0.0], [-0.95, -0.42]]], [GREEN, [[0.2, -0.2], [0.42, -0.2], [0.6, 0.55], [0.4, 0.55]]], [GREEN, round(0.6, 0.58, 0.24, 7, 0.15)], [GREEN, block(-0.32, -0.75, -0.12, -0.4)], [GREEN, block(0.12, -0.75, 0.32, -0.4)], [WHITE, round(0.6, 0.62, 0.06, 6)]],
];
export const TOYS = PICTURES.length;

/** On the front (z) of a box w by h whose foot is at y: a bright panel, the toy, a band where its name would be. */
export function toyFace(k: Kit, shade: Shade, which: number, x: number, y: number, z: number, w: number, h: number, box: number): void {
  const n = ((which % TOYS) + TOYS) % TOYS;
  const by = shade(new THREE.Vector3(x, y + h / 2, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  k.fine(() => {
    const o = new Faces();
    const [pw, y0, y1] = [w * 0.43, y + h * 0.24, y + h * 0.94];
    const mid = (y0 + y1) / 2;
    const [sun, sky] = ([[0xf8e070, 0xf0a02c], [0xc8ecf8, 0x58a8dc], [0xf8f0d8, 0xe8cfa0], [0xf8c8d0, 0xe07890]] as const)[(n * 3 + (box & 3)) % 4]!;
    // Light in the middle of the panel, deeper to its edge.
    const rim: P2[] = [[x - pw, y0], [x + pw, y0], [x + pw, y1], [x - pw, y1]];
    rim.forEach((p, i) => o.tri([x, mid, z + 0.001], [...p, z + 0.001], [...rim[(i + 1) % 4]!, z + 0.001], c(sun, 1.05), c(sky), c(sky)));
    const s = Math.min(pw, (y1 - y0) / 2) * 0.96;
    for (const [i, [hex, points]] of PICTURES[n]!.entries()) {
      const at = z + 0.002 + i * 0.0003;
      const p = (q: P2): number[] => [x + q[0] * s, mid + q[1] * s, at];
      const t = (q: P2): THREE.Color => c(hex, 0.92 + q[1] * 0.2);
      for (let j = 1; j < points.length - 1; j++) o.tri(p(points[0]!), p(points[j]!), p(points[j + 1]!), t(points[0]!), t(points[j]!), t(points[j + 1]!));
    }
    // Its name, from as far off as one reads it: a few blocks of a letter's width.
    o.quad(x - pw, y + h * 0.06, x + pw, y + h * 0.2, z + 0.001, c(WHITE));
    const letters = 4 + (n % 3);
    for (let i = 0; i < letters; i++) {
      const u = x + ((i + 0.5) / letters - 0.5) * pw * 1.7;
      o.quad(u - (pw * 0.62) / letters, y + h * 0.085, u + (pw * 0.62) / letters, y + h * (i ? 0.165 : 0.18), z + 0.002, c([RED, BLUE, GREEN][n % 3]!));
    }
    o.put(k);
  });
}

const STRIPES = [[RED, WHITE, BLUE, WHITE, GOLD, WHITE], [ORANGE, GOLD, GREEN, SKY, BLUE, RED], [RED, WHITE, RED, WHITE, RED, WHITE]] as const;
/** Standing on (x, y, z), tipped a little. */
export function beachBall(k: Kit, shade: Shade, x: number, y: number, z: number, r: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y + r, z), new THREE.Vector3(0, 0, 1));
  const o = new Faces();
  const [N, M] = [12, 6];
  const l = STRIPES[n % STRIPES.length]!;
  const [ct, st] = [Math.cos(0.6), Math.sin(0.6)];
  const at = (i: number, j: number): [number[], number] => {
    const [a, b] = [(i / N) * Math.PI * 2, (j / M) * Math.PI];
    const [u, v, w] = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
    const [p, q] = [u * ct - v * st, u * st + v * ct];
    return [[x + p * r, y + r + q * r, z + w * r], 0.72 + 0.34 * q + 0.14 * w];
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const hex = l[(i >> 1) % 6]!;
    const [[a, ta], [b, tb], [c, tc], [d, td]] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    const t = (v: number): THREE.Color => col(hex, v * by);
    if (j) o.tri(a, b, c, t(ta), t(tb), t(tc));
    if (j < M - 1) o.tri(a, c, d, t(ta), t(tc), t(td));
  }
  o.put(k);
}

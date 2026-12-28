import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { till } from './till';

/**
 * GFX-MAP, step 719: where a toy shop takes the money: a front of painted lozenges with gilt studs, somewhere to pay, a jack
 * who has got out of his box, a clockwork robot and a present half done up. (It was a red box with a drum on it.)
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = readonly [number, number, number];
const OUT = new THREE.Vector3(0, 0, 1);
const [RED, BLUE, CREAM, GOLD, GREEN] = [0xb8282a, 0x24508a, 0xf2e6cc, 0xe0b040, 0x2f7a4a];

/** A box from its feet: top, front and the two sides, each its own share of the light. */
function block(o: Faces, x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color): void {
  const [l, r, t, f, b] = [x - w / 2, x + w / 2, y + h, z + d / 2, z - d / 2];
  const four = (p: P, q: P, s: P, u: P, k: number): void => {
    const e = c.clone().multiplyScalar(k);
    o.tri(p, q, s, e);
    o.tri(p, s, u, e);
  };
  four([l, y, f], [r, y, f], [r, t, f], [l, t, f], 0.92);
  four([l, t, f], [r, t, f], [r, t, b], [l, t, b], 1.12);
  four([l, y, b], [l, y, f], [l, t, f], [l, t, b], 0.7);
  four([r, y, f], [r, y, b], [r, t, b], [r, t, f], 0.7);
  four([r, y, b], [l, y, b], [l, t, b], [r, t, b], 0.6);
}

/** Lozenges from x0 to x1 and y0 to y1, their faces at z. */
export function harlequin(k: Kit, shade: Shade, x0: number, x1: number, y0: number, y1: number, z: number): void {
  const by = shade(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, z), OUT);
  const o = new Faces();
  const [nx, ny] = [Math.max(2, Math.round((x1 - x0) / 0.2)), 3];
  const [w, h] = [(x1 - x0) / nx, (y1 - y0) / ny];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [x, y] = [x0 + (i + 0.5) * w, y0 + (j + 0.5) * h];
    const c = col([CREAM, BLUE, CREAM, GOLD][(i + j * 2) % 4]!, by * (0.86 + 0.07 * j));
    o.tri([x - w / 2, y, z], [x, y - h / 2, z], [x + w / 2, y, z], c);
    o.tri([x - w / 2, y, z], [x + w / 2, y, z], [x, y + h / 2, z], c);
    // A stud where four of them meet.
    if (i && j) {
      const [u, v, s] = [x0 + i * w, y0 + j * h, 0.016];
      o.tri([u - s, v, z + 0.002], [u, v - s, z + 0.002], [u + s, v, z + 0.002], col(GOLD, by * 0.8));
      o.tri([u - s, v, z + 0.002], [u + s, v, z + 0.002], [u, v + s, z + 0.002], col(GOLD, by * 1.3));
    }
  }
  k.fine(() => o.put(k));
}

/** Out of his box, on his spring, crowned. */
export function jack(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const o = new Faces();
  block(o, x, y, z, 0.17, 0.16, 0.17, c(BLUE));
  o.quad(x - 0.06, y + 0.025, x + 0.06, y + 0.135, z + 0.0865, c(GOLD));
  o.quad(x - 0.05, y + 0.035, x + 0.05, y + 0.125, z + 0.088, c(RED));
  // Its lid, thrown back.
  o.quad(x - 0.085, y + 0.16, x + 0.085, y + 0.31, z - 0.084, c(GOLD, 0.8));
  o.turned(x, z, Array.from({ length: 9 }, (_, i) => [i % 2 ? 0.045 : 0.032, y + 0.155 + i * 0.012, c(i % 2 ? CREAM : RED, i % 2 ? 1 : 0.7)] as const), 9);
  // A ruff, a face, a cap with a gilt edge.
  o.turned(x, z, [[0.034, y + 0.25, c(GREEN, 0.7)], [0.075, y + 0.262, c(GREEN, 1.1)], [0.03, y + 0.278, c(CREAM)]], 10);
  o.turned(x, z, [[0.026, y + 0.272, c(0xe8b896, 0.6)], [0.05, y + 0.3, c(0xe8b896, 0.9)], [0.053, y + 0.325, c(0xf0c4a2)], [0.046, y + 0.35, c(0xf0c4a2, 1.05)]], 12);
  o.turned(x, z, [[0.052, y + 0.348, c(GOLD, 0.8)], [0.054, y + 0.366, c(GOLD, 1.2)], [0.045, y + 0.367, c(RED, 0.8)], [0.03, y + 0.41, c(RED, 1)], [0, y + 0.455, c(RED, 1.2)]], 12);
  k.fine(() => {
    const f = (u: number, v: number, w: number, h: number, hex: number): void => o.quad(x + u - w / 2, y + v - h / 2, x + u + w / 2, y + v + h / 2, z + 0.0545, c(hex));
    for (const s of [-1, 1]) f(s * 0.018, 0.334, 0.009, 0.014, 0x1c1c20);
    f(0, 0.322, 0.011, 0.011, RED);
    f(0, 0.304, 0.032, 0.005, RED);
    for (const s of [-1, 1]) f(s * 0.017, 0.3075, 0.006, 0.008, RED);
  });
  o.put(k);
}

/** Of tin, with a key in his side. */
export function robot(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const o = new Faces();
  const tin = 0x9ab4bc;
  for (const s of [-1, 1]) {
    block(o, x + s * 0.026, y, z + 0.008, 0.04, 0.022, 0.07, c(RED));
    block(o, x + s * 0.026, y + 0.022, z, 0.026, 0.05, 0.03, c(tin, 0.8));
    block(o, x + s * 0.063, y + 0.085, z + 0.006, 0.02, 0.07, 0.026, c(tin, 0.85));
    block(o, x + s * 0.063, y + 0.067, z + 0.006, 0.026, 0.018, 0.034, c(RED));
  }
  block(o, x, y + 0.072, z, 0.104, 0.09, 0.06, c(tin));
  block(o, x, y + 0.168, z, 0.07, 0.056, 0.052, c(tin, 1.05));
  o.stick([x, y + 0.224, z], [x + 0.0005, y + 0.25, z], 0.005, c(GOLD));
  k.fine(() => {
    const f = (u: number, v: number, w: number, h: number, d: number, hex: number): void => o.quad(x + u - w / 2, y + v - h / 2, x + u + w / 2, y + v + h / 2, z + d, c(hex));
    f(0, 0.12, 0.074, 0.05, 0.0305, CREAM);
    for (const [i, hex] of [RED, GOLD, GREEN].entries()) f(-0.022 + i * 0.022, 0.13, 0.013, 0.013, 0.0312, hex);
    f(0, 0.108, 0.056, 0.01, 0.0312, BLUE);
    for (const s of [-1, 1]) f(s * 0.017, 0.203, 0.017, 0.015, 0.0265, GOLD);
    f(0, 0.18, 0.036, 0.008, 0.0265, 0x26282c);
  });
  o.put(k);
}

/** Done up in striped paper with a ribbon and its bow; the roll it came off lies behind. */
export function parcel(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const o = new Faces();
  const [w, h, d] = [0.24, 0.13, 0.17];
  block(o, x, y, z, w, h, d, c(CREAM));
  for (let i = 0; i < 6; i++) {
    const u = x - w / 2 + 0.012 + i * 0.04;
    o.quad(u, y, u + 0.016, y + h, z + d / 2 + 0.001, c(GREEN));
    o.tri([u, y + h + 0.001, z + d / 2], [u + 0.016, y + h + 0.001, z + d / 2], [u + 0.016, y + h + 0.001, z - d / 2], c(GREEN, 1.15));
    o.tri([u, y + h + 0.001, z + d / 2], [u + 0.016, y + h + 0.001, z - d / 2], [u, y + h + 0.001, z - d / 2], c(GREEN, 1.15));
  }
  o.quad(x - 0.012, y, x + 0.012, y + h, z + d / 2 + 0.002, c(RED));
  o.quad(x - w / 2, y + 0.055, x + w / 2, y + 0.077, z + d / 2 + 0.002, c(RED));
  // The bow: two loops and two ends, standing up from the lid at the front.
  const t = y + h + 0.002;
  for (const s of [-1, 1]) {
    o.tri([x, t, z + 0.05], [x + s * 0.062, t + 0.012, z + 0.05], [x + s * 0.052, t + 0.055, z + 0.04], c(RED, 1.2));
    o.tri([x, t, z + 0.049], [x + s * 0.05, t + 0.02, z + 0.045], [x + s * 0.044, t + 0.043, z + 0.043], c(RED, 0.6));
    o.tri([x, t + 0.006, z + 0.052], [x + s * 0.02, t + 0.001, z + 0.085], [x + s * 0.05, t + 0.001, z + 0.075], c(RED, 0.95));
  }
  const at = (i: number, u: number): number[] => [x + u, y + 0.03 + Math.sin((i / 8) * 6.2832) * 0.03, z - d / 2 - 0.045 + Math.cos((i / 8) * 6.2832) * 0.03];
  for (let i = 0; i < 8; i++) {
    const e = c(i % 2 ? CREAM : GREEN, 0.8 + 0.3 * Math.sin(((i + 0.5) / 8) * 6.2832));
    o.tri(at(i, -0.19), at(i, 0.19), at(i + 1, 0.19), e);
    o.tri(at(i, -0.19), at(i + 1, 0.19), at(i + 1, -0.19), e);
  }
  k.fine(() => o.put(k));
}

/** The counter, its middle at (x, z), 1.3 m long, whoever keeps it at -z. */
export function toyCounter(k: Kit, shade: Shade, shaded: (x: number, y: number, z: number, w: number, h: number, d: number, c: number, r?: number) => void, x: number, z: number, look: number): void {
  shaded(x, 0, z, 1.3, 0.92, 0.45, RED);
  shaded(x, 0.92, z, 1.38, 0.04, 0.52, 0xe9dfc4);
  harlequin(k, shade, x - 0.6, x + 0.6, 0.12, 0.86, z + 0.2265);
  till(k, shade, x + 0.36, 0.96, z - 0.02, look);
  jack(k, shade, x - 0.5, 0.96, z - 0.02);
  robot(k, shade, x + 0.09, 0.96, z + 0.12);
  parcel(k, shade, x - 0.2, 0.96, z + 0.02);
}

import * as THREE from 'three';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { print } from './prints';
import type { Room } from './taproom';
import { tools } from './trades';

/**
 * GFX-MAP, step 727: a hotel's lobby about its desk (`shops.ts`). Striped paper over the panelling, a lift with a brass arrow on one
 * side of the desk and a lit hearth under a glass on the other; the one that does breakfast has breakfast there. Chairs with wings.
 */
const BRASS = 0xc79a3e;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.66 + 0.2 * n.y + 0.26 * Math.max(0, n.z) + 0.08 * n.x;

/** How wide the desk is in a room `w` wide: enough wall left on each side for something to stand. */
export const deskWide = (w: number): number => Math.min(3, Math.max(Math.min(1.5, w - 0.9), w - 2.5));
const breakfasts = (look: number): boolean => look === lookOf('sg:BREAKFAST EXTRA');

/** An armchair with its front to +z, turned by `yaw`: its back goes round at the sides. */
export function wingChair(k: Kit, x: number, z: number, c: number, yaw: number): void {
  const by = (s: number): number => new THREE.Color(c).multiplyScalar(s).getHex();
  k.move(x, 0.02, z, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod('shop', [a * 0.28, 0, b * 0.22], [a * 0.25, 0.17, b * 0.2], 0.018, 0x2a1a12, 5);
    k.box('shop', 0, 0.15, 0, 0.62, 0.15, 0.54, by(0.86), 0.02, lit);
    k.box('shop', 0, 0.3, 0.03, 0.46, 0.13, 0.5, by(1.08), 0.045, lit);
    for (const a of [-1, 1]) {
      k.box('shop', a * 0.285, 0.29, 0.02, 0.09, 0.24, 0.5, by(0.94), 0.02, lit);
      k.add('shop', new THREE.CylinderGeometry(0.062, 0.062, 0.52, k.lean ? 8 : 12).rotateX(Math.PI / 2).translate(a * 0.29, 0.55, 0.02), c, lit);
    }
    // The back: bowed, highest in the middle, its wings coming forward.
    const [n, up] = [k.lean ? 8 : 12, 4];
    const pos: number[] = [];
    const idx: number[] = [];
    const at = (i: number, j: number, s: number): [number, number, number] => {
      const u = (i / n) * 2 - 1;
      const v = j / up;
      const top = 1.04 - 0.13 * u ** 4;
      const fat = s * (0.045 - 0.03 * v ** 4 - 0.02 * u ** 6);
      return [u * 0.35, 0.36 + (top - 0.36) * v, -0.25 - 0.07 * v + 0.24 * Math.abs(u) ** 3 * (0.4 + 0.6 * v) + fat];
    };
    for (const s of [1, -1]) for (let j = 0; j <= up; j++) for (let i = 0; i <= n; i++) pos.push(...at(i, j, s));
    const id = (i: number, j: number, s: number): number => (s ? 0 : (n + 1) * (up + 1)) + j * (n + 1) + i;
    for (let j = 0; j < up; j++) for (let i = 0; i < n; i++) {
      idx.push(id(i, j, 1), id(i + 1, j, 1), id(i + 1, j + 1, 1), id(i, j, 1), id(i + 1, j + 1, 1), id(i, j + 1, 1));
      idx.push(id(i + 1, j, 0), id(i, j, 0), id(i, j + 1, 0), id(i + 1, j, 0), id(i, j + 1, 0), id(i + 1, j + 1, 0));
    }
    for (let i = 0; i < n; i++) idx.push(id(i, up, 1), id(i + 1, up, 1), id(i + 1, up, 0), id(i, up, 1), id(i + 1, up, 0), id(i, up, 0));
    for (let j = 0; j < up; j++) for (const [i, f] of [[0, 1], [n, 0]] as const) {
      const q = [id(i, j, 0), id(i, j, 1), id(i, j + 1, 1), id(i, j + 1, 0)];
      idx.push(...(f ? [q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!] : [q[0]!, q[2]!, q[1]!, q[0]!, q[3]!, q[2]!]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.add('shop', g, c, lit);
    k.fine(() => { for (const [bx, y] of [[-0.12, 0.86], [0.12, 0.86], [0, 0.74], [-0.12, 0.62], [0.12, 0.62]] as const) k.ball('shop', bx, y, -0.25 - 0.07 * ((y - 0.36) / 0.68) + 0.045, 0.014, by(0.6), 1, 5); });
  }, yaw);
}

export function lobbyWall(k: Kit, q: Room, wall = 0x8a3a3a): void {
  const { m, w, back } = tools(k, q);
  const dw = deskWide(w);
  // Paper in stripes over the panelling, a band under the ceiling.
  const f = new Faces();
  const [a, b] = [q.x0 + 0.02, q.x1 - 0.02];
  const n = Math.max(2, Math.round((b - a) / 0.22));
  for (let i = 0; i < n; i += 2) f.quad(a + ((b - a) * i) / n, 1.05, a + ((b - a) * (i + 1)) / n, 2.72, back + 0.006, col(wall, 0.66));
  f.quad(a, 2.72, b, 2.8, back + 0.008, col(BRASS, 0.7));
  f.quad(a, 2.8, b, 3.09, back + 0.007, col(wall, 1.05));
  f.put(k);
  const free = (w - dw) / 2 - 0.06;
  if (q.depth < 2.2 || free < 0.7) return;
  const z = back + 0.01;
  const [lx, rx] = [q.x0 + free / 2 + 0.02, q.x1 - free / 2 - 0.02];
  if (!q.open?.[0]) lift(k, lx, z, Math.min(1.1, free));
  if (q.open?.[1]) return;
  const hw = Math.min(1.14, free);
  if (breakfasts(q.look)) breakfast(k, rx, back, hw);
  else hearth(k, rx, back, hw, m);
}

/** Two leaves of brass in a stone surround, a fan of floors over them and an arrow that is always at another one. */
function lift(k: Kit, x: number, z: number, w: number): void {
  const at = (px: number, y: number, pz: number, bw: number, h: number, d: number, c: number, round = 0): void => k.box('shop', x + px, y, z + pz, bw, h, d, c, round, lit);
  const STONE = 0x4a4640;
  const inner = w - 0.24;
  for (const s of [-1, 1]) at(s * (w / 2 - 0.06), 0.02, 0.05, 0.12, 2.12, 0.1, STONE, 0.01);
  at(0, 2.14, 0.05, w, 0.14, 0.12, STONE, 0.01);
  at(0, 0.02, 0.012, inner, 2.12, 0.02, 0x15120f);
  for (const s of [-1, 1]) {
    const c = s * inner * 0.25;
    at(c, 0.04, 0.03, inner / 2 - 0.008, 2.08, 0.02, 0xb08a3c);
    for (const [y, h] of [[0.16, 0.7], [0.96, 0.98]] as const) {
      at(c, y, 0.042, inner / 2 - 0.09, h, 0.008, 0x8a6a2c);
      at(c, y + 0.03, 0.047, inner / 2 - 0.15, h - 0.06, 0.008, 0xcaa24e);
    }
  }
  // The fan.
  const R = Math.min(0.3, w * 0.28);
  k.add('shop', new THREE.CircleGeometry(R, 16, 0, Math.PI).translate(x, 2.32, z + 0.02), STONE);
  k.add('shop', new THREE.CircleGeometry(R - 0.03, 16, 0, Math.PI).translate(x, 2.33, z + 0.024), 0xe9dfc4);
  const f = new Faces();
  for (let i = 0; i <= 6; i++) {
    const t = 0.25 + (i / 6) * (Math.PI - 0.5);
    const [c, s] = [Math.cos(t), Math.sin(t)];
    f.tri([x + c * (R - 0.08) - s * 0.006, 2.33 + s * (R - 0.08) + c * 0.006, z + 0.026], [x + c * (R - 0.045), 2.33 + s * (R - 0.045), z + 0.026], [x + c * (R - 0.08) + s * 0.006, 2.33 + s * (R - 0.08) - c * 0.006, z + 0.026], col(0x2a2620));
  }
  const t = 0.25 + ((Math.abs(Math.round(x * 10)) % 7) / 6) * (Math.PI - 0.5);
  f.tri([x - Math.sin(t) * 0.018, 2.335 + Math.cos(t) * 0.018, z + 0.03], [x + Math.sin(t) * 0.018, 2.335 - Math.cos(t) * 0.018, z + 0.03], [x + Math.cos(t) * (R - 0.09), 2.33 + Math.sin(t) * (R - 0.09), z + 0.03], col(0xa01c18));
  f.put(k);
  at(w / 2 - 0.06, 1.08, 0.105, 0.05, 0.13, 0.01, BRASS);
  k.box('bulb', x + w / 2 - 0.06, 1.15, z + 0.112, 0.02, 0.02, 0.004, 0xffd08a);
}

/** A chimneypiece of pale marble with a fire in it, a clock and two candlesticks on it, a tall glass over it. */
function hearth(k: Kit, x: number, back: number, w: number, m: number): void {
  const at = (px: number, y: number, pz: number, bw: number, h: number, d: number, c: number, round = 0): void => k.box('shop', x + px, y, back + pz, bw, h, d, c, round, lit);
  const MARBLE = 0xd8d0c2;
  const hole = w - 0.42;
  for (const s of [-1, 1]) {
    at(s * (w / 2 - 0.12), 0.02, 0.12, 0.2, 1.0, 0.22, MARBLE, 0.012);
    at(s * (w / 2 - 0.12), 0.16, 0.235, 0.1, 0.74, 0.02, 0xc4baa8, 0.006);
  }
  at(0, 0.8, 0.12, w - 0.04, 0.22, 0.24, MARBLE, 0.012);
  at(0, 1.02, 0.15, w, 0.05, 0.32, 0xe6dfd2, 0.015);
  // Black inside, the coals in a basket, and what comes off them.
  at(0, 0.02, 0.03, hole, 0.78, 0.04, 0x14100e);
  at(0, 0.02, 0.3, w, 0.03, 0.34, 0x5a5650);
  at(0, 0.14, 0.14, hole * 0.78, 0.04, 0.14, 0x1c1a18);
  const f = new Faces();
  for (let i = 0; i < 7; i++) {
    const px = x + (i - 3) * hole * 0.1;
    k.ball('bulb', px, 0.2 + (i % 2) * 0.03, back + 0.15 + (i % 3) * 0.015, 0.045, i % 3 ? 0xff7a28 : 0xc83a12, 0.8, 6);
    const h = 0.16 + ((i * 5) % 4) * 0.045;
    const lean = ((i * 3) % 5 - 2) * 0.014;
    f.tri([px - 0.04, 0.22, back + 0.17], [px + 0.04, 0.22, back + 0.17], [px + lean, 0.22 + h, back + 0.15], col(0xffc860), col(0xffc860), col(0xe85018));
  }
  f.put(k, 'bulb');
  for (let i = 0; i < 6; i++) k.rod('shop', [x + (i - 2.5) * hole * 0.13, 0.1, back + 0.22], [x + (i - 2.5) * hole * 0.13, 0.27, back + 0.22], 0.008, 0x1a1816, 4);
  k.rod('shop', [x - w * 0.46, 0.16, back + 0.44], [x + w * 0.46, 0.16, back + 0.44], 0.012, BRASS, 6);
  for (const s of [-1, 0, 1]) k.rod('shop', [x + s * w * 0.46, 0.04, back + 0.44], [x + s * w * 0.46, 0.17, back + 0.44], 0.01, BRASS, 5);
  // On it.
  at(0, 1.07, 0.16, 0.17, 0.2, 0.09, 0x3a2418, 0.02);
  k.add('shop', new THREE.CircleGeometry(0.06, 14).translate(x, 1.185, back + 0.207), 0xf4ecd8);
  at(0, 1.182, 0.21, 0.006, 0.045, 0.002, 0x1a1816);
  at(0.014, 1.182, 0.21, 0.03, 0.006, 0.002, 0x1a1816);
  for (const s of [-1, 1]) {
    const cx = x + s * (w / 2 - 0.14);
    k.tube('shop', cx, 1.07, back + 0.16, 0.042, 0.03, 0.02, BRASS, 10);
    k.tube('shop', cx, 1.09, back + 0.16, 0.011, 0.011, 0.13, BRASS, 6);
    k.tube('shop', cx, 1.22, back + 0.16, 0.012, 0.011, 0.13, 0xf4efe2, 6);
    k.ball('bulb', cx, 1.37, back + 0.16, 0.011, 0xffd890, 1.9, 5);
  }
  const [gw, gh] = [Math.min(0.78, w - 0.24), 0.98];
  at(0, 1.44, 0.03, gw + 0.12, gh + 0.12, 0.05, BRASS, 0.012);
  print(k, 'glass', Math.abs(Math.round(m * 10)), x, 1.5 + gh / 2, back + 0.058, gw, gh, 0, 0.92);
}

/** What is extra: cereal in three tall glasses, juice, a rack of toast, bowls and an urn, on a cloth; plates on the wall. */
function breakfast(k: Kit, x: number, back: number, w: number): void {
  const at = (px: number, y: number, pz: number, bw: number, h: number, d: number, c: number, round = 0): void => k.box('shop', x + px, y, back + pz, bw, h, d, c, round, lit);
  at(0, 0.02, 0.29, w, 0.84, 0.5, 0xe9e2d2, 0.012);
  for (let i = 0; i < 6; i++) at(-w / 2 + ((i + 0.5) * w) / 6, 0.03, 0.542, w / 24, 0.8, 0.006, 0xcfc6b2);
  at(0, 0.86, 0.29, w + 0.02, 0.02, 0.53, 0xf6f1e6, 0.006);
  for (let i = 0; i < 3; i++) {
    const px = x - w / 2 + 0.13 + i * 0.19;
    k.tube('shop', px, 0.88, back + 0.18, 0.07, 0.06, 0.05, 0x3a3a3e, 10);
    k.tube('shop', px, 0.93, back + 0.18, 0.068, 0.068, 0.26, [0xd09a4a, 0x8a5a34, 0xe0b0a0][i]!, 12);
    k.tube('shop', px, 1.19, back + 0.18, 0.068, 0.068, 0.1, 0xdfe6e6, 12);
    k.tube('shop', px, 1.29, back + 0.18, 0.074, 0.05, 0.04, 0x3a3a3e, 12);
  }
  const ux = x + w / 2 - 0.17;
  k.tube('shop', ux, 0.88, back + 0.2, 0.1, 0.1, 0.34, 0xb8bcc0, 14);
  k.ball('shop', ux, 1.22, back + 0.2, 0.1, 0xc8ccd0, 0.5, 12);
  k.ball('shop', ux, 1.29, back + 0.2, 0.018, 0x1c1c1e, 1, 6);
  k.rod('shop', [ux, 0.95, back + 0.29], [ux, 0.95, back + 0.35], 0.012, 0x1c1c1e, 6);
  // Toast, in a rack, going cold.
  for (let i = 0; i < 5; i++) at(-0.1 + i * 0.036, 0.9, 0.42, 0.014, 0.1, 0.1, i % 2 ? 0xc08a48 : 0xa8703a, 0.004);
  k.tube('shop', x + 0.2, 0.88, back + 0.42, 0.04, 0.05, 0.17, 0xf0a030, 12);
  for (let i = 0; i < 4; i++) k.tube('shop', x - w / 2 + 0.17, 0.88 + i * 0.022, back + 0.42, 0.045, 0.075, 0.035, 0xf4f1ea, 12);
  for (const [px, y, r] of [[-0.26, 1.78, 0.15], [0.1, 1.94, 0.19], [0.36, 1.68, 0.11]] as const) {
    if (Math.abs(px) + r > w / 2) continue;
    k.add('shop', new THREE.CylinderGeometry(r, r * 0.8, 0.025, 18).rotateX(Math.PI / 2).translate(x + px, y, back + 0.03), 0xf2ede0, lit);
    k.add('shop', new THREE.RingGeometry(r * 0.8, r * 0.92, 18).translate(x + px, y, back + 0.0435), 0x3a5a8a);
  }
}

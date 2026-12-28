import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 726: what hangs in Money, Framed (`privateView.ts`), each in more frame than it needs: a banknote, a coin, a cheque
 * with a flourish at its foot, coins pinned in rows as butterflies are, the smallest coin there is on the widest mount, a note
 * folded into a bird, and a till receipt from ceiling to elbow. No words on any of them.
 */
export const MONIES = 7;
const GILT = 0xd8ae4c;
/** The size of each, frame and all, and its mount. */
const SIZES: readonly (readonly [w: number, h: number, mount: number, frame: number])[] = [
  [1.22, 0.82, 0xf2eee2, GILT], [0.92, 0.92, 0x5a1c2a, GILT], [1.2, 0.66, 0x24485a, 0x2a2018], [0.98, 0.84, 0xe9e2cc, 0x5a3a22], [1.0, 1.06, 0xf6f3ea, GILT], [0.88, 0.9, 0x2c3a58, 0xe4e0d4], [0.5, 1.24, 0x7a2f2a, 0x1c1c1e],
];
/** The `i`th in a room `w` wide: all seven before any comes again. */
export const moneyFor = (w: number, i: number): number => (Math.round(w * 10) + i * 3) % MONIES;

export function moneyPicture(k: Kit, x: number, y: number, z: number, n: number, yaw: number): void {
  const [w, h, mount, frame] = SIZES[n]!;
  const side = new THREE.Color(frame).multiplyScalar(0.86).getHex();
  const under = new THREE.Color(frame).multiplyScalar(0.7).getHex();
  k.move(x, y, z, () => {
    for (const s of [-1, 1]) {
      k.box('shop', 0, (s * (h - 0.09)) / 2 - 0.045, 0.03, w, 0.09, 0.06, s < 0 ? frame : under);
      k.box('shop', (s * (w - 0.09)) / 2, -h / 2 + 0.09, 0.03, 0.09, h - 0.18, 0.06, side);
    }
    const f = new Faces();
    // The mount, a little darker under the top of the frame, and its cut edge.
    const [mw, mh] = [w / 2 - 0.085, h / 2 - 0.085];
    f.quad(-mw, -mh, mw, mh, 0.03, col(mount));
    f.quad(-mw, mh - 0.035, mw, mh, 0.0315, col(mount, 0.72));
    f.put(k);
    const flat = (px: number, py: number, rx: number, ry: number, c: number, up: number): void => k.add('shop', new THREE.CircleGeometry(1, k.lean ? 16 : 28).scale(rx, ry, 1).translate(px, py, 0.034 + up * 0.002), c);
    const coin = (px: number, py: number, R: number, c = 0xe8c25e): void => {
      flat(px, py, R, R, new THREE.Color(c).multiplyScalar(0.72).getHex(), 0);
      flat(px - R * 0.03, py + R * 0.04, R * 0.93, R * 0.93, c, 1);
      flat(px, py, R * 0.72, R * 0.72, new THREE.Color(c).multiplyScalar(0.88).getHex(), 2);
      crown(k, px, py - R * 0.03, 0.041, R * 0.78, new THREE.Color(c).multiplyScalar(0.5).getHex());
    };
    DRAW[n]!(k, { flat, coin });
  }, yaw);
}

interface Pen {
  flat: (x: number, y: number, rx: number, ry: number, c: number, up: number) => void;
  coin: (x: number, y: number, r: number, c?: number) => void;
}

const DRAW: readonly ((k: Kit, p: Pen) => void)[] = [
  (k, p) => {
    const f = new Faces();
    const [C, PALE] = [0x3a8a7a, 0xdfe8dc];
    f.quad(-0.45, -0.17, 0.45, 0.17, 0.034, col(C));
    f.quad(-0.43, -0.15, 0.43, 0.15, 0.036, col(PALE));
    for (let i = 0; i < 9; i++) f.quad(-0.4 + i * 0.055, 0.115, -0.375 + i * 0.055, 0.135, 0.038, col(C));
    for (let i = 0; i < 3; i++) f.quad(-0.34, -0.055 - i * 0.03, 0.02, -0.045 - i * 0.03, 0.038, col(C));
    f.put(k);
    p.flat(0.24, 0, 0.1, 0.13, C, 3);
    p.flat(0.24, 0.03, 0.04, 0.05, PALE, 4);
    p.flat(0.24, -0.065, 0.066, 0.045, PALE, 4);
    crown(k, -0.22, 0.03, 0.044, 0.15, C);
  },
  (_, p) => p.coin(0, 0, 0.27),
  (k) => {
    // The cheque: lines, a box for how much, and a signature nobody could read or copy.
    const f = new Faces();
    f.quad(-0.43, -0.18, 0.43, 0.18, 0.034, col(0xe6efe8));
    for (let i = 0; i < 13; i++) f.quad(-0.43 + i * 0.0672, -0.18, -0.4 + i * 0.0672, 0.18, 0.035, col(0xd6e6de));
    for (const [a, b, y] of [[-0.38, 0.1, 0.08], [-0.38, 0.38, 0.02], [0.04, 0.38, -0.115]] as const) f.quad(a, y, b, y + 0.006, 0.037, col(0x3a4a5a));
    f.quad(0.16, 0.055, 0.38, 0.13, 0.037, col(0x3a4a5a));
    f.quad(0.166, 0.061, 0.374, 0.124, 0.038, col(0xf6faf6));
    const ink = (t: number): [number, number] => [0.07 + t * 0.28 + 0.02 * Math.sin(t * 24), -0.085 + 0.045 * Math.sin(t * 30) * (1 - t * 0.7) + t * 0.02];
    for (let i = 0; i < 30; i++) {
      const [[ax, ay], [bx, by]] = [ink(i / 30), ink((i + 1) / 30)];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const [nx, ny] = [(-(by - ay) / l) * 0.004, ((bx - ax) / l) * 0.004];
      f.tri([ax - nx, ay - ny, 0.039], [bx - nx, by - ny, 0.039], [bx + nx, by + ny, 0.039], col(0x1a2a6a));
      f.tri([ax - nx, ay - ny, 0.039], [bx + nx, by + ny, 0.039], [ax + nx, ay + ny, 0.039], col(0x1a2a6a));
    }
    f.put(k);
  },
  (k, p) => {
    // Pinned in rows, great to small, each with its slip of paper under it.
    const f = new Faces();
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      const [x, y, R] = [-0.25 + i * 0.25, 0.14 - j * 0.29, 0.095 - (j * 3 + i) * 0.008];
      const c = [0xe8c25e, 0xc8ccd0, 0xc07a48][(i + j) % 3]!;
      p.flat(x, y, R, R, new THREE.Color(c).multiplyScalar(0.7).getHex(), 0);
      p.flat(x - 0.003, y + 0.004, R * 0.9, R * 0.9, c, 1);
      f.quad(x - 0.05, y - 0.135, x + 0.05, y - 0.105, 0.034, col(0xffffff));
      f.quad(x - 0.036, y - 0.123, x + 0.03, y - 0.117, 0.036, col(0x5a5a5a));
    }
    f.put(k);
  },
  (_, p) => p.coin(0, 0.03, 0.05, 0xc88a50),
  (k) => {
    // A bird out of a note: wings, neck, tail, each fold a shade of its own.
    const f = new Faces();
    const g = (c: number, by: number, ...l: [number, number][]): void => f.tri([...l[0]!, 0.036 + by * 0.004], [...l[1]!, 0.036 + by * 0.004], [...l[2]!, 0.036 + by * 0.004], col(c, 0.62 + by * 0.38));
    g(0x9a5a88, 0.4, [-0.05, -0.08], [0.27, 0.2], [0.06, -0.12]);
    g(0xe8c4dc, 0.6, [-0.02, -0.16], [0.1, -0.1], [-0.12, 0.26]);
    g(0xc88ab4, 0.8, [-0.02, -0.16], [-0.12, 0.26], [-0.13, -0.06]);
    g(0xe8c4dc, 0.9, [-0.02, -0.16], [0.2, 0.1], [0.1, -0.12]);
    g(0xc88ab4, 0.5, [-0.13, -0.06], [-0.02, -0.16], [-0.27, 0.1]);
    g(0x9a5a88, 0.9, [-0.27, 0.1], [-0.235, 0.09], [-0.32, 0.03]);
    f.put(k);
  },
  (k) => {
    const f = new Faces();
    f.quad(-0.12, -0.5, 0.12, 0.5, 0.034, col(0xf8f6f0));
    for (let i = 0; i < 6; i++) f.tri([-0.12 + i * 0.04, -0.5, 0.034], [-0.1 + i * 0.04, -0.52, 0.034], [-0.08 + i * 0.04, -0.5, 0.034], col(0xf8f6f0));
    for (let i = 0; i < 19; i++) {
      const y = 0.4 - i * 0.043;
      if (i % 7 === 6) continue;
      f.quad(-0.095, y, -0.095 + 0.07 + ((i * 5) % 4) * 0.015, y + 0.011, 0.036, col(0x55524c));
      f.quad(0.05, y, 0.095, y + 0.011, 0.036, col(0x55524c));
    }
    for (let i = 0; i < 14; i++) if ((i * 7) % 5) f.quad(-0.085 + i * 0.012, -0.47, -0.085 + i * 0.012 + ((i % 3) + 1) * 0.0028, -0.42, 0.036, col(0x2a2a2a));
    f.put(k);
  },
];

export function crown(k: Kit, x: number, y: number, z: number, w: number, c: number): void {
  const h = w * 0.7;
  k.poly('shop', [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y - h * 0.25, z], [x - w / 2, y - h * 0.25, z]], c);
  for (const a of [-1, 0, 1]) k.poly('shop', [[x + (a * w) / 3 - w / 6, y - h * 0.2, z], [x + (a * w) / 3 + w / 6, y - h * 0.2, z], [x + a * w * 0.38, y + h * (a ? 0.4 : 0.52), z]], c);
}

/** A gallery's bench: buttoned leather in three cushions on a steel frame. */
export function galleryBench(k: Kit, x: number, z: number, leather: number, shade: (p: THREE.Vector3, n: THREE.Vector3) => number): void {
  const [L, D] = [1.62, 0.46];
  const dark = new THREE.Color(leather).multiplyScalar(0.62).getHex();
  k.box('shop', x, 0.27, z, L - 0.04, 0.04, D - 0.04, 0x9a9ea2, 0, shade);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) k.box('shop', x + a * (L / 2 - 0.12), 0.02, z + b * (D / 2 - 0.05), 0.035, 0.25, 0.035, 0xb4b8bc, 0, shade);
    k.box('shop', x + a * (L / 2 - 0.12), 0.02, z, 0.035, 0.03, D - 0.1, 0xb4b8bc, 0, shade);
  }
  for (const i of [-1, 0, 1]) {
    const cx = x + (i * L) / 3;
    k.box('shop', cx, 0.31, z, L / 3 - 0.008, 0.13, D, leather, 0.028, shade);
    k.fine(() => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('shop', cx + a * 0.13, 0.439, z + b * 0.11, 0.022, 0.004, 0.022, dark); });
  }
}

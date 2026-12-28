import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit, V3 } from './kit';

/**
 * GFX-MAP, step 259: the works beyond the closed roads (`EDGE_PLAN.works`), seen over and between the barriers. Nobody is at
 * them: a striped canvas shelter with the tea still out, and a heap of what came out of the road, with its cones.
 */
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.92 + 0.08 * n.y;

/** A square foot, a waisted body and two bright sleeves. */
function cone(k: Kit, x: number, z: number, yaw: number, roll = 0): void {
  k.move(x, 0, z, () => {
    k.box('plastic', 0, 0, 0, 0.38, 0.035, 0.38, 0xc9531c, 0.012);
    const at = (y: number): number => 0.145 - 0.165 * y;
    for (const [y0, y1, c] of [[0.03, 0.24, 0xe8642a], [0.24, 0.38, 0xf4f1e8], [0.38, 0.46, 0xe8642a], [0.46, 0.55, 0xf4f1e8], [0.55, 0.72, 0xe8642a]] as const) k.tube('plastic', 0, y0, 0, at(y0), at(y1), y1 - y0, c, 14, true);
    k.tube('plastic', 0, 0.715, 0, at(0.72), 0.018, 0.012, 0x8f3812, 12);
  }, yaw, 0, roll);
}

export function worksTent(k: Kit): void {
  const [W, D, EAVE, RIDGE] = [1.1, 0.9, 1.5, 2.15];
  const n = 10;
  const stripe = (i: number): number => (i % 2 ? 0xf0ebdd : 0xb9301f);
  // Poles: four corners, a ridge, and the feet they stand in.
  for (const x of [-W, W]) {
    for (const z of [-D, D]) {
      k.rod('iron', [x * 0.98, 0, z * 0.98], [x * 0.98, EAVE, z * 0.98], 0.02, 0x9aa0a2, 8);
      k.box('iron', x * 0.98, 0, z * 0.98, 0.12, 0.012, 0.12, 0x6f7577);
    }
    k.rod('iron', [x, 0, 0], [x, RIDGE - 0.02, 0], 0.02, 0x9aa0a2, 8);
  }
  k.rod('iron', [-W, RIDGE - 0.03, 0], [W, RIDGE - 0.03, 0], 0.018, 0x9aa0a2, 8);
  /** The cloth hangs a little between its poles, and fills where the wind is. */
  const sag = (u: number, v: number): number => 0.055 * (1 - u * u) * Math.sin(v * Math.PI) + 0.02 * (1 - u * u);
  const roof = (u: number, v: number, s: number): V3 => [u * (W + 0.05), RIDGE + (EAVE - RIDGE) * v - sag(u, v), s * v * (D + 0.06)];
  const wall = (u: number, v: number, z: number): V3 => {
    const out = 0.035 * Math.sin(u * 9.4) * (1 - v) + 0.03 * Math.sin((1 - v) * Math.PI) * (1 - u * u);
    return [u * W, EAVE * v, z + Math.sign(z) * out];
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, col: number): void => k.poly('canvas', [a, b, c, d], col);
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
    for (let j = 0; j < 5; j++) {
      const [v0, v1] = [j / 5, (j + 1) / 5];
      quad(roof(u0, v1, 1), roof(u1, v1, 1), roof(u1, v0, 1), roof(u0, v0, 1), stripe(i));
      quad(roof(u1, v1, -1), roof(u0, v1, -1), roof(u0, v0, -1), roof(u1, v0, -1), stripe(i));
      quad(wall(u0, v0, D), wall(u1, v0, D), wall(u1, v1, D), wall(u0, v1, D), stripe(i));
      // The front: only its two ends hang, the rest is tied back to them.
      if (i < 2 || i >= n - 2) quad(wall(u1, v0, -D), wall(u0, v0, -D), wall(u0, v1, -D), wall(u1, v1, -D), stripe(i));
    }
    // A scalloped edge under the eaves.
    for (const s of [-1, 1]) {
      const pts: V3[] = [roof(u0, 1, s), roof(u1, 1, s)];
      for (let q = 5; q >= 0; q--) {
        const u = u0 + ((u1 - u0) * q) / 5;
        const [x, y, z] = roof(u, 1, s);
        pts.push([x, y - 0.07 - 0.06 * Math.sin((q / 5) * Math.PI), z + s * 0.012]);
      }
      k.poly('canvas', s > 0 ? pts.reverse() : pts, stripe(i + 1));
    }
  }
  // The two gable ends, plain, with a seam and a tied-up vent.
  for (const s of [-1, 1]) {
    const x = s * W;
    const end = (v0: number, v1: number, z0: number, z1: number, c: number): void => {
      const pts: V3[] = [[x, v0, z0], [x, v0, z1], [x, v1, z1], [x, v1, z0]];
      k.poly('canvas', s < 0 ? pts : pts.reverse(), c);
    };
    for (let i = 0; i < 4; i++) end(0, EAVE, -D + (i * D) / 2, -D + ((i + 1) * D) / 2, i % 2 ? 0xe6e0d0 : 0xeae5d7);
    k.poly('canvas', s < 0 ? [[x, EAVE, -D], [x, EAVE, D], [x, RIDGE - 0.01, 0]] : [[x, EAVE, D], [x, EAVE, -D], [x, RIDGE - 0.01, 0]], 0xe8e3d4);
    k.box('canvas', x + s * 0.008, 0.02, 0, 0.01, 1.9, 0.03, 0xcfc8b4);
    // Guy ropes and their weights: there is nothing to peg into.
    for (const z of [-1, 1]) {
      const foot: V3 = [x + s * 0.55, 0.12, z * (D + 0.35)];
      k.rod('card', [x, EAVE, z * D], foot, 0.006, 0xd8cfae, 5);
      k.box('card', foot[0], 0, foot[2], 0.34, 0.12, 0.2, 0x9a8a62, 0.045);
    }
  }
  // Inside: a lamp on the ridge, a trestle with an urn and mugs on it.
  k.ball('lamp', 0, 1.86, 0, 0.055, 0xffe0a0, 1.2, 10);
  k.box('timber', 0.1, 0.68, 0.4, 1.3, 0.035, 0.5, 0x9a7448);
  for (const x of [-0.45, 0.65]) for (const s of [-1, 1]) k.rod('timber', [x, 0, 0.4 + s * 0.22], [x, 0.68, 0.4 - s * 0.16], 0.018, 0x7d5c38, 6);
  k.tube('chrome', 0.5, 0.715, 0.42, 0.13, 0.13, 0.36, 0xc4c8ca, 18);
  k.tube('chrome', 0.5, 1.075, 0.42, 0.135, 0.05, 0.05, 0xb4b8ba, 18);
  k.ball('plastic', 0.5, 1.14, 0.42, 0.022, 0x17181a, 1, 8);
  k.rod('brass', [0.5, 0.79, 0.29], [0.5, 0.79, 0.24], 0.012, 0xc9a24a, 8);
  for (const [x, z, c] of [[0.18, 0.3, 0xf0ede4], [0.05, 0.42, 0x3a6a8a], [-0.12, 0.28, 0xf0ede4], [-0.3, 0.44, 0xb8442e]] as const) {
    k.tube('porcelain', x, 0.715, z, 0.035, 0.04, 0.09, c, 12, true);
    k.tube('porcelain', x, 0.785, z, 0.037, 0.037, 0.002, 0x4a2a18, 10);
  }
  // Two folding chairs out in front, pushed back as they were left, and a tool box.
  for (const [x, z, yaw] of [[-0.55, -1.45, 0.35], [0.4, -1.55, -0.5]] as const)
    k.move(x, 0, z, () => {
      for (const s of [-0.21, 0.21]) {
        k.rod('chrome', [s, 0, -0.2], [s, 0.44, 0.18], 0.011, 0xb8bcbe, 6);
        k.rod('chrome', [s, 0, 0.22], [s, 0.84, -0.22], 0.011, 0xb8bcbe, 6);
        k.rod('chrome', [s, 0.44, 0.18], [s, 0.44, -0.02], 0.011, 0xb8bcbe, 6);
      }
      k.box('canvas', 0, 0.425, 0.08, 0.42, 0.018, 0.34, 0x2f5d8a, 0.008);
      k.move(0, 0.6, -0.1, () => k.box('canvas', 0, 0, 0, 0.42, 0.22, 0.018, 0x2f5d8a, 0.008), 0, -0.48);
    }, yaw);
  k.box('plastic', 1.2, 0, -1.25, 0.46, 0.2, 0.24, 0xa8281e, 0.02);
  k.box('plastic', 1.2, 0.2, -1.25, 0.47, 0.035, 0.25, 0x1b1c1e, 0.01);
  k.rod('chrome', [1.08, 0.265, -1.25], [1.32, 0.265, -1.25], 0.012, 0xb8bcbe, 6);
}

export function worksHeap(k: Kit): void {
  // The spoil: a mound that has slid, darker where it is damp at the foot, with lumps of the old road in it.
  const [N, M] = [34, 11];
  const high = (r: number, a: number): number => {
    const h = 0.82 * Math.pow(Math.max(0, 1 - r), 1.1) + 0.12 * (1 - r) + 0.3 * Math.max(0, 1 - Math.hypot(r * Math.cos(a) - 0.62, r * Math.sin(a) - 0.3) / 0.42);
    return h * (1 + 0.07 * Math.sin(a * 5 + r * 9) + 0.05 * Math.sin(a * 11 - r * 14));
  };
  const earth = [0x6b573e, 0x74604a, 0x5f4c37, 0x7d6a52];
  const pos: number[] = [0, high(0, 0) * 0.97, 0];
  for (let j = 1; j <= M; j++)
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = j / M;
      const wide = 1.3 + 0.16 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7);
      const rough = j === M ? 0 : (hash01(i * 37 + j, 41) - 0.5) * 0.07;
      pos.push(Math.cos(a) * r * wide, j === M ? -0.02 : Math.max(0, high(r, a) + rough), Math.sin(a) * r * wide * 0.92);
    }
  const index: number[] = [];
  const id = (i: number, j: number): number => (j ? 1 + (j - 1) * N + (i % N) : 0);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      index.push(id(i, j + 1), id(i + 1, j + 1), id(i + 1, j));
      if (j) index.push(id(i, j + 1), id(i + 1, j), id(i, j));
    }
  const mound = new THREE.BufferGeometry();
  mound.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  mound.setIndex(index);
  mound.computeVertexNormals();
  if (mound.getAttribute('normal').getY(0) < 0) {
    for (let t = 0; t < index.length; t += 3) [index[t], index[t + 1]] = [index[t + 1]!, index[t]!];
    mound.setIndex(index);
    mound.computeVertexNormals();
  }
  // Mottled, and damp near the road.
  k.add('card', mound, 0x74604a, (p) => (0.72 + 0.34 * hash01(Math.round(p.x * 90), Math.round(p.z * 90))) * (0.72 + 0.28 * Math.min(1, p.y / 0.25)));
  for (let i = 0; i < 44; i++) {
    const a = hash01(i, 1) * Math.PI * 2;
    const r = 0.25 + 0.85 * Math.sqrt(hash01(i, 2));
    const s = 0.035 + 0.085 * hash01(i, 3) ** 2;
    const g = new THREE.IcosahedronGeometry(s, 0).scale(1.2, 0.8, 1).rotateY(a * 3).translate(Math.cos(a) * r * 1.25, Math.max(0.02, r < 1 ? high(r, a) : 0) + s * 0.25, Math.sin(a) * r * 1.15);
    k.add('card', g, i % 3 ? earth[i % 4]! : [0x2e2e30, 0x8d8a82, 0x9b4c34][(i / 3) % 3 | 0]!, lit);
  }
  // A shovel left standing in it.
  k.move(-0.2, 0.62, -0.25, () => {
    k.rod('timber', [0, 0, 0], [0, 0.82, 0], 0.018, 0xa67c4a, 8);
    k.rod('timber', [-0.07, 0.83, 0], [0.07, 0.83, 0], 0.017, 0x8a6338, 8);
    k.box('iron', 0, -0.16, 0, 0.2, 0.2, 0.014, 0x7f8486, 0.006);
  }, 0.5, 0.22, 0.16);
  // Paving stones lifted and stacked on two battens, not quite square.
  for (const z of [-0.02, 0.42]) k.box('timber', -1.75, 0, z, 0.8, 0.06, 0.07, 0x8d6b43);
  for (let i = 0; i < 4; i++) k.move(-1.75 + (hash01(i, 8) - 0.5) * 0.07, 0.06 + i * 0.072, 0.2, () => k.box('card', 0, 0, 0, 0.88 - (i === 3 ? 0.2 : 0), 0.066, 0.6, [0xa7a398, 0x99958a, 0xaeaa9f, 0x9d998f][i]!, 0.012), (hash01(i, 9) - 0.5) * 0.14);
  // Cones, one of them over.
  cone(k, -1.2, -1.4, 0.3);
  cone(k, 0, -1.7, 1.1);
  k.move(1.2, 0.19, -1.35, () => cone(k, 0, 0, 0), 0.7, 0, Math.PI / 2 - 0.2);
}

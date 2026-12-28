import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { inset } from './beds';
import { panelDoor } from './gothic';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 163: the timbered hut in the middle of Soho Square, fitted to its outline on the map. Brick between oak
 * posts below, a plastered floor above standing out over it on brackets, a steep tiled roof, and a gilt vane.
 */

type XZ = readonly [number, number];
type V3 = [number, number, number];
type SignMaker = (text: string, board: number, ink: number, serif: boolean) => string;
const H = GFX.hut;
const OAK = 0x3b2c22;
const OAK_LIGHT = 0x4d3a2c;
const PLASTER = 0xe6dcc4;
const LEAD = 0x5e646a;
const GILT = 0xe2b64e;

interface Side {
  frame: THREE.Matrix4;
  /** How long it is. */
  L: number;
}

/** The sides of a ring as frames: x along, y up, z out of the wall. */
function sides(ring: readonly XZ[], y: number): Side[] {
  const n = ring.length;
  const [cx, cz] = [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  return ring.map((a, i) => {
    const b = ring[(i + 1) % n]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let [nx, nz] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    if (nx * (mx - cx) + nz * (mz - cz) < 0) [nx, nz] = [-nx, -nz];
    const frame = new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(mx, y, mz);
    return { frame, L };
  });
}

/** A leaning timber from foot to head on the face of a wall. */
function brace(k: Kit, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const l = Math.hypot(x1 - x0, y1 - y0);
  k.move((x0 + x1) / 2, (y0 + y1) / 2, 0.02, () => k.box('timber', 0, -l / 2, 0, w, l, 0.06, OAK_LIGHT, 0.008), 0, 0, -Math.atan2(x1 - x0, y1 - y0));
}

/** A row of leaded lights in an oak frame, its foot at y. */
function lights(k: Kit, glass: string, y: number, w: number, h: number, n: number): void {
  k.move(0, y, 0, () => {
    k.add(glass, new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.012));
    for (const at of [0, h]) k.box('timber', 0, at - 0.05, 0.05, w + 0.14, 0.1, 0.12, OAK, 0.01);
    for (let i = 0; i <= n; i++) k.box('timber', -w / 2 + (i * w) / n, 0, 0.045, i && i < n ? 0.06 : 0.1, h, 0.09, OAK, 0.008);
  });
}

/** `ring` is the outline on the map, y = 0 the pavement; `glass` its leaded panes, dark and with a lamp behind. */
export function hut(k: Kit, glass: { dim: string; lit: string }, sign: SignMaker, ring: readonly XZ[]): void {
  // Square-edged timber: rounded, its two hundred pieces came to 80,000 triangles.
  k.lean = true;
  const n = ring.length;
  const { dim, lit } = glass;
  const wall = inset(ring, 0.06);
  const up = inset(ring, -H.jetty);
  const low = sides(wall, 0);
  const high = sides(up, H.floor);
  // The door: on the side that faces most nearly south, as the board over it.
  const front = low.reduce((best, s, i) => (s.frame.elements[10]! > low[best]!.frame.elements[10]! ? i : best), 0);

  low.forEach(({ frame, L }, i) => k.at(frame, () => {
    const door = i === front;
    const window = !door && (i - front + n) % 2 === 0;
    // A stone foot, then brick between the posts.
    k.box('granite', 0, 0, -0.08, L + 0.1, H.foot, 0.3, 0xb9b2a4, 0.02);
    k.box('brickRed', 0, H.foot, -0.12, L, H.floor - H.foot, 0.2, 0xd9cdbf);
    const [y0, y1] = [H.foot, H.floor - 0.28];
    // The posts at the corners stand in both sides' frames, so each side draws the one at its left.
    k.box('timber', -L / 2, 0.1, -0.04, 0.24, H.floor - 0.1, 0.24, OAK, 0.02);
    k.box('timber', 0, y0, 0.02, L, 0.14, 0.12, OAK, 0.012);
    if (door) {
      k.move(0, 0.02, 0.03, () => panelDoor(k, { w: 1.02, h: 2.12, color: 0x23402f }));
      for (const x of [-0.6, 0.6]) k.box('timber', x, 0, 0.05, 0.16, 2.3, 0.16, OAK, 0.015);
      k.box('timber', 0, 2.14, 0.06, 1.5, 0.18, 0.2, OAK, 0.015);
      k.box('granite', 0, 0, 0.2, 1.3, 0.09, 0.5, 0xc2bcae, 0.015);
      k.sheet(sign(H.board, 0x1f3a2c, GILT, true), 0, y1 - 0.13, 0.13, Math.min(L - 0.3, 2.1), 0.26);
      k.box('timber', 0, y1 - 0.29, 0.09, Math.min(L - 0.2, 2.2), 0.32, 0.06, OAK, 0.01);
    } else {
      const mid = 1.35;
      k.box('timber', 0, mid - 0.07, 0.02, L, 0.14, 0.1, OAK, 0.012);
      if (window) lights(k, dim, mid + 0.12, Math.min(1.3, L - 0.7), y1 - mid - 0.3, 3);
      else k.box('timber', 0, y0, 0.015, 0.16, y1 - y0, 0.09, OAK, 0.012);
      if (!window) for (const s of [-1, 1]) brace(k, s * (L / 2 - 0.2), mid + 0.1, s * 0.14, y1 - 0.05, 0.13);
      else for (const s of [-1, 1]) brace(k, s * (L / 2 - 0.2), y0 + 0.18, s * 0.12, mid - 0.08, 0.13);
    }
    // The beam under the floor above, and the brackets that carry it.
    k.box('timber', 0, H.floor - 0.28, 0, L + 0.1, 0.28, 0.22, OAK, 0.02);
    const joists = Math.max(3, Math.round(L / 0.5));
    for (let j = 0; j < joists; j++) k.box('timber', ((j + 0.5) / joists - 0.5) * L, H.floor - 0.12, H.jetty / 2, 0.12, 0.13, H.jetty + 0.12, OAK_LIGHT, 0.01);
    k.move(-L / 2, H.floor - 0.62, 0.06, () => k.box('timber', 0, 0, 0, 0.16, 0.7, 0.14, OAK, 0.02), 0, 0.5);
  }));

  // Underneath the floor above.
  const under = (y: number, r: readonly XZ[]): void => {
    const c: V3 = [r.reduce((s, p) => s + p[0], 0) / n, y, r.reduce((s, p) => s + p[1], 0) / n];
    r.forEach((a, i) => k.poly('timber', [c, [a[0], y, a[1]], [r[(i + 1) % n]![0], y, r[(i + 1) % n]![1]]], 0x2c211a));
  };
  under(H.floor, up);

  const tall = H.eaves - H.floor;
  high.forEach(({ frame, L }, i) => k.at(frame, () => {
    k.box('rubbed', 0, 0, -0.1, L, tall, 0.18, PLASTER);
    k.box('timber', 0, 0, 0, L + 0.06, 0.22, 0.12, OAK, 0.015);
    k.box('timber', 0, tall - 0.18, 0, L + 0.06, 0.18, 0.12, OAK, 0.015);
    k.box('timber', -L / 2, 0, -0.04, 0.22, tall, 0.22, OAK, 0.02);
    const sill = 0.95;
    k.box('timber', 0, sill - 0.12, 0, L, 0.12, 0.1, OAK, 0.012);
    lights(k, i % 3 === 1 ? lit : dim, sill, L - 1, tall - 0.18 - sill - 0.05, 4);
    for (const s of [-1, 1]) {
      k.box('timber', s * (L / 2 - 0.42), 0.2, 0, 0.13, tall - 0.3, 0.09, OAK, 0.012);
      brace(k, s * (L / 2 - 0.45), 0.24, s * 0.1, sill - 0.14, 0.12);
    }
  }));

  // The roof: tiles in courses, each lapping the one below, swept out a little at the eaves; its hips and its point in lead.
  const [cx, cz] = [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  const eaves = inset(up, -H.over);
  const at = (i: number, t: number, lift: number): V3 => {
    const p = eaves[i % n]!;
    const w = 1 - t;
    return [cx + (p[0] - cx) * w, H.eaves - 0.12 + (H.peak - H.eaves) * (t * 0.86 + 0.14 * t * t) + lift, cz + (p[1] - cz) * w];
  };
  under(H.eaves - 0.13, eaves);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < H.courses; c++) {
      const [t0, t1] = [c / H.courses, (c + 1) / H.courses];
      const bits = Math.max(1, Math.round(3 * (1 - t0)));
      const [a, b, d, e] = [at(i, t0, 0.045), at(i + 1, t0, 0.045), at(i + 1, t1, 0), at(i, t1, 0)];
      const mix = (p: V3, q: V3, f: number): V3 => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
      for (let q = 0; q < bits; q++) {
        const tone = 0.62 + 0.38 * hash01(i * 97 + c * 13 + q * 5);
        const color = new THREE.Color(0xd9b8a4).multiplyScalar(tone).getHex();
        const [f0, f1] = [q / bits, (q + 1) / bits];
        const [A, B, D, E] = [mix(a, b, f0), mix(a, b, f1), mix(e, d, f1), mix(e, d, f0)];
        const run = ((H.peak - H.eaves) * 1.4) / H.courses;
        const l = Math.hypot(B[0] - A[0], B[2] - A[2]);
        k.poly('terracotta', [A, B, D, E], color, [[0, c * run], [l, c * run], [l, (c + 1) * run], [0, (c + 1) * run]]);
        // The edge of the course, in shadow.
        k.poly('terracotta', [[A[0], A[1] - 0.045, A[2]], [B[0], B[1] - 0.045, B[2]], B, A], 0x4a3026);
      }
      k.rod('terracotta', at(i, t0, 0.06), at(i, t1, 0.05), 0.075, 0xb99684, 6);
    }
  }
  const top = H.peak - 0.12;
  k.tube('lead', cx, top - 0.35, cz, 0.42, 0.1, 0.5, LEAD, 8);
  k.ball('brass', cx, top + 0.24, cz, 0.13, GILT);
  k.tube('iron', cx, top + 0.2, cz, 0.025, 0.018, 1.25, 0x17181a, 8);
  // The vane: an arrow, and what this town steers by.
  k.move(cx, top + 1.1, cz, () => {
    k.rod('brass', [-0.55, 0, 0], [0.5, 0, 0], 0.016, GILT, 6);
    k.poly('brass', [[0.48, 0.1, 0], [0.72, 0, 0], [0.48, -0.1, 0]], GILT);
    k.poly('brass', [[-0.72, 0.13, 0], [-0.45, 0.02, 0], [-0.45, -0.02, 0], [-0.72, -0.13, 0], [-0.62, 0, 0]], GILT);
    k.box('brass', 0, 0.03, 0, 0.2, 0.38, 0.02, GILT, 0.008);
    k.box('trim', 0, 0.075, 0, 0.155, 0.27, 0.026, 0x14181a);
  }, H.vane);
}

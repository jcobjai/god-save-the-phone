import * as THREE from 'three';
import { BAKE, SHELVED, shelfOfBakes } from './bakeryShelf';
import { onCounter } from './bakeryCounter';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { cakeStand, layerCake } from './layerCake';
import { PASTRIES, doily, dome, pastry, roll } from './pastries';
import type { Room } from './taproom';
import { SHIRTS, tools } from './trades';
import { till } from './till';
import { basket, boule, tinLoaf } from './windowLoaves';

/**
 * GFX-MAP, step 429: a bakery, by its name a bread shop (loaves on slopes, sticks in baskets, the oven alight behind), a
 * pastry shop (trays, a tower of choux buns, biscuits iced as telephones), or a cake shop (a crowned wedding cake among lesser ones).
 */
export const BAKERIES = [
  { name: 'bread', wall: 0xb9a488, front: 0x4a3424, top: 0xc8a878 },
  { name: 'pastry', wall: 0xb4c8bc, front: 0xe8ece4, top: 0xd8dcd8 },
  { name: 'cake', wall: 0xe4bcb8, front: 0xf2e6da, top: 0xd6b060 },
] as const;
export const bakeryOf = (look: number): number => (look >>> 5) % BAKERIES.length;

const CRUST = [0xb5742f, 0xc98a42, 0x9a5c24, 0xa8682c] as const;
const ICING = [0xf6e3c6, 0x5a3018, 0xe98aa8, 0xf2efe6, 0xc95a4a, 0xa8d0b8] as const;
const GILT = 0xd6b060;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.68 + 0.26 * n.y + 0.2 * Math.max(0, n.z);

export function bakery(k: Kit, q: Room): void {
  const { m, w, back, r, box, pick, across } = tools(k, q);
  const B = BAKERIES[bakeryOf(q.look)]!;
  const blob = (x: number, y: number, z: number, rx: number, ry: number, rz: number, c: number, yaw = 0, n = 10): void =>
    k.add('shop', new THREE.SphereGeometry(1, Math.min(n, k.lean ? 6 : 99), n < 8 ? 3 : k.lean ? 4 : 6).scale(rx, ry, rz).rotateY(yaw).translate(x, y, z), c, lit);
  const stand = (x: number, y: number, z: number, high: number, R: number): void => {
    k.tube('shop', x, y, z, 0.08, 0.03, high, 0xf2f2ee, 9, true);
    k.tube('shop', x, y + high, z, R, R, 0.014, 0xf7f7f2, 14);
  };

  // The window: a deep sill, one stretch either side of the door.
  for (const [a, b] of [[q.x0, q.d0], [q.d1, q.x1]] as const) {
    const [len, x] = [b - a - 0.12, (a + b) / 2];
    if (len < 0.5) continue;
    const n = Math.max(1, Math.floor(len / 0.3));
    const at = (i: number): number => x - len / 2 + (len * (i + 0.5)) / n;
    if (B.name === 'bread') {
      box(x, 0, -0.46, len, 0.5, 0.68, B.front);
      const loaves = new Faces();
      for (const [y, z] of [[0.5, -0.27], [0.68, -0.5], [0.86, -0.7]] as const) {
        box(x, y - 0.02, z, len, 0.035, 0.23, B.top);
        box(x, y - 0.2, z - 0.11, len, 0.2, 0.012, B.front);
        const what = r.int(3);
        // Step 721. (As many throws of the dice as before.)
        for (let i = 0; i < n; i++) {
          const [kind, seed] = [(what + i) % 3, i * 3 + Math.round(y * 50) + Math.round(x * 10)];
          const browns = kind === 2 ? [pick(CRUST), pick(CRUST), pick(CRUST)] : [pick(CRUST)];
          const [bx, by] = [at(i), y + 0.015];
          if (kind === 0) tinLoaf(loaves, bx, by, z, browns[0]!, seed);
          else if (kind === 1) boule(loaves, bx, by, z, 0.105, browns[0]!, seed);
          else basket(loaves, bx, by, z, browns, seed);
          k.afar(() => k.tube('shop', bx, by, z, kind ? 0.1 : 0.075, kind ? 0.06 : 0.065, kind ? 0.09 : 0.14, browns[0]!, 6));
        }
      }
      k.fine(() => loaves.put(k));
    } else if (B.name === 'pastry') {
      // (Step 705: hexagons on a bare white block, before.)
      box(x, 0, -0.46, len, 0.66, 0.68, B.wall);
      box(x, 0.66, -0.46, len, 0.03, 0.7, 0xf6f6f2);
      const o = new Faces();
      doily(o, x - len / 2, x + len / 2, 0.664, -0.108);
      const trays = Math.floor(len / 0.44);
      for (let i = 0; i < trays; i++) for (const z of [-0.26, -0.6]) {
        const tx = x - len / 2 + (len * (i + 0.5)) / trays;
        const ty = z < -0.5 ? 0.83 : 0.69;
        if (z < -0.5) {
          box(tx, 0.69, z, 0.36, 0.14, 0.28, B.wall);
          doily(o, tx - 0.18, tx + 0.18, ty, z + 0.142);
        }
        box(tx, ty, z, 0.37, 0.012, 0.28, 0xc8ccd0);
        const what = (i * 2 + (z < -0.5 ? 1 : 0) + q.look) % 5;
        // Three before, two behind in the gaps.
        for (let j = 0; j < 5; j++) {
          const [px, pz] = j < 3 ? [tx - 0.12 + j * 0.12, z + 0.068] : [tx - 0.06 + (j - 3) * 0.12, z - 0.062];
          if (what < 4) pastry(o, PASTRIES[what]!, px, ty + 0.012, pz, i * 2 + (z < -0.5 ? 3 : 0) + (what === 2 ? j : what === 1 ? 0 : j % 2));
          else {
            // A biscuit iced as a telephone, propped against its neighbours.
            k.move(px, ty + 0.012, pz, () => { box(0, 0, 0, 0.062, 0.115, 0.012, 0xc98a42); for (const [w, y0, y1, c, up] of [[0.025, 0.01, 0.104, 0x20242a, 0.0068], [0.021, 0.02, 0.09, pick([0x8ad0e8, 0xf6b0c4, 0xf6e08a]), 0.0076]] as const) k.poly('shop', [[-w, y0, up], [w, y0, up], [w, y1, up], [-w, y1, up]], c); }, 0, -0.35);
          }
        }
      }
      k.fine(() => o.put(k));
      // From over the street: what lies on each tray, in one piece.
      k.afar(() => { for (let i = 0; i < trays; i++) for (const z of [-0.26, -0.6]) box(x - len / 2 + (len * (i + 0.5)) / trays, z < -0.5 ? 0.84 : 0.7, z, 0.33, 0.035, 0.22, [0xe0a050, 0x8a5228, 0xf0a0b8, 0xf0dcb0, 0xc98a42][(i * 2 + (z < -0.5 ? 1 : 0) + q.look) % 5]!); });
    } else {
      box(x, 0, -0.46, len, 0.62, 0.68, 0xf2e0dc);
      box(x, 0.62, -0.46, len, 0.03, 0.7, GILT);
      const c = Math.max(1, Math.floor(len / 0.5));
      const grand = len > 1.2 ? x : undefined;
      const cakes = new Faces();
      for (let i = 0; i < c; i++) {
        const cx = x - len / 2 + (len * (i + 0.5)) / c;
        if (grand !== undefined && Math.abs(cx - grand) < 0.44) continue;
        for (const [z, h] of [[-0.27, 0.05], [-0.62, 0.3]] as const) {
          const d = (i + (z < -0.5 ? 2 : 0) + q.look) % 5;
          cakeStand(cakes, cx, 0.65, z, h, 0.165);
          k.afar(() => stand(cx, 0.65, z, h, 0.165));
          if (d === 4) for (let j = 0; j < 6; j++) { const [px, pz] = j ? [cx + Math.cos(j * 1.257) * 0.1, z + Math.sin(j * 1.257) * 0.1] : [cx, z]; k.tube('shop', px, 0.664 + h, pz, 0.036, 0.028, 0.045, 0xf6f0e4, 6); blob(px, 0.72 + h, pz, 0.038, 0.034, 0.038, pick(ICING), 0, 7); }
          else {
            // (Step 711.)
            const [n, ice] = [i * 2 + (z < -0.5 ? 3 : 0) + q.look % 5, ICING[(i * 3 + d) % ICING.length]!];
            const high = d === 1 ? 0.18 : 0.12;
            layerCake(cakes, cx, 0.664 + h, z, 0.132, high, ice, n % 4 === 2 ? ice : ice === 0x5a3018 ? 0xfff6ea : [0x5a3018, 0xfff6ea, 0xfff6ea][n % 3]!, [0xd8a860, 0x5a3018, 0xb8404a][n % 3]!, n);
            k.afar(() => k.tube('shop', cx, 0.664 + h, z, 0.13, 0.13, high, ice, 8));
          }
        }
      }
      doily(cakes, x - len / 2, x + len / 2, 0.65, -0.107);
      k.fine(() => cakes.put(k));
      if (grand !== undefined) {
        // Four tiers on pillars, and what is on top is a crown, on a cushion.
        let y = 0.65;
        const roses = new Faces();
        for (const R of [0.29, 0.22, 0.155, 0.1]) {
          roses.turned(grand, -0.46, [[R + 0.02, y, col(GILT, 0.8)], [R + 0.02, y + 0.014, col(GILT, 1.15)], [R, y + 0.0142, col(0xfbf6ee, 0.72)], [R, y + 0.144, col(0xfbf6ee, 0.98)], [0, y + 0.145, col(0xfbf6ee, 1.02)]], 16);
          k.afar(() => k.tube('shop', grand, y, -0.46, R, R, 0.144, 0xfbf6ee, 8));
          for (let i = 0; i < 9; i++) {
            const t = (i * Math.PI) / 4.5;
            dome(roses, grand + Math.cos(t) * R, y + 0.014, -0.46 + Math.sin(t) * R, 0.023, 0.036, 0xb8506e, 0xf6a8c0, 4);
            dome(roses, grand + Math.cos(t + 0.35) * R * 0.94, y + 0.144, -0.46 + Math.sin(t + 0.35) * R * 0.94, 0.013, 0.016, 0xa87c28, 0xf0d080, 4);
          }
          y += 0.144;
          if (R > 0.12) for (let i = 0; i < 4; i++) k.tube('shop', grand + Math.cos(i * 1.571 + 0.785) * R * 0.55, y, -0.46 + Math.sin(i * 1.571 + 0.785) * R * 0.55, 0.012, 0.012, 0.08, 0xfbf6ee, 6);
          if (R > 0.12) y += 0.08;
        }
        k.fine(() => roses.put(k));
        blob(grand, y + 0.02, -0.46, 0.065, 0.024, 0.065, 0xa8232c);
        k.tube('shop', grand, y + 0.035, -0.46, 0.045, 0.042, 0.022, GILT, 12, true);
        for (let i = 0; i < 6; i++) k.add('shop', new THREE.ConeGeometry(0.013, 0.036, 5).translate(grand + Math.cos(i * 1.047) * 0.043, y + 0.073, -0.46 + Math.sin(i * 1.047) * 0.043), GILT, lit);
      }
    }
  }
  if (q.depth < 1.2) return;

  // The counter, and what is behind it.
  const cw = w - 1.4;
  const cz = back + 1.45;
  if (q.depth > 2.6 && cw > 0.8) {
    box(m, 0, cz, cw, 1.0, 0.55, B.front, 0.02);
    box(m, 1.0, cz, cw + 0.06, 0.04, 0.62, B.top);
    const n = Math.max(1, Math.round(cw / 0.5));
    for (let i = 0; i < n; i++) box(m + (i - (n - 1) / 2) * (cw / n), 0.12, cz + 0.28, cw / n - 0.08, 0.74, 0.012, B.top);
    const tx = m + cw / 2 - 0.3;
    till(k, q.shade, tx, 1.04, cz, 1);
    // Step 708.
    onCounter(k, B.name, m, cw, 1.04, cz, q.look >>> 7);
    k.somebody(m, 0.02, cz - 0.65, 0, 0xf2efe6, 0x3f5a4a);
    if (q.depth > 3.4) k.somebody(q.x0 + 1, 0.02, cz + 0.85, Math.PI + 0.2, pick(SHIRTS));
    if (B.name === 'pastry' && cw > 1.6)
      // The tower: buns stuck together with sugar, and one more for luck.
    {
      const [tx, o] = [m - cw / 4, new Faces()];
      for (let t = 0; t < 7; t++) for (let i = 0, c = 7 - t; i < c; i++) roll(o, tx + Math.cos((i / c) * 6.283 + t * 0.4) * c * 0.022, 1.04 + t * 0.066, cz + Math.sin((i / c) * 6.283 + t * 0.4) * c * 0.022, 0.042, 0.07, pick([0xc98a42, 0xd8a050, 0xb5742f]), i + t);
      k.fine(() => o.put(k));
      k.afar(() => k.tube('shop', tx, 1.04, cz, 0.05, 0.21, 0.56, 0xc98a42, 8, true));
    }
  }
  const oven = B.name === 'bread' && w > 3.6 && q.depth > 3;
  const from = q.x0 + 0.3;
  const to = oven ? q.x1 - 2.3 : q.x1 - 0.3;
  for (let y = 1.1; y < 2.6; y += 0.4) {
    box((from + to) / 2, y, back + 0.18, to - from, 0.03, 0.28, B.name === 'bread' ? 0x8a6238 : 0xf2efe6);
    // (The hand-built street's shops share one stream of dice: as many are thrown as when each loaf had its own.)
    if (B.name === 'bread') for (let i = Math.floor((to - from) / 0.24); i > 0; i--) r.next();
    // Step 560.
    const [list, n, row] = [SHELVED[B.name], Math.floor((to - from) / BAKE), Math.round((y - 1.1) / 0.4)];
    for (let i = 0; i < n; i++) shelfOfBakes(k, lit, list[(i + row * 2) % list.length]!, from + ((to - from) * (i + 0.5)) / n, y + 0.03, back + 0.18, q.look + i * 3 + row);
  }
  if (oven) {
    // The oven, bricked in, its fire showing; sticks of bread in baskets beside it.
    const x = q.x1 - 1.3;
    box(x, 0, back + 0.2, 1.7, 2.3, 0.36, 0x9a5038);
    k.fine(() => {
      const z = back + 0.3815;
      const line = (x0: number, x1: number, y0: number, y1: number): void => k.poly('shop', [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], 0x74402f);
      for (let c = 0; c * 0.115 < 2.28; c++) {
        const y = c * 0.115;
        if (c) line(x - 0.85, x + 0.85, y, y + 0.01);
        // Step 587: and the joints between them, each over the middle of a brick, left out behind the mouth.
        for (let j = c % 2 ? -3.5 : -3; j < 4; j++) if (Math.hypot(j * 0.235, Math.max(0, y + 0.06 - 1.07)) > 0.5 || y < 0.95) line(x + j * 0.235 - 0.005, x + j * 0.235 + 0.005, y, Math.min(2.3, y + 0.115));
      }
      // The arch over the mouth, of bricks on end.
      for (let i = 0; i < 13; i++) {
        const [t0, t1] = [(i * Math.PI) / 13 + 0.012, ((i + 1) * Math.PI) / 13 - 0.012];
        const at = (t: number, R: number): readonly [number, number, number] => [x + Math.cos(t) * R, 1.07 + Math.sin(t) * R, back + 0.384];
        k.poly('shop', [at(t0, 0.44), at(t0, 0.57), at(t1, 0.57), at(t1, 0.44)], [0xa85a40, 0x8f4a34, 0xb56a4c][(i * 2) % 3]!);
      }
    });
    box(x, 1.0, back + 0.4, 0.98, 0.06, 0.12, 0x5a5450);
    const arch = (R: number, z: number, c: number, mat: string): void => k.add(mat, new THREE.CircleGeometry(R, 20, 0, Math.PI).translate(x, 1.07, z), c);
    arch(0.45, back + 0.386, 0x3a3230, 'shop');
    arch(0.37, back + 0.39, 0x8a2c0c, 'bulb');
    arch(0.26, back + 0.394, 0xff7a20, 'bulb');
    arch(0.13, back + 0.398, 0xffd070, 'bulb');
    for (const e of [-0.18, 0, 0.2]) blob(x + e, 1.12, back + 0.43, 0.07, 0.045, 0.03, 0x7a4420, 0, 8);
    for (const e of [-0.62, 0.62]) {
      k.tube('shop', x + e, 0.02, back + 0.62, 0.17, 0.13, 0.5, 0xb08a50, 12, true);
      for (let i = 0; i < 9; i++) k.rod('shop', [x + e + Math.cos(i * 2.4) * 0.07, 0.1, back + 0.62 + Math.sin(i * 2.4) * 0.07], [x + e + Math.cos(i * 2.4) * 0.13, 0.98, back + 0.62 + Math.sin(i * 2.4) * 0.11], 0.03, pick(CRUST), 6);
    }
  }
  if (B.name === 'cake' && q.depth > 2.6) for (const x of across(0.24, 0.4)) k.fine(() => k.add('shop', new THREE.CircleGeometry(0.11, 3).rotateZ(-Math.PI / 2).translate(x, 2.72, back + 0.36), pick([0xe98aa8, 0xf6e08a, 0xa8d0b8, 0xf2efe6])));
}

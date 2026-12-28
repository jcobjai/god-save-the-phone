import * as THREE from 'three';
import type { Rng } from '../core/rng';
import { CHAIRS } from '../map/tables';
import { posy } from './windowBox';
import type { Kit, V3 } from './kit';

/** Local frame of the street: x along it (Frith to Greek), z across it (towards the south side), y up. */
export const HALF_ROAD = 3.25;
const KERB = 0.14;

/** Surface grid with a camber, so light runs across it. */
function ground(x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, y: (x: number, z: number) => number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    p.setY(i, y(p.getX(i), p.getZ(i)));
    uv.setXY(i, p.getX(i), p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}

export function street(k: Kit, x0: number, x1: number, north: number, south: number, r: Rng): void {
  const L = x1 - x0;
  k.add('tarmac', ground(x0, x1, -HALF_ROAD + 0.28, HALF_ROAD - 0.28, 60, 14, (_, z) => 0.028 - 0.002 * z * z), 0xffffff);
  for (const [s, wallZ] of [[-1, north], [1, south]] as const) {
    const in_ = s * (HALF_ROAD - 0.28);
    const kerb = s * HALF_ROAD;
    // Gutter setts, a kerb of granite lengths, and slabs up to the walls.
    for (let x = x0; x < x1; x += 0.205) k.box('gutter', x + 0.1, -0.06, in_ + s * 0.13, 0.195, 0.085 + r.next() * 0.008, 0.26, [0x84817c, 0x75726e, 0x8f8b84, 0x6b6966][r.int(4)]!, 0.012);
    for (let x = x0; x < x1; ) {
      const len = Math.min(x1 - x, 0.8 + r.next() * 0.35);
      k.box('gutter', x + len / 2, -0.05, kerb + s * 0.14, len - 0.012, KERB + 0.065, 0.3, [0xb4b0a8, 0xa8a49d, 0xbdb8ae][r.int(3)]!, 0.018);
      x += len;
    }
    const a = kerb + s * 0.29;
    k.add('paving', ground(x0, x1, Math.min(a, wallZ), Math.max(a, wallZ), 40, 6, () => KERB + 0.012), 0xffffff);
    // Double yellows: one paint; how it has worn is the shader's (`wornPaint`).
    for (const off of [0.36, 0.58])
      for (let x = x0; x < x1; x += 0.25) {
        r.next();
        const z = s * (HALF_ROAD - 0.28 - off);
        const y = 0.033 - 0.002 * z * z;
        const j = (r.next() - 0.5) * 0.003;
        k.poly('roadPaint', [[x, y, z - 0.04 + j], [x + 0.252, y, z - 0.04 + j], [x + 0.252, y, z + 0.04 + j], [x, y, z + 0.04 + j]], [0xd6a828, 0xd3a527, 0xcfa229, 0xd8aa29][r.int(4)]!);
      }
    for (let x = x0 + 4; x < x1; x += 14) drain(k, x + (s > 0 ? 5 : 0), s * (HALF_ROAD - 0.5));
    // Water, gas, telephone: covers in the pavement.
    for (let n = 0; n < 8; n++) cover(k, x0 + 2 + r.next() * (L - 4), s * (HALF_ROAD + 0.6 + r.next() * 1.4), KERB + 0.016, 0.25 + r.next() * 0.4, 0.22 + r.next() * 0.25, r);
  }
  round(k, x0 + 9, 0.6);
  round(k, x0 + 27, -1.1);
  // LOADING, on the road, half worn off.
  k.add('roadText', new THREE.PlaneGeometry(3.6, 0.85).rotateX(-Math.PI / 2).translate(x0 + 24, 0.03, -2.2));
  // Puddles in the gutter.
  for (const [x, z, w, d] of [[x0 + 14, 2.6, 1.9, 0.5], [x0 + 31, -2.6, 2.6, 0.6], [x0 + 6, -2.5, 1.2, 0.4], [x0 + 20, 1.4, 1.3, 0.7]] as const) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 22; i++) {
      const t = (i / 22) * Math.PI * 2;
      const q = 0.75 + Math.sin(i * 2.3 + x) * 0.16 + Math.sin(i * 5.1) * 0.1;
      const p: [number, number] = [Math.cos(t) * w * 0.5 * q, Math.sin(t) * d * 0.5 * q];
      if (i === 0) shape.moveTo(...p);
      else shape.lineTo(...p);
    }
    k.add('puddle', new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(x, 0.031 - 0.002 * z * z + 0.004, z));
  }
  for (let i = 0; i < 160; i++) {
    const s = r.next() < 0.5 ? -1 : 1;
    const z = s * (HALF_ROAD - 0.3 - r.next() * r.next() * 1.1);
    const g = new THREE.PlaneGeometry(0.03 + r.next() * 0.08, 0.03 + r.next() * 0.06).rotateX(-Math.PI / 2 + (r.next() - 0.5) * 0.5).rotateY(r.next() * 6).translate(x0 + r.next() * L, 0.035, z);
    k.add('leaf', g, [0x8a5a24, 0xa8782f, 0x6b4a22, 0xe6e2d6, 0xc9c4b4, 0xb0402f][r.int(6)]!);
  }
}

function drain(k: Kit, x: number, z: number): void {
  k.box('iron', x, 0.0, z, 0.5, 0.03, 0.36, 0x2f3133, 0.008);
  for (let i = 0; i < 7; i++) k.box('trim', x - 0.18 + i * 0.06, 0.022, z, 0.03, 0.012, 0.28, 0x050505);
}
function cover(k: Kit, x: number, z: number, y: number, w: number, d: number, r: Rng): void {
  const c = [0x4a4b4c, 0x6a675f, 0x55524c][r.int(3)]!;
  k.box('iron', x, y - 0.02, z, w, 0.022, d, c);
  k.box('trim', x, y - 0.021, z, w + 0.03, 0.02, d + 0.03, 0x1a1a1a);
  const n = Math.floor(w / 0.05);
  for (let i = 0; i < n; i++) for (let j = 0; j < Math.floor(d / 0.05); j++) k.box('iron', x - w / 2 + 0.03 + i * 0.05, y, z - d / 2 + 0.03 + j * 0.05, 0.026, 0.006, 0.012, c);
}
function round(k: Kit, x: number, z: number): void {
  const y = 0.03 - 0.002 * z * z;
  k.tube('iron', x, y - 0.02, z, 0.36, 0.36, 0.026, 0x3d3e40, 40);
  k.add('trim', new THREE.TorusGeometry(0.36, 0.014, 6, 48).rotateX(Math.PI / 2).translate(x, y + 0.002, z), 0x111111);
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) {
    const a = (i - 5) * 0.06;
    const b = (j - 5) * 0.06;
    if (a * a + b * b < 0.1) k.box('iron', x + a, y + 0.004, z + b, (i + j) % 2 ? 0.044 : 0.016, 0.008, (i + j) % 2 ? 0.016 : 0.044, 0x515356);
  }
}

// ---------------------------------------------------------------------------
// What stands, lies and leans about

/** A dustbin bag: a lumpy ball with a knot. */
export function sack(k: Kit, x: number, y: number, z: number, size: number, color: number, r: Rng): void {
  const g = new THREE.SphereGeometry(size, 26, 20);
  const p = g.getAttribute('position');
  const [a, b, c] = [r.next() * 9, r.next() * 9, r.next() * 9];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const lump = Math.sin(n.x * 5 + a) * 0.08 + Math.sin(n.y * 7 + b) * 0.07 + Math.sin(n.z * 6 + c) * 0.08 + Math.abs(Math.sin(n.x * 17 + n.z * 13 + a)) * 0.05 * (n.y + 0.6);
    v.multiplyScalar(1 + lump);
    v.y = Math.max(v.y * 0.85, -size * 0.6);
    if (n.y > 0.9) v.y += size * 0.22 * (n.y - 0.9) * 10;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.translate(x, y + size * 0.6, z);
  k.add('sack', g, color);
  k.add('sack', new THREE.ConeGeometry(size * 0.16, size * 0.26, 9, 1, true).rotateX(Math.PI).translate(x, y + size * 1.62, z), color);
}
export function carton(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, r: Rng): void {
  k.move(x, y, z, () => {
    k.box('card', 0, 0, 0, w, h, d, [0xb98a58, 0xa97c4c, 0xc49a66][r.int(3)]!, 0.006);
    k.box('plastic', 0, h + 0.0005, 0, w * 0.16, 0.002, d + 0.004, 0xc9b27a);
    k.box('plastic', 0, h - 0.1, 0, w * 0.16, 0.1, d + 0.004, 0xc9b27a);
    if (r.next() < 0.5) k.move(0, h, d / 2, () => k.box('card', 0, 0, 0, w, 0.006, d * 0.45, 0xbf9260), 0, -1.0 - r.next() * 0.8);
  }, yaw);
}
export function wheelie(k: Kit, x: number, z: number, y: number, yaw: number, color: number): void {
  k.move(x, y, z, () => {
    const g = new THREE.BoxGeometry(0.56, 0.9, 0.62, 1, 1, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * 0.82, p.getY(i), p.getZ(i) * 0.78);
    g.computeVertexNormals();
    k.add('plastic', g.translate(0, 0.53, 0), color);
    k.box('plastic', 0, 0.96, 0, 0.62, 0.05, 0.68, color, 0.02);
    k.move(0, 1.0, -0.32, () => k.box('plastic', 0, 0, 0.36, 0.6, 0.06, 0.74, color, 0.03), 0, 0.06);
    k.rod('plastic', [-0.24, 0.98, -0.4], [0.24, 0.98, -0.4], 0.02, color);
    for (const s of [-0.27, 0.27]) k.move(s, 0.1, -0.26, () => k.tube('tyre', 0, -0.025, 0, 0.1, 0.1, 0.05, 0x151515, 22), 0, 0, Math.PI / 2);
    for (const q of [-0.15, 0, 0.15]) k.box('plastic', q, 0.2, 0.29, 0.02, 0.6, 0.02, color);
  }, yaw);
}

/** A bicycle chained to whatever there was. */
export function bicycle(k: Kit, x: number, z: number, y: number, yaw: number, frame: number, lean = 0.1): void {
  k.move(x, y, z, () => {
    const R = 0.34;
    const wheelAt = (wx: number): void => {
      k.add('tyre', new THREE.TorusGeometry(R, 0.019, 10, 48).translate(wx, R, 0), 0x18181a);
      k.add('chrome', new THREE.TorusGeometry(R - 0.028, 0.011, 8, 48).translate(wx, R, 0), 0xb8bcc0);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        k.rod('chrome', [wx + Math.cos(a) * 0.02, R + Math.sin(a) * 0.02, i % 2 ? 0.03 : -0.03], [wx + Math.cos(a + 0.2) * (R - 0.03), R + Math.sin(a + 0.2) * (R - 0.03), 0], 0.0016, 0xc8ccd0, 4);
      }
      k.rod('chrome', [wx, R, -0.06], [wx, R, 0.06], 0.014, 0x888888);
      for (const s of [-1, 1]) void s;
      k.add('trim', new THREE.TorusGeometry(R + 0.04, 0.02, 6, 30, 2.1).rotateZ(0.6).scale(1, 1, 1.6).translate(wx, R, 0), 0x1a1a1c);
    };
    wheelAt(-0.53);
    wheelAt(0.53);
    const bb: V3 = [-0.06, 0.29, 0];
    const st: V3 = [-0.2, 0.82, 0];
    const ht: V3 = [0.36, 0.86, 0];
    const hb: V3 = [0.4, 0.68, 0];
    for (const [a, b, rr] of [[bb, st, 0.016], [st, ht, 0.015], [bb, hb, 0.019], [ht, hb, 0.019]] as const) k.rod('paint', a, b, rr, frame);
    for (const s of [-0.05, 0.05]) {
      k.rod('paint', [bb[0], bb[1], s * 0.5], [-0.53, R, s], 0.009, frame);
      k.rod('paint', [st[0], st[1] - 0.04, s * 0.3], [-0.53, R, s], 0.008, frame);
      k.rod('paint', [hb[0], hb[1], s], [0.53, R, s], 0.012, frame);
    }
    k.rod('chrome', st, [-0.23, 0.95, 0], 0.012, 0xb8bcc0);
    k.box('trim', -0.25, 0.95, 0, 0.26, 0.06, 0.14, 0x141414, 0.028);
    k.rod('chrome', ht, [0.36, 0.97, 0], 0.013, 0xb8bcc0);
    k.rod('trim', [0.4, 0.98, -0.28], [0.4, 0.98, 0.28], 0.012, 0x222222);
    for (const s of [-0.24, 0.24]) k.rod('tyre', [0.4, 0.98, s - 0.05], [0.36, 0.98, s + 0.05], 0.018, 0x111111);
    k.move(bb[0], bb[1], 0.05, () => {
      k.add('chrome', new THREE.TorusGeometry(0.095, 0.007, 6, 32), 0x777777);
      for (let i = 0; i < 5; i++) k.rod('chrome', [0, 0, 0], [Math.cos(i * 1.257) * 0.09, Math.sin(i * 1.257) * 0.09, 0], 0.007, 0x888888, 5);
      k.rod('chrome', [0, 0, 0.01], [0.12, -0.12, 0.03], 0.01, 0x888888);
      k.box('trim', 0.12, -0.13, 0.07, 0.1, 0.02, 0.08, 0x111111);
    });
    k.rod('trim', [bb[0], bb[1] + 0.09, 0.05], [-0.53, R + 0.035, 0.05], 0.004, 0x1a1a1a, 5);
    k.rod('trim', [bb[0], bb[1] - 0.09, 0.05], [-0.53, R - 0.035, 0.05], 0.004, 0x1a1a1a, 5);
    k.add('trim', new THREE.TorusGeometry(0.13, 0.014, 8, 26).rotateY(0.7).translate(0.05, 0.55, 0.06), 0x2a4a8a);
    k.box('emberRed', -0.33, 0.8, 0, 0.03, 0.04, 0.04, 0xff2020, 0.01);
  }, yaw, lean);
}

/** Coffee on a table out of doors, its handle at `turn`, `left` (0..1) of it still in the cup. */
function cup(k: Kit, x: number, y: number, z: number, turn: number, left: number): void {
  const lathe = (m: string, p: readonly (readonly [number, number])[], c: number, n = 16): void => k.add(m, new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), n), c);
  k.move(x, y, z, () => {
    lathe('porcelain', [[0, 0.004], [0.034, 0.003], [0.062, 0.012], [0.064, 0.014], [0.034, 0.007], [0, 0.007]], 0xffffff);
    lathe('porcelain', [[0.018, 0.008], [0.022, 0.012], [0.034, 0.03], [0.04, 0.062], [0.037, 0.062], [0.03, 0.03], [0, 0.016]], 0xffffff);
    k.add('porcelain', new THREE.TorusGeometry(0.014, 0.0035, 5, 9).translate(0.049, 0.043, 0), 0xffffff);
    const top = 0.02 + 0.036 * left;
    const r = 0.028 + 0.0085 * left;
    k.add('trim', new THREE.CircleGeometry(r, 14).rotateX(-Math.PI / 2).translate(0, top, 0), 0x8a5228);
    // A leaf of milk: three pairs of blades and a stalk.
    for (let i = 0; i < 3; i++) for (const e of [-1, 1]) {
      const [u, w] = [(-0.016 + i * 0.011) * (r / 0.036), (0.017 - i * 0.004) * (r / 0.036) * e];
      k.poly('trim', e > 0 ? [[u, top + 0.001, 0], [u - 0.006, top + 0.001, w], [u + 0.008, top + 0.001, 0]] : [[u, top + 0.001, 0], [u + 0.008, top + 0.001, 0], [u - 0.006, top + 0.001, w]], 0xf2dcae);
    }
    k.move(-0.012, 0.014, 0.046, () => {
      k.box('chrome', 0, 0, 0, 0.07, 0.003, 0.006, 0xb0b4b8);
      k.add('chrome', new THREE.SphereGeometry(0.01, 8, 5).scale(1.4, 0.3, 1).translate(0.042, 0.002, 0), 0xb0b4b8);
    }, 0.25);
  }, turn);
}

export function cafeSet(k: Kit, x: number, z: number, y: number, yaw: number, r: Rng): void {
  k.move(x, y, z, () => {
    k.tube('iron', 0, 0, 0, 0.22, 0.05, 0.04, 0x22262a, 24);
    k.tube('iron', 0, 0.04, 0, 0.025, 0.025, 0.68, 0x22262a);
    k.tube('marble', 0, 0.72, 0, 0.32, 0.32, 0.03, 0xe9e4da, 36);
    k.tube('chrome', 0, 0.715, 0, 0.328, 0.328, 0.02, 0x9a9da0, 36, true);
    // Step 614: one for each chair: saucer, cup with its handle, milk with a leaf drawn in it, a spoon.
    for (const [cx, cz, turn, left] of [[0.17, 0.05, 0.5, 0.8], [-0.17, -0.04, 3.4, 0.45]] as const) cup(k, cx, 0.75, cz, turn, left);
    k.tube('glassware', 0.02, 0.75, -0.17, 0.028, 0.034, 0.12, 0xd9e6ea, 12);
    k.tube('plastic', -0.04, 0.75, 0.16, 0.05, 0.06, 0.07, 0x9a3a22);
    posy(k, -0.04, 0.82, 0.16, [0xf2efe6, 0xe86a96], r);
    // The menu, folded to stand: what there is, and what it costs.
    for (const e of [1, -1]) k.move(0.14, 0.75, -0.17 + e * 0.026, () => {
      k.box('card', 0, 0, 0, 0.1, 0.15, 0.004, 0x22262a);
      k.box('card', 0, 0.122, 0.003, 0.05, 0.01, 0.002, 0xd8b050);
      for (let i = 0; i < 5; i++) {
        k.box('card', -0.012 - (i % 2) * 0.004, 0.022 + i * 0.018, 0.003, 0.052 - (i % 2) * 0.008, 0.005, 0.002, 0xe8e4d8);
        k.box('card', 0.034, 0.022 + i * 0.018, 0.003, 0.012, 0.005, 0.002, 0xe8e4d8);
      }
    }, e > 0 ? 0 : Math.PI, -0.17);
    for (const [s, turn] of CHAIRS)
      k.move(s * 0.56, 0, 0, () => {
        // Bentwood.
        k.tube('timber', 0, 0.44, 0, 0.2, 0.2, 0.03, 0x6a3f22, 22);
        k.add('timber', new THREE.TorusGeometry(0.2, 0.016, 6, 24).rotateX(Math.PI / 2).translate(0, 0.46, 0), 0x5a3218);
        for (const [a, b] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]] as const) k.rod('timber', [a, 0.45, b], [a * 1.4, 0, b * 1.4], 0.015, 0x5a3218);
        k.add('timber', new THREE.TorusGeometry(0.19, 0.016, 6, 20, Math.PI).translate(0, 0.7, 0.16), 0x5a3218);
        k.add('timber', new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI).translate(0, 0.68, 0.16), 0x5a3218);
        for (const q of [-0.19, 0.19]) k.rod('timber', [q, 0.45, 0.12], [q, 0.7, 0.16], 0.016, 0x5a3218);
        for (const q of [-0.11, 0.11]) k.rod('timber', [q, 0.45, 0.15], [q, 0.68, 0.16], 0.012, 0x5a3218);
      }, turn);
  }, yaw);
}

/** (`part`, step 540: only its frame, which is the same for all, or only what is chalked on it.) */
export function aBoard(k: Kit, x: number, z: number, y: number, yaw: number, face: string, part?: 'frame' | 'face'): void {
  k.move(x, y, z, () => {
    for (const s of [-1, 1])
      k.move(0, 0, s * 0.26, () => {
        if (part !== 'face') {
          for (const q of [-0.31, 0.31]) k.box('timber', q, 0, 0, 0.05, 1.06, 0.03, 0x5a3820, 0.008);
          for (const q of [0.12, 1.0]) k.box('timber', 0, q, 0, 0.62, 0.06, 0.03, 0x5a3820, 0.008);
          k.box('trim', 0, 0.16, 0, 0.58, 0.86, 0.012, 0x16181a);
        }
        if (part !== 'frame') k.add(face, new THREE.PlaneGeometry(0.57, 0.83).rotateY(s > 0 ? 0 : Math.PI).translate(0, 0.59, s * 0.009));
      }, 0, -s * 0.23);
  }, yaw);
}

export function bollard(k: Kit, x: number, z: number, y: number): void {
  const p: [number, number][] = [[0.12, 0], [0.12, 0.08], [0.095, 0.11], [0.085, 0.2], [0.075, 0.62], [0.09, 0.66], [0.09, 0.7], [0.07, 0.73], [0.075, 0.84], [0.1, 0.88], [0.1, 0.92], [0.06, 0.99], [0, 1.02]];
  k.add('iron', new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 28).translate(x, y, z), 0x141619);
  k.tube('paint', x, y + 0.66, z, 0.093, 0.093, 0.045, 0xe9e4d6, 28, true);
}

export function parkingPlate(k: Kit, x: number, z: number, y: number, face: string, yaw: number): void {
  k.rod('iron', [x, y, z], [x, y + 2.7, z], 0.038, 0x7d8184, 18);
  k.tube('iron', x, y, z, 0.07, 0.06, 0.06, 0x5d6164);
  k.tube('iron', x, y + 2.7, z, 0.042, 0.02, 0.04, 0x5d6164);
  k.move(x, y + 1.95, z, () => {
    k.box('plastic', 0, 0, 0.045, 0.36, 0.5, 0.008, 0xd8d8d4, 0.003);
    k.sheet(face, 0, 0.01, 0.051, 0.34, 0.48);
    for (const q of [0.1, 0.38]) k.add('chrome', new THREE.TorusGeometry(0.042, 0.006, 6, 24).rotateX(Math.PI / 2).translate(0, q, 0), 0xaaaaaa);
  }, yaw);
}

/** Bulbs on a sagging wire from wall to wall. */
export function festoon(k: Kit, a: V3, b: V3, sag: number, colors: readonly number[]): void {
  const n = 40;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
  });
  k.add('trim', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.009, 5), 0x111214);
  for (let i = 2; i < n - 1; i += 2) {
    const p = pts[i]!;
    k.tube('trim', p.x, p.y - 0.06, p.z, 0.016, 0.018, 0.06, 0x111214, 10);
    k.ball('festoon', p.x, p.y - 0.1, p.z, 0.042, colors[(i / 2) % colors.length]!, 1.2, 12);
  }
}

export function lampPost(k: Kit, x: number, z: number, y: number, yaw: number): void {
  k.move(x, y, z, () => {
    const p: [number, number][] = [[0.2, 0], [0.2, 0.1], [0.16, 0.14], [0.15, 0.5], [0.17, 0.54], [0.13, 0.62], [0.11, 1.0], [0.125, 1.04], [0.085, 1.12], [0.07, 2.4], [0.085, 2.44], [0.06, 2.5], [0.05, 4.4], [0.07, 4.45], [0.05, 4.52], [0.04, 4.7]];
    k.add('iron', new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 26), 0x15191b);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.rod('iron', [Math.cos(a) * 0.1, 0.64, Math.sin(a) * 0.1], [Math.cos(a) * 0.072, 2.36, Math.sin(a) * 0.072], 0.009, 0x15191b, 6);
    }
    k.rod('iron', [-0.4, 4.25, 0], [0.4, 4.25, 0], 0.014, 0x15191b);
    for (const s of [-0.4, 0.4]) k.ball('iron', s, 4.25, 0, 0.03, 0x15191b);
    // Four-sided lantern with a vented crown.
    k.add('iron', new THREE.CylinderGeometry(0.17, 0.09, 0.06, 4).rotateY(Math.PI / 4).translate(0, 4.74, 0), 0x15191b);
    k.add('lanternGlass', new THREE.CylinderGeometry(0.27, 0.15, 0.5, 4, 1, true).rotateY(Math.PI / 4).translate(0, 5.02, 0), 0xffffff);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      k.rod('iron', [Math.cos(a) * 0.15, 4.77, Math.sin(a) * 0.15], [Math.cos(a) * 0.27, 5.27, Math.sin(a) * 0.27], 0.012, 0x15191b);
    }
    k.ball('lamp', 0, 5.0, 0, 0.06, 0xffd9a0, 1.5);
    k.add('iron', new THREE.CylinderGeometry(0.08, 0.3, 0.2, 4).rotateY(Math.PI / 4).translate(0, 5.37, 0), 0x15191b);
    k.tube('iron', 0, 5.47, 0, 0.09, 0.07, 0.08, 0x15191b);
    k.ball('iron', 0, 5.6, 0, 0.045, 0x15191b, 1.5);
  }, yaw);
}

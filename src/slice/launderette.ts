import * as THREE from 'three';
import type { Kit } from './kit';
import { onWall } from './garment';
import { foldedPile } from './knits';
import { type Room, spots } from './taproom';
import { tools } from './trades';

/**
 * GFX-MAP, step 421: a launderette. Its machines were boxes with a coloured disc, and still. Now washing goes round behind the
 * glass of those that are on; there are dials and lamps, a bench with somebody on it, folded piles, shirts on a rail, and,
 * framed and lit, the one sock nobody came back for.
 */
const CLOTHES = [0xb8322c, 0x2f5a9a, 0xe9e4d8, 0xd8a83a, 0x3f7a4a, 0x7a4a8a, 0xd87a8a, 0x39424c] as const;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.7 + 0.18 * n.y + 0.22 * Math.max(0, n.z);

export function launderette(k: Kit, q: Room): void {
  const { m, w, back, r, box, pick } = tools(k, q);
  const add = (g: THREE.BufferGeometry, c: number, mat = 'shop'): void => k.add(mat, g, c, mat === 'shop' ? lit : undefined);
  const disc = (x: number, y: number, z: number, R: number, d: number, c: number, mat = 'shop'): void => add(new THREE.CircleGeometry(R, R < 0.05 ? 8 : k.lean ? 16 : 24).translate(x, y, z + d / 2), c, mat);
  /** A crumpled piece of cloth, flat to the glass. */
  const rag = (a: number, b: number, x: number, y: number, z: number, turn: number, c: number, mat = 'shop'): void => {
    const at = Array.from({ length: 9 }, (_, i) => { const t = (i * Math.PI * 2) / 9; const s = 0.8 + r.next() * 0.35; return new THREE.Vector2(Math.cos(t) * a * s, Math.sin(t) * b * s); });
    add(new THREE.ShapeGeometry(new THREE.Shape(at)).rotateZ(turn).translate(x, y, z), c, mat);
    // A fold in it.
    add(new THREE.ShapeGeometry(new THREE.Shape(at.slice(0, 5))).scale(0.8, 0.45, 1).rotateZ(turn + 0.3).translate(x, y, z + 0.002), new THREE.Color(c).multiplyScalar(0.72).getHex(), mat);
  };

  const machine = (x: number, y: number, W: number, dry: boolean): void => {
    const z = back + 0.66;
    const H = 0.86;
    box(x, y, back + 0.34, W, H, 0.62, dry ? 0xd9d4c4 : 0xe4e8ea);
    const [cy, R] = [y + 0.4, dry ? 0.25 : 0.2];
    // The drum: dark, pierced, with whatever is in it; on, or done and in a heap at the bottom.
    disc(x, cy, z - 0.003, R, 0.012, 0x33383c);
    k.fine(() => { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; disc(x + Math.cos(a) * R * 0.72, cy + Math.sin(a) * R * 0.72, z + 0.005, 0.012, 0.004, 0x15181a); } });
    const on = r.next() < 0.6;
    const load = [pick(CLOTHES), pick(CLOTHES), pick(CLOTHES), 0xe9e4d8];
    if (on)
      k.turning(x, cy, () => {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257 + r.next() * 0.5;
          const [s, t] = [R * (0.3 + r.next() * 0.16), R * (0.42 + r.next() * 0.12)];
          rag(s, s * 0.66, x + Math.cos(a) * t, cy + Math.sin(a) * t, z + 0.01 + i * 0.004, a + 0.7, load[i % 4]!, 'turn');
        }
      }, dry);
    else if (r.next() < 0.6) for (let i = 0; i < 4; i++) rag(R * 0.34, R * 0.2, x + (i - 1.5) * R * 0.32, cy - R * 0.62 + (i % 2) * R * 0.16, z + 0.01 + i * 0.004, 0, load[i]!);
    // Suds against the glass.
    if (on && !dry) k.fine(() => { for (let i = 0; i < 7; i++) disc(x + (i - 3) * 0.045, cy - R * 0.72 + Math.abs(i - 3) * 0.018, z + 0.034, 0.03, 0, 0xdfe9ee); });
    k.add('glassware', new THREE.CircleGeometry(R * 0.98, 18).translate(x, cy, z + 0.045), 0xffffff);
    add(new THREE.TorusGeometry(R + 0.012, 0.024, 4, k.lean ? 16 : 28).translate(x, cy, z + 0.022), dry ? 0x8a8478 : 0xaab0b4);
    box(x + R + 0.02, cy - 0.04, z + 0.03, 0.035, 0.08, 0.04, 0x5a6064);
    // Over the door: a dial, a slot for coins, a lamp.
    box(x, y + 0.7, z - 0.005, W - 0.06, 0.13, 0.012, dry ? 0x6a5a4a : 0x2f5a78);
    k.fine(() => {
      disc(x - W * 0.3, y + 0.765, z + 0.012, 0.036, 0.022, 0xe9e6dc);
      box(x - W * 0.3, y + 0.765, z + 0.024, 0.008, 0.03, 0.004, 0x2a2a2c);
      box(x + W * 0.06, y + 0.735, z + 0.004, 0.09, 0.06, 0.012, 0xaab0b4);
      box(x + W * 0.06, y + 0.76, z + 0.011, 0.035, 0.006, 0.004, 0x17181a);
    });
    k.box('bulb', x + W * 0.32, y + 0.752, z + 0.004, 0.026, 0.026, 0.01, on ? 0x6af08a : 0x7a2a22);
  };

  const W = 0.72;
  const n = Math.max(1, Math.floor((w - 0.5) / W));
  if (q.depth < 1.75) {
    // No room for one before the other: a row of dryers in the wall, and the pavement.
    if (q.depth > 1.3) for (let i = 0; i < Math.min(n, Math.floor((w - 0.1) / W)); i++) if (back + 0.76 < -0.9) for (const y of [0.1, 0.98]) machine(m + (i - (n - 1) / 2) * W, y, W - 0.03, y > 0.5);
    return;
  }
  const frame = n > 3 ? (q.look % 2 ? 1 : n - 2) : -1;
  for (let i = 0; i < n; i++) {
    const x = m + (i - (n - 1) / 2) * W;
    machine(x, 0.1, W - 0.03, false);
    if (i !== frame) { machine(x, 0.98, W - 0.03, true); continue; }
    // The sock, in state.
    box(x, 1.12, back + 0.03, 0.52, 0.72, 0.03, 0xb8923e);
    box(x, 1.16, back + 0.045, 0.44, 0.64, 0.008, 0x1c2f5a);
    const sock = new THREE.Shape([[-0.045, 0.2], [0.05, 0.2], [0.05, -0.03], [0.13, -0.1], [0.12, -0.17], [0.05, -0.18], [-0.05, -0.09]].map(([a, b]) => new THREE.Vector2(a, b)));
    add(new THREE.ShapeGeometry(sock).translate(x - 0.03, 1.48, back + 0.052), 0xe9e0c8);
    for (let j = 0; j < 3; j++) box(x - 0.027, 1.625 - j * 0.045, back + 0.053, 0.094, 0.018, 0.003, 0xb8322c);
    k.tube('shop', x, 1.98, back + 0.12, 0.02, 0.02, 0.02, 0xb8923e, 8);
    k.rod('shop', [x, 1.94, back + 0.03], [x, 1.99, back + 0.12], 0.008, 0xb8923e, 5);
    k.rod('bulb', [x - 0.14, 1.965, back + 0.13], [x + 0.14, 1.965, back + 0.13], 0.013, 0xffe2b0, 6);
    // On the machine under it, somebody's pile.
    for (let j = 0; j < 4; j++) box(x - 0.05, 0.96 + j * 0.035, back + 0.4, 0.3, 0.033, 0.24, pick(CLOTHES));
  }
  box(m, 1.86, back + 0.34, Math.min(w - 0.1, n * W), 0.04, 0.64, 0xc8ccc8);
  // A bench down the middle, clear of the way to it from the door, with somebody on it.
  if (q.depth > 3 && w > 3) {
    const z = Math.min(-1.55, back + 2.05);
    const L = Math.min(2.6, w - 1.7);
    const x = m > (q.d0 + q.d1) / 2 ? q.x1 - 0.35 - L / 2 : q.x0 + 0.35 + L / 2;
    for (let j = 0; j < 3; j++) box(x, 0.43, z - 0.15 + j * 0.15, L, 0.035, 0.12, 0xb98a54);
    for (const e of [-1, 1]) { box(x + e * (L / 2 - 0.2), 0, z, 0.05, 0.43, 0.34, 0x3a4044); }
    k.somebody(x - L * 0.22, 0.02, z + 0.02, Math.PI, pick([0x6a7a8a, 0x8a3a2f, 0x556a4a]), 0, true);
    basket(k, x + L * 0.28, 0.465, z, pick([0x3a6ab0, 0xe9e6dc, 0xc85a4a]), r, pick);
  }
  // In the window: a table of folded things, or a rail of shirts, and a basket on the floor.
  spots(q, 1.55, 0.7).forEach((x, i) => {
    const z = -0.5;
    if ((i + q.look) % 2) {
      for (const e of [-0.6, 0.6]) { k.rod('shop', [x + e, 0.06, z], [x + e, 1.62, z], 0.014, 0xb8bcc0, 6); box(x + e, 0.02, z, 0.04, 0.03, 0.46, 0xb8bcc0); }
      k.rod('shop', [x - 0.6, 1.62, z], [x + 0.6, 1.62, z], 0.014, 0xb8bcc0, 6);
      for (let j = 0; j < 6; j++) k.move(x - 0.45 + j * 0.18, 1.6, z, () => shirt(k, pick(CLOTHES)), 1.15 + (r.next() - 0.5) * 0.3);
      return;
    }
    box(x, 0.8, z, 1.3, 0.035, 0.56, 0xe9e6dc);
    for (const a of [-0.58, 0.58]) for (const b of [-0.22, 0.22]) k.rod('shop', [x + a, 0.02, z + b], [x + a, 0.8, z + b], 0.016, 0x8a9094, 6);
    for (let j = 0; j < 3; j++) { const h = 3 + r.int(4); foldedPile(k, q.shade, x - 0.42 + j * 0.34, 0.835, z + 0.03, 0.27, 0.038, 0.3, Array.from({ length: h }, () => { r.next(); return pick(CLOTHES); }), j + i * 5); }
    basket(k, x + 0.1, 0.02, z, pick([0x3a6ab0, 0xe9e6dc, 0xc85a4a]), r, pick);
  });
}

function basket(k: Kit, x: number, y: number, z: number, c: number, r: { next(): number }, pick: (l: readonly number[]) => number): void {
  const g = new THREE.CylinderGeometry(0.33, 0.26, 0.27, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 0.74);
  k.add('shop', g.translate(x, y + 0.135, z), c, lit);
  k.box('shop', x, y, z, 0.36, 0.01, 0.26, c);
  k.fine(() => {
    for (let j = 0; j < 2; j++) for (const s of [-1, 1]) k.box('shop', x, y + 0.08 + j * 0.07, z + s * (0.147 + j * 0.013), 0.3, 0.022, 0.004, 0x2a3036);
  });
  k.box('shop', x, y + 0.262, z + 0.172, 0.49, 0.02, 0.02, c);
  k.box('shop', x, y + 0.262, z - 0.172, 0.49, 0.02, 0.02, c);
  for (let i = 0; i < 5; i++) k.add('shop', new THREE.SphereGeometry(1, 7, 5).scale(0.11, 0.07, 0.09).translate(x + (i - 2) * 0.07, y + 0.25 + r.next() * 0.04, z + (r.next() - 0.5) * 0.1), pick(CLOTHES), lit);
}

/** A shirt on a hanger, hung from the origin, seen from +z. */
function shirt(k: Kit, c: number): void {
  // Step 590: on a hanger, its hook over the rail.
  k.rod('shop', [0, 0.034, 0], [0, -0.05, 0], 0.006, 0xc4c8cc, 4);
  for (const e of [-1, 1]) k.rod('shop', [0, -0.045, 0], [e * 0.17, -0.105, 0], 0.007, 0xb08a5a, 4);
  onWall(k, lit, 0, -0.075, 0, c, c % 7);
  k.fine(() => {
    // Where it buttons.
    const at = (x: number, y: number): readonly [number, number, number] => [x, y, 0.0335 - 0.3 * Math.abs(x)];
    for (const x of [-0.016, 0.016]) k.poly('shop', [at(x - 0.0025, -0.72), at(x + 0.0025, -0.72), at(x + 0.0025, -0.15), at(x - 0.0025, -0.15)], new THREE.Color(c).multiplyScalar(0.62).getHex());
    for (let i = 0; i < 5; i++) k.box('shop', 0, -0.23 - i * 0.11, 0.035, 0.014, 0.014, 0.004, 0xf4f1e8);
  });
}

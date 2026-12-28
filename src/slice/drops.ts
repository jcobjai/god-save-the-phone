import * as THREE from 'three';
import type { Kit } from './kit';

/** GFX-MAP, step 389: what has just been delivered and not yet taken in (`deliveries` in `src/map/tables.ts` says where). As the stands: the street at -z, the wall at +z. */
export const KEGS = [[-0.36, 0], [0.06, 0], [-0.36, 1]] as const;
export const CRATES = { blue: 0x2a5c9a, green: 0x3f7a4a, grey: 0x7b8084, red: 0x9c2f2a } as const;

function keg(k: Kit, x: number, y: number, z: number, band: number): void {
  k.tube('lead', x, y, z, 0.17, 0.185, 0.05, 0x9a9ea2, 18, true);
  k.tube('lead', x, y + 0.05, z, 0.185, 0.195, 0.05, 0xbabdc0, 18);
  k.tube('lead', x, y + 0.1, z, 0.195, 0.195, 0.33, 0xb2b5b8, 18);
  for (const h of [0.17, 0.34]) k.add('lead', new THREE.TorusGeometry(0.196, 0.011, 6, 18).rotateX(Math.PI / 2).translate(x, y + h, z), 0xc4c8cb);
  k.tube('paint', x, y + 0.215, z, 0.1975, 0.1975, 0.09, band, 18, true);
  k.tube('lead', x, y + 0.43, z, 0.195, 0.15, 0.04, 0xb2b5b8, 18);
  // The rim one lifts it by, and the valve down in it.
  k.tube('lead', x, y + 0.45, z, 0.18, 0.18, 0.08, 0x8e9296, 18, true);
  k.add('lead', new THREE.TorusGeometry(0.18, 0.01, 6, 18).rotateX(Math.PI / 2).translate(x, y + 0.53, z), 0xc4c8cb);
  k.fine(() => k.tube('brass', x, y + 0.47, z, 0.035, 0.03, 0.035, 0xc49a4a, 10));
}

function kegs(k: Kit): void {
  KEGS.forEach(([x, up], i) => keg(k, x, up * 0.545, 0.03, [0x8c1c22, 0x1f4a37, 0x8c1c22][i]!));
  // The sack truck, stood on its toe against nothing much.
  k.move(0.5, 0, 0.12, () => {
    for (const s of [-0.14, 0.14]) {
      k.rod('iron', [s, 0.06, 0], [s, 1.12, 0], 0.014, 0xa3222a, 6);
      k.rod('iron', [s, 1.12, 0], [s, 1.2, 0.09], 0.014, 0xa3222a, 6);
      k.add('tyre', new THREE.TorusGeometry(0.085, 0.032, 8, 16).rotateY(Math.PI / 2).translate(s * 1.25, 0.117, 0.07), 0x17181a);
      k.add('iron', new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12).rotateZ(Math.PI / 2).translate(s * 1.25, 0.117, 0.07), 0xc9c4b4);
    }
    for (const y of [0.34, 0.62, 0.9]) k.rod('iron', [-0.14, y, 0], [0.14, y, 0], 0.011, 0xa3222a, 6);
    k.rod('iron', [-0.18, 0.117, 0.07], [0.18, 0.117, 0.07], 0.01, 0x2b2d30, 6);
    k.box('iron', 0, 0.02, -0.11, 0.3, 0.012, 0.22, 0x8a8e92);
  });
}

/** A plastic crate, slatted: `w` by `h` by `d`, its foot at (x, y, z). */
function crate(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, color: number, turn: number): void {
  k.move(x, y, z, () => {
    // What is in it, dark between the slats.
    k.box('plastic', 0, 0.005, 0, w * 0.93, h * 0.86, d * 0.93, color, 0, () => 0.22);
    for (const s of [-1, 1]) {
      for (const [q, t] of [[0, 0.24], [0.4, 0.16], [0.74, 0.26]] as const) {
        k.box('plastic', 0, h * q, (s * (d - 0.018)) / 2, w, h * t, 0.018, color);
        k.box('plastic', (s * (w - 0.018)) / 2, h * q, 0, 0.018, h * t, d - 0.036, color, 0, () => 0.86);
      }
      for (const e of [-1, 1]) k.box('plastic', (e * (w - 0.04)) / 2, 0, (s * (d - 0.04)) / 2, 0.042, h, 0.042, color);
    }
  }, turn);
}

function crates(k: Kit): void {
  const { blue, green, grey } = CRATES;
  // Bread, in trays, higher than they ought to be; milk; something in a box.
  for (let i = 0; i < 6; i++) {
    const turn = [0.02, -0.03, 0.01, 0.05, -0.02, 0.04][i]!;
    crate(k, -0.28, i * 0.165, 0, 0.66, 0.16, 0.46, i === 3 ? grey : blue, turn);
    if (i !== 5) continue;
    for (let a = 0; a < 5; a++) for (const b of [-0.1, 0.1]) k.add('sack', new THREE.SphereGeometry(0.075, 10, 6).scale(0.74, 0.6, 1.3).translate(-0.28 - 0.24 + a * 0.12, i * 0.165 + 0.16, b), 0x94591f, (p) => 0.75 + p.y * 0.1 + 0.12 * ((a * 7 + (b > 0 ? 3 : 0)) % 3));
  }
  for (let i = 0; i < 3; i++) {
    crate(k, 0.3, i * 0.285, 0.05, 0.34, 0.28, 0.34, green, [0.06, -0.05, 0.12][i]!);
    if (i === 2) for (const a of [-0.1, 0, 0.1]) for (const b of [-0.1, 0, 0.1]) {
      k.tube('gloss', 0.3 + a, i * 0.285 + 0.02, 0.05 + b, 0.043, 0.043, 0.2, 0xe8e8e2, 8);
      k.tube('gloss', 0.3 + a, i * 0.285 + 0.22, 0.05 + b, 0.043, 0.02, 0.05, 0xe8e8e2, 8);
      k.tube('gloss', 0.3 + a, i * 0.285 + 0.27, 0.05 + b, 0.022, 0.022, 0.02, 0x2f6ab0, 8);
    }
  }
  k.move(0.58, 0, 0.02, () => {
    k.box('card', 0, 0, 0, 0.17, 0.3, 0.3, 0xa9834f);
    k.fine(() => k.box('card', 0, 0.3, 0, 0.05, 0.002, 0.3, 0xcbb07a));
  }, 0.1);
}

export const DROP_MODELS: Record<string, (k: Kit) => void> = { drop_kegs: kegs, drop_crates: crates };

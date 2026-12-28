import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 286: three small buildings that stand on their own, each fitted to its outline on the map: the paper kiosk on
 * Little Argyll Street, the green tea hut off Regent Street and the gardener's shed in Golden Square. The frame is the middle
 * of the outline: x along it (`L`), z across (`W`), y = 0 the road.
 */
type V3 = [number, number, number];
type SignMaker = (text: string, board: number, ink: number, serif: boolean) => string;

const GREEN = 0x1f4a3a;
const GREEN_LIGHT = 0x2b5f4b;
/** Of painted boards: the timber's own picture darkens what is on it. */
const GREEN_BOARD = 0x4a9a7c;
const CREAM = 0xf0e6cc;
const LEAD = 0x5e646a;
const GILT = 0xe2b64e;
const OAK = 0x6d5136;
const COVERS = [0xc8402e, 0xe9c23a, 0x2f7fb0, 0xf2ede0, 0x3a8a5c, 0xd86a9a, 0x24303c, 0xe08a30] as const;

/** Both long sides: `build(1)` faces +z, and `build(-1)` the other way, in a frame whose z = 0 is `out` m from the middle. */
function each(k: Kit, out: number, build: (s: 1 | -1) => void): void {
  for (const s of [1, -1] as const) k.move(0, 0, s * out, () => build(s), s > 0 ? 0 : Math.PI);
}

/** A pitched roof, ridge along x; `hip` m of the ridge gone at each end (0: gables, closed in `end`). */
function pitched(k: Kit, mat: string, color: number, L: number, W: number, y0: number, y1: number, hip: number, end: string, endColor: number): void {
  const [x, z, r] = [L / 2, W / 2, L / 2 - hip];
  for (const s of [1, -1]) {
    const face: V3[] = [[-x * s, y0, z * s], [x * s, y0, z * s], [r * s, y1, 0], [-r * s, y1, 0]];
    k.poly(mat, face, color);
    k.poly(hip ? mat : end, [[x * s, y0, z * s], [x * s, y0, -z * s], [r * s, y1, 0]], hip ? color : endColor);
    // Its underside, for who looks up.
    k.poly('timber', [...face].reverse().map((p): V3 => [p[0], p[1] - 0.03, p[2]]), 0x3a2c20);
  }
  k.box(mat, 0, y1 - 0.03, 0, r * 2, 0.07, 0.12, color);
}

/** Upright boards on the face z = 0 between x0 and x1. */
function boards(k: Kit, x0: number, x1: number, y0: number, y1: number, color: number): void {
  k.box('timber', (x0 + x1) / 2, y0, -0.04, x1 - x0, y1 - y0, 0.08, color);
  k.fine(() => {
    for (let x = x0 + 0.16; x < x1 - 0.05; x += 0.16) k.box('timber', x, y0, 0.004, 0.022, y1 - y0, 0.014, color);
  });
}

/** A striped blind from (y, 0) out `d` m and down `fall`. */
function blind(k: Kit, w: number, y: number, d: number, fall: number, color: number): void {
  const n = Math.round(w / 0.22);
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n - 0.5) * w, ((i + 1) / n - 0.5) * w];
    const c = i % 2 ? CREAM : color;
    k.poly('canvas', [[a, y - fall, d], [b, y - fall, d], [b, y, 0], [a, y, 0]], c);
    k.poly('canvas', [[a, y - fall - 0.13, d], [b, y - fall - 0.13, d], [b, y - fall, d], [a, y - fall, d]], c);
  }
}

/** Papers and magazines in a sloping rack, `w` wide, its foot at y. */
function rack(k: Kit, w: number, y: number, seed: number): void {
  const n = Math.floor(w / 0.25);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w;
    const c = COVERS[Math.floor(hash01(i, seed) * COVERS.length)]!;
    k.move(x, y, 0.05, () => {
      k.box('shop', 0, 0, 0, 0.21, 0.29, 0.02, c);
      k.fine(() => {
        k.box('shop', 0, 0.215, 0.011, 0.17, 0.045, 0.004, c === 0xf2ede0 ? 0x24303c : 0xf4efe2);
        k.box('shop', (hash01(i, seed + 1) - 0.5) * 0.06, 0.05, 0.011, 0.11, 0.13, 0.004, COVERS[Math.floor(hash01(i, seed + 2) * COVERS.length)]!);
      });
    }, 0, -0.22);
  }
  k.box('paint', 0, y - 0.03, 0.09, w, 0.06, 0.02, GREEN_LIGHT);
}

export const KIOSK = { name: "YESTERDAY'S NEWS", high: 2.6 };

/** The paper kiosk: open on both sides, its papers under the counter, its lamps on. */
export function kiosk(k: Kit, sign: SignMaker, L: number, W: number): void {
  k.lean = true;
  const H = KIOSK.high;
  const [cy, top] = [1, 2.08];
  k.box('granite', 0, 0, 0, L, 0.24, W, 0xa9a49a);
  for (const x of [-1, 1]) {
    k.move(x * (L / 2 - 0.05), 0, 0, () => {
      k.box('paint', 0, 0.24, 0, 0.08, H - 0.24, W - 0.1, GREEN);
      // A panel below and a bill in a frame over it.
      k.box('paint', x * 0.045, 0.36, 0, 0.02, 0.62, W - 0.4, GREEN_LIGHT);
      k.box('paint', x * 0.045, 1.1, 0, 0.03, 1.2, W - 0.34, 0x16181a);
      k.box('card', x * 0.062, 1.15, 0, 0.006, 1.1, W - 0.44, x > 0 ? 0xe9c23a : 0xc8402e);
      for (const [i, [y, h]] of ([[1.95, 0.16], [1.75, 0.1], [1.3, 0.34]] as const).entries()) k.box('card', x * 0.067, y, 0, 0.004, h, (W - 0.6) * (i === 1 ? 0.7 : 1), x > 0 ? 0x24303c : CREAM);
    });
    for (const z of [-1, 1]) k.box('paint', x * (L / 2 - 0.06), 0.24, z * (W / 2 - 0.06), 0.12, H - 0.24, 0.12, GREEN);
  }
  // Down the middle a wall of shelves, lit, with what is on them on both sides.
  k.box('shop', 0, cy - 0.05, 0, L - 0.2, H - cy, 0.04, 0xe8dcc0);
  const w = L - 0.26;
  each(k, 0.02, (s) => {
    for (let row = 0; row < 3; row++) {
      const y = cy + 0.08 + row * 0.36;
      k.box('timber', 0, y - 0.03, 0.09, w, 0.025, 0.18, OAK);
      for (let i = 0; i < 13; i++) {
        const q = hash01(i * 3 + row, s + 7);
        k.box('shop', ((i + 0.5) / 13 - 0.5) * w, y, 0.09, 0.09 + q * 0.06, 0.12 + q * 0.14, 0.1, COVERS[Math.floor(hash01(i, row * 5 + s) * COVERS.length)]!);
      }
    }
  });
  each(k, W / 2, (s) => {
    k.box('paint', 0, 0.24, -0.07, w, cy - 0.24, 0.06, GREEN);
    rack(k, w - 0.1, 0.32, s + 20);
    rack(k, w - 0.1, 0.66, s + 40);
    k.box('timber', 0, cy, -0.12, w + 0.06, 0.045, 0.34, OAK, 0.01);
    // On the counter: sweets, and today's pile.
    for (let i = 0; i < 6; i++) k.box('shop', -w / 2 + 0.2 + i * 0.17, cy + 0.045, -0.14, 0.13, 0.07, 0.18, COVERS[(i * 3 + (s > 0 ? 0 : 1)) % COVERS.length]!);
    k.box('shop', w / 2 - 0.3, cy + 0.045, -0.12, 0.36, 0.13, 0.26, 0xf2ede0);
    // The shutter, rolled up; the lamps under it; the name.
    k.box('iron', 0, top - 0.07, -0.1, w, 0.14, 0.14, 0x6a6f72);
    for (const x of [-w / 4, w / 4]) k.ball('bulb', x, top - 0.12, -0.24, 0.055, 0xffe2b0, 1, 8);
    k.box('paint', 0, top, -0.05, L, H - top, 0.1, GREEN);
    k.sheet(sign(KIOSK.name, GREEN, GILT, true), 0, top + 0.14, 0.006, L - 0.2, (L - 0.2) / 9);
    blind(k, L - 0.1, top + 0.02, 0.4, 0.16, GREEN);
  });
  k.box('paint', 0, H - 0.04, 0, L + 0.14, 0.09, W + 0.14, CREAM);
  pitched(k, 'lead', LEAD, L + 0.1, W + 0.1, H + 0.05, H + 0.5, W / 2, 'lead', LEAD);
  for (const x of [-1, 1]) {
    k.tube('brass', x * (L / 2 - W / 2), H + 0.48, 0, 0.03, 0.02, 0.14, GILT, 8);
    k.ball('brass', x * (L / 2 - W / 2), H + 0.66, 0, 0.055, GILT, 1, 8);
  }
}

export const TEA_HUT = { name: 'TEA BY APPOINTMENT', eaves: 2.45, ridge: 3.35 };

/** A small window of `n` panes across in a white frame, its foot at y on the face z = 0. */
function light(k: Kit, x: number, y: number, w: number, h: number, n: number): void {
  k.sheet('roomLit', x, y, 0.006, w, h, 0xffdca8);
  k.sheet('glass', x, y, 0.02, w, h);
  for (const [dx, dy, bw, bh] of [[0, -0.05, w + 0.12, 0.06], [0, h, w + 0.12, 0.06], [-w / 2 - 0.03, 0, 0.06, h], [w / 2 + 0.03, 0, 0.06, h]] as const) k.box('paint', x + dx, y + dy, 0.025, bw, bh, 0.05, CREAM);
  for (let i = 1; i < n; i++) k.box('paint', x - w / 2 + (i * w) / n, y, 0.022, 0.025, h, 0.02, CREAM);
}

/** The green hut where the tea is: boarded, a row of small lights under the eaves, a hatch on both sides. */
export function teaHut(k: Kit, sign: SignMaker, L: number, W: number): void {
  k.lean = true;
  const { eaves, ridge } = TEA_HUT;
  k.box('brickRed', 0, 0, 0, L, 0.34, W, 0xb9a99a);
  const hatch = 1.5;
  const [cy, top] = [1.08, 1.86];
  // Inside: a back wall down the middle, the urn, the cups.
  k.box('shop', 0, 0.9, 0, hatch + 0.5, eaves - 0.95, 0.05, 0xe8dcc0);
  each(k, 0.03, (s) => {
    for (const y of [1.2, 1.5]) {
      k.box('timber', 0, y - 0.03, 0.09, hatch + 0.4, 0.025, 0.18, OAK);
      for (let i = 0; i < 9; i++) if (y > 1.3 || Math.abs(i - 6) > 1) k.tube('porcelain', -0.7 + i * 0.175, y, 0.09, 0.035, 0.045, 0.09, i % 3 === s + 1 ? 0x3a6a9a : 0xf4f0e6, 8);
    }
    k.tube('chrome', 0.35, 1.08, 0.4, 0.15, 0.15, 0.42, 0xc8ccd0, 14);
    k.tube('chrome', 0.35, 1.5, 0.4, 0.16, 0.05, 0.08, 0xc8ccd0, 14);
    k.rod('brass', [0.35, 1.16, 0.55], [0.35, 1.16, 0.62], 0.014, GILT, 6);
  });
  each(k, W / 2, () => {
    for (const s of [-1, 1]) {
      const [a, b] = [s * (hatch / 2), s * (L / 2)];
      boards(k, Math.min(a, b), Math.max(a, b), 0.34, eaves, GREEN_BOARD);
      light(k, s * (hatch / 2 + (L - hatch) / 4), 1.5, Math.min(0.8, (L - hatch) / 2 - 0.35), 0.5, 3);
      k.box('paint', s * (L / 2 - 0.05), 0.3, 0.02, 0.12, eaves - 0.3, 0.06, GREEN_LIGHT);
      k.box('paint', s * (hatch / 2 + 0.03), cy - 0.1, 0.02, 0.07, top - cy + 0.14, 0.06, CREAM);
    }
    boards(k, -hatch / 2, hatch / 2, 0.34, cy, GREEN_BOARD);
    boards(k, -hatch / 2, hatch / 2, top, eaves, GREEN_BOARD);
    k.box('timber', 0, cy, 0.02, hatch + 0.16, 0.05, 0.4, OAK, 0.01);
    k.box('paint', 0, 0.34, 0.012, L, 0.1, 0.05, GREEN_LIGHT);
    // The flap, up on two stays, and what is painted over it.
    k.move(0, top + 0.02, 0.02, () => k.box('paint', 0, 0, 0.35, hatch, 0.035, 0.7, GREEN_LIGHT), 0, -0.22);
    for (const s of [-1, 1]) k.rod('iron', [s * (hatch / 2 - 0.04), top - 0.42, 0.03], [s * (hatch / 2 - 0.04), top + 0.14, 0.62], 0.009, 0x22282a, 5);
    k.sheet(sign(TEA_HUT.name, GREEN, GILT, true), 0, eaves - 0.33, 0.04, 2.5, 0.27);
    k.ball('bulb', -0.3, top - 0.1, -0.35, 0.06, 0xffe2b0, 1, 8);
    for (const [i, x] of [-0.6, -0.46, 0.55].entries()) k.tube('porcelain', x, cy + 0.05, 0.05, 0.03, 0.04, 0.085, i ? 0xf4f0e6 : 0x3a6a9a, 8);
  });
  for (const s of [-1, 1])
    k.move(s * (L / 2), 0, 0, () => {
      boards(k, -W / 2, W / 2, 0.34, eaves, GREEN_BOARD);
      light(k, 0, 1.5, Math.min(1.5, W - 1), 0.5, 5);
      k.box('paint', 0, 0.34, 0.012, W, 0.1, 0.05, GREEN_LIGHT);
    }, s * (Math.PI / 2));
  k.box('paint', 0, eaves - 0.03, 0, L + 0.34, 0.08, W + 0.34, CREAM);
  pitched(k, 'terracotta', 0x8a5a48, L + 0.5, W + 0.5, eaves + 0.04, ridge, 0.9, 'terracotta', 0x8a5a48);
  // The vent on the ridge.
  k.box('paint', 0, ridge - 0.16, 0, 0.6, 0.42, 0.5, GREEN);
  k.fine(() => {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box('paint', 0, ridge - 0.04 + i * 0.07, s * 0.255, 0.48, 0.03, 0.03, CREAM);
  });
  k.move(0, 0, 0, () => pitched(k, 'lead', LEAD, 0.8, 0.7, ridge + 0.26, ridge + 0.5, 0.35, 'lead', LEAD));
  k.ball('brass', 0, ridge + 0.55, 0, 0.05, GILT, 1, 8);
}

export const SHED = { eaves: 2, ridge: 2.75 };

/** The gardener's shed: lapped boards, a tarred door with a padlock, and what would not go in it. */
export function shed(k: Kit, L: number, W: number): void {
  k.lean = true;
  const { eaves, ridge } = SHED;
  const wood = 0x9fb48c;
  const laps = (w: number): void => {
    k.box('timber', 0, 0.14, -0.05, w, eaves - 0.14, 0.06, wood);
    for (let y = 0.2; y < eaves - 0.05; y += 0.165) k.move(0, y, 0, () => k.box('timber', 0, 0, 0, w, 0.17, 0.022, wood), 0, 0.07);
    for (const s of [-1, 1]) k.box('timber', s * (w / 2 - 0.04), 0.14, 0.012, 0.09, eaves - 0.14, 0.05, 0x7d9070);
  };
  k.box('granite', 0, 0, 0, L, 0.2, W, 0x9a958a);
  each(k, W / 2, (s) => {
    laps(L);
    if (s > 0) {
      // The door, in two leaves.
      for (const x of [-0.42, 0.42]) {
        k.box('timber', x - 0.4, 0.2, 0.035, 0.8, 1.7, 0.05, 0x5f7556, 0.006);
        for (const y of [0.4, 1.5]) k.box('timber', x - 0.4, y, 0.065, 0.74, 0.11, 0.02, 0x7d9070);
        for (const y of [0.44, 1.54]) k.box('iron', x - 0.4 + Math.sign(x) * 0.22, y, 0.08, 0.34, 0.035, 0.01, 0x1c1e20);
      }
      k.box('iron', -0.4, 1.06, 0.075, 0.2, 0.05, 0.02, 0x1c1e20);
      k.box('brass', -0.4, 0.96, 0.095, 0.07, 0.08, 0.03, GILT, 0.01);
    }
    const x = s > 0 ? L / 2 - 0.85 : 0;
    k.sheet('room', x, 1.2, 0.03, 0.7, 0.5, 0x2a2c2a);
    k.sheet('glass', x, 1.2, 0.04, 0.7, 0.5);
    for (const [dx, dy, w, h] of [[0, 1.16, 0.82, 0.06], [0, 1.7, 0.82, 0.06], [-0.38, 1.16, 0.06, 0.6], [0.38, 1.16, 0.06, 0.6], [0, 1.16, 0.03, 0.6]] as const) k.box('timber', x + dx, dy, 0.045, w, h, 0.05, CREAM);
  });
  for (const s of [-1, 1]) k.move(s * (L / 2), 0, 0, () => laps(W), s * (Math.PI / 2));
  k.box('timber', 0, eaves - 0.02, 0, L + 0.06, 0.06, W + 0.06, 0x7d9070);
  pitched(k, 'lead', 0x4a4f4c, L + 0.24, W + 0.34, eaves + 0.03, ridge, 0, 'timber', wood);
  // Leaning on its end: a fork, a rake and a broom.
  k.move(L / 2 + 0.03, 0.14, 0, () => {
    for (const [i, z] of [-0.5, -0.15, 0.25].entries()) {
      k.rod('timber', [0.2, 0.05, z], [0.05, 1.5 + i * 0.08, z + 0.04], 0.014, 0x9a774c, 6);
      if (i < 2) {
        k.box('iron', 0.2, 0.02, z, 0.02, 0.03, 0.3, 0x3a3e40);
        for (let q = 0; q < 5; q++) k.box('iron', 0.2, -0.06, z - 0.13 + q * 0.065, 0.012, 0.1, 0.012, 0x3a3e40);
      } else k.box('timber', 0.2, -0.04, z, 0.05, 0.12, 0.3, 0x7a5a34);
    }
  });
}

/**
 * Character and moped tiles. A clothing tile wraps once round the body: front centre at x = 64, back at the edges,
 * top of the garment at the top. The glow channel says how a texel is coloured at run time:
 *   0 = multiplied by the garment tint, 0.5 = multiplied by the skin tone, 1 = drawn as painted.
 */
export type C = readonly [number, number, number];
export interface Paint {
  readonly N: number;
  rect(x: number, y: number, w: number, h: number, c: C, glow?: number): void;
  px(x: number, y: number, c: C, glow?: number): void;
  shade(x: number, y: number, w: number, h: number, k: number): void;
  noise(amount: number): void;
  text(s: string, x: number, y: number, w: number, h: number, sx: number, sy: number, c: C): void;
  rand(): number;
}

const hex = (h: number): C => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mul = (c: C, k: number): C => [c[0] * k, c[1] * k, c[2] * k];
const CLOTH = hex(0xf0eee8);
const FLESH = hex(0xf6f0ea);
const TINT = 0;
/** The Patrol's colours, as the sculpted officer's shader has them. */
const PATROL = { lime: hex(0xcfed59), teal: hex(0x278186), orange: hex(0xf99f38), tape: hex(0xe1e5e5) };
const SKIN = 0.5;
const OWN = 1;

/** Plain cloth with soft folds and darker sides. */
function cloth(t: Paint, base: C = CLOTH, mask = TINT): void {
  const { N } = t;
  t.rect(0, 0, N, N, base, mask);
  for (let x = 0; x < N; x++) t.shade(x, 0, 1, N, 0.86 + 0.14 * Math.abs(Math.cos((x / N) * Math.PI * 2)));
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(t.rand() * N);
    const y = Math.floor(t.rand() * N);
    const w = 4 + Math.floor(t.rand() * 12);
    t.shade(x, y, w, 1, 0.82);
    t.shade(x, y + 1, w, 1, 1.08);
  }
  t.noise(0.04);
}
/** Seam round the bottom hem. */
const hem = (t: Paint): void => {
  t.shade(0, 116, t.N, 12, 0.8);
  t.shade(0, 114, t.N, 1, 0.6);
};
/** Bare neck at the top of every torso. */
const neck = (t: Paint, h = 12, vDepth = 0): void => {
  t.rect(0, 0, t.N, h, FLESH, SKIN);
  for (let k = 0; k < vDepth; k++) t.rect(64 - Math.round((vDepth - k) * 0.55), h + k, Math.round((vDepth - k) * 1.1), 1, FLESH, SKIN);
  t.shade(0, h - 4, t.N, 4, 0.8);
};
const collar = (t: Paint, y: number, c: C, mask: number): void => t.rect(0, y, t.N, 5, c, mask);

/** A whole leg: thigh in the top half, shin below it, shoe in the bottom rows. */
function shoe(t: Paint, c: C): void {
  t.rect(0, 112, t.N, 16, c, OWN);
  t.rect(0, 124, t.N, 4, hex(0xd8d4c8), OWN);
  t.rect(52, 114, 24, 2, mul(c, 1.8), OWN);
}
const legFolds = (t: Paint): void => {
  for (const y of [60, 64, 68, 104]) t.shade(0, y, t.N, 1, 0.8);
};

export const FIGURE_TILES: Record<string, (t: Paint) => void> = {
  // --- wider wardrobe ---
  fig_overall: (t) => {
    cloth(t, hex(0xe6e2d6), OWN);
    t.rect(63, 12, 2, 116, hex(0x8f8b80), OWN);
    for (const x of [40, 78]) t.shade(x, 40, 16, 2, 0.6);
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(t.rand() * t.N);
      const y = Math.floor(t.rand() * t.N);
      const r = 1 + Math.floor(t.rand() * 5);
      t.rect(x, y, r, r, hex(0xb3201c), OWN);
      if (t.rand() < 0.4) t.rect(x + 1, y, 1, r + 4 + Math.floor(t.rand() * 10), hex(0x98160f), OWN);
    }
    neck(t, 10);
  },
  fig_overallleg: (t) => {
    cloth(t, hex(0xe0dccf), OWN);
    legFolds(t);
    for (let i = 0; i < 26; i++) t.rect(Math.floor(t.rand() * t.N), Math.floor(t.rand() * 108), 2 + Math.floor(t.rand() * 4), 2 + Math.floor(t.rand() * 6), hex(0xb3201c), OWN);
    shoe(t, hex(0x2a2a2c));
  },
  fig_hivis: (t) => {
    cloth(t, hex(0xf0742a), OWN);
    for (const y of [56, 84]) t.rect(0, y, t.N, 8, hex(0xe6e6de), OWN);
    for (const x of [36, 86]) t.rect(x, 12, 6, 44, hex(0xe6e6de), OWN);
    t.rect(62, 12, 4, 116, hex(0x3a2a1c), OWN);
    t.shade(0, 118, t.N, 10, 0.75);
    neck(t, 10);
    t.rect(0, 10, t.N, 5, hex(0x33405a), OWN);
  },
  fig_hivisleg: (t) => {
    cloth(t);
    legFolds(t);
    for (const y of [78, 92]) t.rect(0, y, t.N, 5, hex(0xd8d8d0), OWN);
    for (const x of [20, 92]) t.shade(x, 34, 18, 20, 0.85);
    shoe(t, hex(0xa9803c));
  },
  fig_thobe: (t) => {
    cloth(t);
    for (let x = 0; x < t.N; x += 11) t.shade(x, 50, 1, 78, 0.84);
    t.rect(62, 10, 4, 34, hex(0xdad6cc), TINT);
    for (const y of [16, 24, 32, 40]) t.rect(63, y, 2, 2, hex(0xb8a878), OWN);
    collar(t, 9, mul(CLOTH, 0.9), TINT);
    neck(t, 9);
  },
  fig_kurta: (t) => {
    cloth(t);
    t.rect(59, 10, 10, 44, hex(0xd9c48a), OWN);
    for (let y = 12; y < 54; y += 4) t.rect(61, y, 6, 1, hex(0x8a6a2a), OWN);
    t.rect(0, 118, t.N, 5, hex(0xd9c48a), OWN);
    neck(t, 9);
  },
  fig_hijab: (t) => {
    cloth(t);
    for (let k = 0; k < 9; k++) for (let x = 0; x < t.N; x++) t.shade(x, Math.floor(30 + k * 11 + 7 * Math.sin((x / t.N) * Math.PI * 2 + k)) % t.N, 1, 2, 0.8);
    t.shade(0, 0, t.N, 6, 0.85);
  },
  fig_tweed: (t) => {
    cloth(t);
    for (let y = 0; y < t.N; y += 2) for (let x = (y / 2) % 2; x < t.N; x += 2) t.shade(x, y, 1, 1, 0.78);
    for (let x = 0; x < t.N; x += 16) t.rect(x, 0, 1, t.N, hex(0xa9905c), TINT);
    for (let y = 0; y < t.N; y += 16) t.rect(0, y, t.N, 1, hex(0x7a6a4c), TINT);
  },
  fig_lycra: (t) => {
    cloth(t);
    for (const [y, c] of [[34, 0xf4f1e6], [42, 0x23304a], [50, 0xf0b440]] as const) t.rect(0, y, t.N, 7, hex(c), OWN);
    t.rect(63, 10, 2, 40, hex(0x2a2a2c), OWN);
    for (const x of [8, 104]) t.shade(x, 88, 16, 22, 0.82);
    neck(t, 9);
  },
  fig_windbreaker: (t) => {
    cloth(t);
    t.rect(0, 0, t.N, 46, hex(0xb9b7b0), TINT);
    t.rect(0, 46, t.N, 4, hex(0xf2f0e6), OWN);
    t.rect(63, 10, 2, 106, hex(0x333438), OWN);
    for (const x of [34, 80]) t.shade(x, 78, 14, 2, 0.6);
    hem(t);
    neck(t, 9);
  },
  fig_hardhat: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0xf0c02a), OWN);
    for (const x of [30, 62, 94]) t.shade(x, 0, 4, t.N, 1.12);
    t.shade(0, 100, t.N, 28, 0.82);
  },
  fig_bag: (t) => {
    cloth(t);
    t.rect(0, 0, t.N, 6, hex(0x2a2a2c), OWN);
    t.rect(0, 60, t.N, 8, hex(0xe9e6dc), OWN);
    for (const x of [0, 32, 64, 96]) t.shade(x, 0, 2, t.N, 0.6);
  },
  // --- torsos ---
  fig_hoodie: (t) => {
    cloth(t);
    t.rect(38, 72, 52, 1, hex(0x8a8a86), TINT); // pouch
    t.shade(36, 74, 56, 24, 0.86);
    t.shade(36, 98, 56, 2, 0.6);
    collar(t, 10, mul(CLOTH, 0.7), TINT);
    for (const x of [58, 69]) t.rect(x, 18, 2, 26, hex(0xf6f4ee), OWN);
    hem(t);
    neck(t, 10);
  },
  fig_denim: (t) => {
    cloth(t);
    t.rect(58, 8, 12, 106, hex(0xe9e7e0), OWN); // T-shirt
    t.shade(56, 8, 2, 106, 0.55);
    t.shade(70, 8, 2, 106, 0.55);
    for (const x of [36, 78]) {
      t.shade(x, 42, 16, 2, 0.6);
      t.shade(x, 46, 16, 18, 0.9);
      t.rect(x + 7, 48, 2, 2, hex(0xc9a04a), OWN);
    }
    t.shade(0, 36, t.N, 1, 0.65);
    collar(t, 10, mul(CLOTH, 0.85), TINT);
    hem(t);
    neck(t, 10, 8);
  },
  fig_suit: (t) => {
    cloth(t);
    for (let k = 0; k < 46; k++) t.rect(64 - Math.round((46 - k) * 0.36), 10 + k, Math.round((46 - k) * 0.72), 1, hex(0xf3f1ec), OWN); // shirt
    t.rect(61, 12, 6, 44, hex(0x8a1f2a), OWN); // tie
    t.rect(60, 12, 8, 5, hex(0x9c2a35), OWN);
    for (let k = 0; k < 46; k++) {
      t.shade(64 - Math.round((46 - k) * 0.36) - 5, 10 + k, 5, 1, 0.74);
      t.shade(64 + Math.round((46 - k) * 0.36), 10 + k, 5, 1, 0.74);
    }
    t.shade(63, 56, 2, 72, 0.5);
    t.rect(66, 64, 3, 3, hex(0x17181a), OWN);
    t.rect(84, 36, 9, 2, hex(0xf3f1ec), OWN); // pocket square
    for (const x of [34, 80]) t.shade(x, 86, 16, 2, 0.6);
    neck(t, 10);
  },
  fig_dress: (t) => {
    cloth(t);
    for (let y = 18; y < t.N; y += 10) for (let x = (y / 10) % 2 ? 2 : 8; x < t.N; x += 12) t.rect(x, y, 3, 3, hex(0xf7f3e8), OWN);
    t.rect(0, 54, t.N, 6, hex(0x2a2224), OWN); // belt
    t.rect(60, 53, 8, 8, hex(0xcaa64a), OWN);
    for (let x = 4; x < t.N; x += 9) t.shade(x, 62, 2, 66, 0.82);
    neck(t, 12, 12);
  },
  fig_coat: (t) => {
    cloth(t);
    t.shade(63, 30, 2, 98, 0.5);
    for (const y of [40, 54, 68]) for (const x of [54, 71]) t.rect(x, y, 3, 3, hex(0x1a1817), OWN);
    t.shade(0, 60, t.N, 5, 0.66); // belt
    for (const x of [30, 84]) t.shade(x, 78, 14, 3, 0.6);
    t.rect(34, 8, 60, 12, hex(0xb08a3a), OWN); // scarf
    t.rect(66, 18, 9, 22, hex(0xa37f33), OWN);
    for (let x = 36; x < 92; x += 8) t.rect(x, 8, 3, 12, hex(0x7a2f2f), OWN);
    t.shade(61, 90, 6, 38, 0.72);
    neck(t, 8);
  },
  fig_tshirt: (t) => {
    cloth(t);
    t.rect(46, 34, 36, 34, hex(0xf4f0e2), OWN); // print: a sun over waves
    t.rect(56, 38, 16, 12, hex(0xe8a43a), OWN);
    for (let k = 0; k < 3; k++) t.rect(48, 53 + k * 5, 32, 2, hex(0x2f6f9a), OWN);
    for (let k = 0; k < 60; k++) t.rect(30 + Math.round(k * 0.95), 12 + k, 4, 1, hex(0x1b1b1d), OWN); // camera strap
    t.rect(78, 70, 22, 14, hex(0x232428), OWN);
    t.rect(85, 73, 8, 8, hex(0x56616a), OWN);
    hem(t);
    neck(t, 12, 4);
  },
  fig_puffer: (t) => {
    cloth(t);
    for (let y = 16; y < 120; y += 14) {
      t.shade(0, y, t.N, 2, 0.5);
      t.shade(0, y + 2, t.N, 4, 1.12);
      t.shade(0, y + 9, t.N, 5, 0.86);
    }
    t.rect(63, 14, 2, 108, hex(0x2b2b2d), OWN);
    collar(t, 6, mul(CLOTH, 0.9), TINT);
    hem(t);
    neck(t, 6);
  },
  fig_blouse: (t) => {
    cloth(t);
    t.rect(50, 8, 28, 120, hex(0xf2ede2), OWN);
    for (let y = 20; y < 110; y += 12) t.rect(63, y, 2, 2, hex(0x9a917e), OWN);
    t.shade(47, 8, 3, 120, 0.62);
    t.shade(78, 8, 3, 120, 0.62);
    t.rect(30, 26, 3, 90, hex(0x2a2320), OWN); // bag strap
    neck(t, 12, 14);
  },
  // City Patrol: invented lime, teal and orange, laid out as the sculpted officer's (`src/people/shade.ts`, stuff 14, 24, 47).
  fig_patrol: (t) => {
    cloth(t, PATROL.lime, OWN);
    t.rect(0, 10, t.N, 38, PATROL.teal, OWN);
    t.rect(0, 47, t.N, 6, PATROL.orange, OWN);
    t.rect(0, 86, t.N, 8, PATROL.tape, OWN);
    t.shade(63, 14, 2, 114, 0.6);
    t.rect(74, 33, 10, 5, hex(0xf3ede0), OWN); // name
    t.rect(46, 28, 8, 16, hex(0x26282b), OWN); // radio
    neck(t, 10);
  },
  // The player: violet hoodie, black yoke, a phone print on the back.
  fig_rider: (t) => {
    cloth(t, hex(0x6c3fa8), OWN);
    t.rect(0, 12, t.N, 20, hex(0x1d1a24), OWN);
    t.rect(0, 32, t.N, 3, hex(0xf2b53a), OWN);
    t.rect(63, 14, 2, 110, hex(0xcfcbd8), OWN);
    t.shade(38, 80, 52, 24, 0.82);
    for (const x of [58, 69]) t.rect(x, 18, 2, 22, hex(0xf6f4ee), OWN);
    // Back print: a handset with speed lines, centred on the seam.
    for (const cx of [0, 128]) {
      t.rect(cx - 10, 42, 20, 34, hex(0xf4f0e2), OWN);
      t.rect(cx - 8, 46, 16, 24, hex(0x35c6d0), OWN);
      t.rect(cx - 2, 72, 4, 2, hex(0x1d1a24), OWN);
      for (const y of [48, 56, 64]) t.rect(cx + 12, y, 12 - (y % 5), 3, hex(0xf2b53a), OWN);
    }
    hem(t);
  },
  fig_hood: (t) => {
    cloth(t, hex(0x643a9c), OWN);
    t.shade(0, 110, t.N, 18, 0.62);
    t.rect(0, 122, t.N, 6, hex(0x1d1a24), OWN);
    t.shade(62, 0, 4, t.N, 0.75);
  },
  // --- legs ---
  fig_jeans: (t) => {
    cloth(t);
    for (const x of [0, 62, 124]) t.shade(x, 0, 3, 112, 0.74);
    t.shade(44, 20, 40, 30, 1.12); // worn thigh
    t.shade(40, 8, 16, 3, 0.7);
    legFolds(t);
    t.shade(0, 106, t.N, 3, 0.65);
    shoe(t, hex(0x2f3338));
  },
  fig_trousers: (t) => {
    cloth(t);
    t.shade(63, 0, 2, 112, 1.2);
    t.shade(66, 0, 2, 112, 0.82);
    legFolds(t);
    shoe(t, hex(0x1c1714));
  },
  fig_shorts: (t) => {
    cloth(t);
    t.shade(44, 10, 40, 14, 0.86);
    t.shade(0, 38, t.N, 2, 0.6);
    t.rect(0, 40, t.N, 62, FLESH, SKIN);
    for (let x = 0; x < t.N; x++) t.shade(x, 40, 1, 62, 0.86 + 0.14 * Math.abs(Math.cos((x / t.N) * Math.PI * 2)));
    t.shade(44, 58, 40, 8, 0.9); // knee
    t.rect(0, 98, t.N, 14, hex(0xf0eee6), OWN); // socks
    shoe(t, hex(0xb8b4aa));
  },
  fig_tights: (t) => {
    cloth(t, hex(0x2b2730), OWN);
    shoe(t, hex(0x6a1f28));
  },
  fig_barelegs: (t) => {
    cloth(t, FLESH, SKIN);
    t.shade(44, 58, 40, 8, 0.9);
    shoe(t, hex(0xd8b48a));
  },
  fig_patrolleg: (t) => {
    cloth(t, hex(0x33464f), OWN);
    for (const x of [29, 93]) t.rect(x, 0, 6, 112, PATROL.lime, OWN);
    legFolds(t);
    shoe(t, hex(0x121316));
  },
  fig_riderleg: (t) => {
    cloth(t, hex(0x2c3138), OWN);
    t.rect(24, 24, 18, 26, hex(0x23272d), OWN);
    t.rect(86, 24, 18, 26, hex(0x23272d), OWN);
    t.rect(0, 100, t.N, 4, hex(0x3d444d), OWN);
    legFolds(t);
    shoe(t, hex(0xeae6da));
    t.rect(40, 116, 48, 3, hex(0xf2b53a), OWN);
  },
  // --- arms: upper arm in the top half, forearm below, hand in the bottom rows ---
  fig_sleeve: (t) => {
    cloth(t);
    for (const y of [58, 62, 66]) t.shade(0, y, t.N, 1, 0.8);
    t.shade(0, 100, t.N, 8, 0.72);
    t.rect(0, 108, t.N, 20, FLESH, SKIN);
    for (let x = 40; x < 90; x += 10) t.shade(x, 116, 2, 12, 0.75);
  },
  fig_shortsleeve: (t) => {
    cloth(t, FLESH, SKIN);
    t.rect(0, 0, t.N, 40, CLOTH, TINT);
    for (let x = 0; x < t.N; x++) t.shade(x, 0, 1, 40, 0.86 + 0.14 * Math.abs(Math.cos((x / t.N) * Math.PI * 2)));
    t.shade(0, 37, t.N, 3, 0.6);
    for (let x = 40; x < 90; x += 10) t.shade(x, 116, 2, 12, 0.75);
  },
  fig_patrolarm: (t) => {
    cloth(t, PATROL.lime, OWN);
    t.rect(0, 0, t.N, 48, PATROL.teal, OWN);
    t.rect(0, 48, t.N, 6, PATROL.orange, OWN);
    t.rect(0, 79, t.N, 8, PATROL.tape, OWN);
    t.rect(0, 108, t.N, 20, FLESH, SKIN);
  },
  fig_riderarm: (t) => {
    cloth(t, hex(0x6c3fa8), OWN);
    t.rect(0, 0, t.N, 14, hex(0x1d1a24), OWN);
    t.rect(0, 14, t.N, 3, hex(0xf2b53a), OWN);
    for (const y of [58, 62, 66]) t.shade(0, y, t.N, 1, 0.8);
    t.shade(0, 100, t.N, 6, 0.65);
    t.rect(0, 106, t.N, 22, hex(0x1f2024), OWN); // gloves
    for (let x = 36; x < 92; x += 10) t.rect(x, 112, 3, 5, hex(0x4a4c52), OWN);
  },
  // --- heads: face in the middle of the tile, back of the skull at the edges ---
  fig_face: (t) => face(t),
  fig_face_glasses: (t) => {
    face(t);
    for (const x of [44, 67]) {
      t.rect(x, 46, 18, 13, hex(0x1b1b1e), OWN);
      t.rect(x + 2, 48, 14, 9, hex(0x55636e), OWN);
    }
    t.rect(62, 50, 5, 2, hex(0x1b1b1e), OWN);
    t.rect(26, 49, 18, 2, hex(0x1b1b1e), OWN);
    t.rect(85, 49, 18, 2, hex(0x1b1b1e), OWN);
  },
  fig_face_beard: (t) => {
    face(t);
    t.rect(32, 72, 64, 40, hex(0x3a2a20), OWN);
    t.rect(50, 68, 28, 5, hex(0x3a2a20), OWN);
    t.rect(56, 78, 16, 4, hex(0x8a4a44), OWN);
    t.shade(32, 72, 64, 3, 0.8);
  },
  fig_face_rider: (t) => {
    cloth(t, hex(0xc69a78), OWN);
    t.rect(0, 62, t.N, 66, hex(0x17171b), OWN); // snood
    for (let y = 66; y < 120; y += 9) t.shade(0, y, t.N, 2, 1.4);
    for (const x of [47, 69]) {
      t.rect(x, 48, 12, 7, hex(0xf3f0ea), OWN);
      t.rect(x + 4, 48, 5, 7, hex(0x1b1410), OWN);
      t.rect(x - 2, 42, 16, 4, hex(0x2a1c14), OWN);
    }
  },
  fig_hair: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0xe8e4de), TINT);
    for (let x = 0; x < t.N; x++) t.shade(x, 0, 1, t.N, 0.72 + 0.4 * t.rand());
    t.shade(0, 30, t.N, 6, 1.25);
    t.shade(0, 96, t.N, 32, 0.8);
  },
  fig_knit: (t) => {
    cloth(t);
    for (let x = 0; x < t.N; x += 4) t.shade(x, 0, 1, t.N, 0.75);
    t.shade(0, 88, t.N, 3, 0.55);
    t.shade(0, 91, t.N, 37, 1.1);
  },
  fig_straw: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0xd9bf86), OWN);
    for (let y = 0; y < t.N; y += 4) t.rect(0, y, t.N, 1, hex(0xb89a5e), OWN);
    for (let x = 0; x < t.N; x += 6) t.shade(x, 0, 1, t.N, 0.88);
    t.rect(0, 74, t.N, 14, hex(0x2c4a6a), OWN);
  },
  fig_cap: (t) => {
    cloth(t);
    for (let x = 0; x < t.N; x += 21) t.shade(x, 0, 1, t.N, 0.6);
    t.rect(54, 60, 20, 18, hex(0xf2efe6), OWN);
  },
  fig_patrolhat: (t) => {
    t.rect(0, 0, t.N, t.N, PATROL.teal, OWN);
    for (let x = 0; x < t.N; x += 16) {
      t.rect(x, 65, 8, 24, PATROL.lime, OWN);
      t.rect(x + 8, 65, 8, 24, hex(0xf3f3f3), OWN);
    }
    t.rect(0, 108, t.N, 20, hex(0x26282b), OWN); // peak
    t.noise(0.06);
  },
  fig_helmet: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0xeef0f0), OWN);
    t.rect(0, 60, t.N, 10, hex(0x12a5a0), OWN);
    t.rect(0, 70, t.N, 6, hex(0xff7a1a), OWN);
    t.rect(34, 82, 60, 46, hex(0x20262c), OWN); // visor
    t.rect(38, 86, 52, 8, hex(0x56646e), OWN);
    t.noise(0.03);
  },
  fig_pack: (t) => {
    cloth(t);
    t.shade(0, 44, t.N, 3, 0.5);
    t.shade(24, 62, 80, 46, 0.85);
    t.shade(24, 62, 80, 2, 0.5);
    t.rect(60, 60, 8, 5, hex(0xb9bcc0), OWN);
  },
  // --- moped ---
  moped_panel: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0xf4f2ee), TINT);
    for (let y = 0; y < t.N; y++) t.shade(0, y, t.N, 1, 1.06 - (y / t.N) * 0.34);
    t.shade(0, 70, t.N, 2, 0.55);
    t.shade(0, 72, t.N, 1, 1.2);
    for (const x of [20, 84]) t.shade(x, 8, 1, 60, 0.62);
    t.rect(0, 40, t.N, 8, hex(0xf2e7c8), TINT); // coach line
    t.rect(0, 46, t.N, 2, hex(0x2a2a2c), TINT);
    for (let k = 0; k < 5; k++) t.rect(90, 84 + k * 6, 24, 2, hex(0x2c2c2e), TINT); // vents
    for (let i = 0; i < 40; i++) t.shade(Math.floor(t.rand() * t.N), 96 + Math.floor(t.rand() * 32), 3, 1, 0.75); // road grime
  },
  moped_tyre: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0x1b1c1f), TINT);
    for (let y = 0; y < t.N; y += 16) for (let x = 0; x < t.N; x++) t.px(x, (y + Math.floor(x / 8)) % t.N, hex(0x0c0d0e), TINT);
    t.noise(0.12);
  },
  moped_seat: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0x35291f), TINT);
    for (let x = 0; x < t.N; x += 16) t.shade(x, 0, 2, t.N, 0.6);
    t.noise(0.08);
  },
  moped_metal: (t) => {
    t.rect(0, 0, t.N, t.N, hex(0x8d9299), TINT);
    for (let y = 0; y < t.N; y += 10) t.shade(0, y, t.N, 4, 1.25);
    t.noise(0.06);
  },
};

function face(t: Paint): void {
  cloth(t, FLESH, SKIN);
  const eye = hex(0xf7f5f0);
  for (const x of [46, 70]) {
    t.rect(x, 49, 12, 6, eye, OWN);
    t.rect(x + 4, 49, 5, 6, hex(0x221a15), OWN);
    t.shade(x - 1, 42, 14, 3, 0.45);
    t.shade(x - 1, 47, 14, 2, 0.6);
  }
  t.shade(60, 54, 3, 14, 0.82);
  t.shade(58, 67, 12, 3, 0.72); // under the nose
  t.rect(54, 78, 20, 4, hex(0xa05a52), OWN);
  t.shade(54, 82, 20, 2, 0.85);
  for (const x of [26, 94]) t.shade(x, 48, 7, 18, 0.78); // ears
  t.shade(0, 100, t.N, 28, 0.86); // jaw shadow
}

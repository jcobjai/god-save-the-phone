/**
 * Overcast London (docs/archive/ART_DIRECTION_PS2.md §1.5). Shared by the tile painter, the bake tints and DAYNIGHT, so they cannot
 * drift apart. sRGB hex.
 */
export const PALETTE = {
  stone: 0xd6cdbd,
  stoneShade: 0xb3a795,
  soot: 0x6e675e,
  stock: 0xb08f59,
  stockDark: 0x8c6a3c,
  stockPale: 0xc9ac76,
  burnt: 0x54432f,
  mortar: 0x9a8b70,
  red: 0x8a4a38,
  sooty: 0x67584a,
  stucco: 0xdcd6c8,
  paintedBrick: 0xe4dfd3,
  concrete: 0x9c978c,
  glass: 0x39414a,
  asphaltDry: 0x44474b,
  asphaltWet: 0x2f3338,
  yorkStone: 0x8d8675,
  yorkJoint: 0x6d675b,
  redRoute: 0xa02620,
  yellowLine: 0xc79a2a,
  granite: 0x9aa0a6,
  slate: 0x4d535b,
  clay: 0x84523d,
  busRed: 0xa31f1d,
  kioskRed: 0xa8231f,
  castIron: 0x1c241c,
  leaf: 0x5f7038,
  leafDark: 0x36442a,
  leafPale: 0x7d8548,
  grass: 0x566a3c,
  /** Painted Soho fronts: cream, sage, dusty rose, putty, pale grey-green, charcoal. */
  paints: [0xfbf6e8, 0xfbf6e8, 0xc9cdb6, 0xe0c2b4, 0xe2d6bd, 0xc6cfc6, 0x6f6f70],
  /** Render: off-white, putty, faded peach, pale grey-green. */
  renders: [0xffffff, 0xfff8ea, 0xf0e8d8, 0xead6c4, 0xdfe2d6],
  /** Street light: sodium on side streets, cooler white on the big ones. */
  sodium: 0xffb060,
  coolWhite: 0xe8f0ff,
  windowWarm: 0xffc070,
  windowCool: 0xc8d8ff,
} as const;

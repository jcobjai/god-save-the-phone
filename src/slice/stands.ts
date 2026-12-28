import * as THREE from 'three';
import { bunch, standKind } from './flowers';
import { CLOTH, bookRow } from './bookcase';
import { Faces, col } from './faces';
import { boxful } from './fruitCrates';
import type { Kit } from './kit';
import { print } from './prints';

/**
 * GFX-MAP, step 384: what a shop puts out on the pavement in the morning (`src/map/tables.ts` says where): the florist's pails,
 * the grocer's fruit, a bookseller's trolley, a rack of postcards, boxes of records. They face -z (the street), the shop's glass at +z.
 * Never two colours by chance: the same every time.
 */
const pick = <T>(l: readonly T[], i: number): T => l[((i % l.length) + l.length) % l.length]!;
const wave = (i: number): number => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

const WOOD = 0x7a5a3a;
export const TIERS = [[0.1, -0.21], [0.34, 0], [0.58, 0.21]] as const;
export const BLOOMS = [0xd9577a, 0xf0c23c, 0xf2ede0, 0xb46fd0, 0xe2573a, 0xf7a8c0, 0xc8203a, 0x6a7ad8] as const;
/** (For the market's pitches; those here have `HEAPED`.) */
export const FRUIT = [0xc8302a, 0xe88a1e, 0x7fae3a, 0xe9c832, 0x6a2f5a, 0xd8562a, 0x9cbf4a, 0xb8321f] as const;
const HEAPED = ['apple', 'orange', 'lime', 'banana', 'plum', 'tomato', 'lemon', 'apple'] as const;
export const SPINES = [0x7a2f35, 0x2f4a5e, 0xc9a24a, 0x3f5a3a, 0xe4dcc8, 0x26262c, 0x9a5a34, 0x5a3f6a] as const;

function blooms(k: Kit): void {
  for (const [y, z] of TIERS) {
    k.box('timber', 0, y - 0.03, z, 1.32, 0.03, 0.22, WOOD, 0.004);
    for (const x of [-0.6, 0, 0.6]) k.box('timber', x, 0, z, 0.04, y - 0.03, 0.18, 0x664a2e);
  }
  TIERS.forEach(([y, z], t) => {
    for (let c = 0; c < 5; c++) {
      const i = t * 5 + c;
      const x = -0.52 + c * 0.26;
      k.tube('chrome', x, y, z, 0.075, 0.1, 0.2, pick([0xa4a8ac, 0x8d9096, 0xb8bbb8], i), 12, true);
      // (They face the street, which is at -z.)
      k.move(x, y + 0.17, z, () => bunch(k, standKind(i), 0, 0, 0, 0.5, 'bunchesOut'), Math.PI);
      // Under the heads: leaves, so that no light comes through.
      k.add('paint', new THREE.SphereGeometry(0.1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.95, 0.6, 0.95).translate(x, y + 0.18, z), 0x26401f);
    }
  });
}

function fruit(k: Kit): void {
  // A trestle with green cloth down its front, and two rows of boxes tipped to the street.
  for (const x of [-0.62, 0.62]) for (const z of [-0.24, 0.26]) k.box('timber', x, 0, z, 0.05, 0.5, 0.05, 0x664a2e);
  k.box('canvas', 0, 0.14, -0.3, 1.41, 0.402, 0.02, 0x2f6a3a);
  k.box('timber', 0, 0.5, 0, 1.4, 0.04, 0.6, WOOD);
  for (let row = 0; row < 2; row++)
    for (let c = 0; c < 4; c++) {
      const i = row * 4 + c;
      k.move(-0.51 + c * 0.34, 0.56 + row * 0.15, -0.14 + row * 0.27, () => {
        k.box('timber', 0, 0, 0, 0.32, 0.015, 0.25, 0xc9a878);
        for (const s of [-1, 1]) {
          k.box('timber', 0, 0, s * 0.122, 0.32, 0.09, 0.012, 0xc9a878);
          k.box('timber', s * 0.155, 0, 0, 0.012, 0.09, 0.25, 0xb8945f);
        }
        // (Step 700: of one kind or another, not balls; they face the street, which is at -z.)
        k.move(0, 0, 0, () => {
          const o = new Faces();
          boxful(o, (hex, t = 1) => col(hex, t * 0.8), pick(HEAPED, i), 0, 0.018, 0, 0.292, 0.226, i + 3);
          o.put(k, 'gloss');
        }, Math.PI);
        // What it costs, on a card on a stick.
        k.fine(() => k.move(0.09, 0.1, 0.09, () => {
          k.box('timber', 0, 0, 0, 0.008, 0.09, 0.008, 0xb8945f);
          k.box('card', 0, 0.06, -0.006, 0.1, 0.065, 0.004, 0x1c1c1c);
          k.box('card', 0, 0.082, -0.009, 0.06, 0.022, 0.002, 0xb8b3a4);
        }));
      }, 0, -0.3);
    }
  k.box('timber', 0, 0.54, 0.15, 1.36, 0.1, 0.26, 0x664a2e);
}

function trolley(k: Kit): void {
  const green = 0x23483a;
  for (const x of [-0.6, 0.6]) {
    k.box('timber', x, 0.1, 0.02, 0.03, 0.98, 0.44, green, 0.006);
    for (const z of [-0.15, 0.19]) k.add('trim', new THREE.CylinderGeometry(0.05, 0.05, 0.025, 12).rotateZ(Math.PI / 2).translate(x, 0.05, z), 0x18191b);
  }
  k.box('timber', 0, 0.12, 0.235, 1.2, 0.96, 0.02, 0x1b3a2e);
  k.box('timber', 0, 1.06, 0.02, 1.24, 0.025, 0.46, green, 0.006);
  for (const [row, y] of [0.16, 0.62].entries()) {
    k.box('timber', 0, y, 0.02, 1.18, 0.025, 0.42, green);
    k.box('timber', 0, y, -0.19, 1.18, 0.06, 0.015, green);
    // (They look to the street, which is at -z.)
    k.move(0.575, y + 0.025, 0.05, () => bookRow(k, 'card', 41 + row * 60, 1.14, row ? 0.4 : 0.42, 0.2), Math.PI);
  }
  // On the top, piles nobody has priced.
  for (const [i, x] of [-0.42, -0.12, 0.2, 0.46].entries())
    for (let j = 0; j < 2 + ((i * 3) % 4); j++) k.move(x, 1.085 + j * 0.036, 0.02, () => k.box('card', 0, 0, 0, 0.17, 0.034, 0.23, pick(CLOTH, i * 5 + j * 3)), (wave(i * 7 + j) - 0.5) * 0.4);
}

function cards(k: Kit): void {
  k.tube('iron', 0, 0, 0, 0.24, 0.22, 0.03, 0x1b1d20, 20);
  k.tube('chrome', 0, 0.03, 0, 0.016, 0.016, 1.66, 0xb4b8bc, 8);
  k.ball('brass', 0, 1.73, 0, 0.045, 0xd9ae4c, 1, 10);
  k.box('timber', 0, 0.4, 0, 0.2, 1.24, 0.2, 0xf0ece0);
  for (let side = 0; side < 4; side++)
    k.move(0, 0, 0, () => {
      for (let y = 0; y < 6; y++) {
        const at = 0.42 + y * 0.205;
        for (const s of [-1, 1]) {
          const i = side * 13 + y * 5 + s;
          k.move(s * 0.082, at, -0.125, () => {
            k.box('card', 0, 0, 0, 0.15, 0.17, 0.02, 0xf4efe2);
            // Step 700: views; the same four, from the same four places, by the hundred.
            k.afar(() => k.box('card', 0, 0.012, -0.011, 0.136, 0.146, 0.002, pick([0x7fb0d8, 0xe9b46a, 0x31476e, 0xa9cbe0], i)));
            k.fine(() => print(k, i % 3 ? 'wide' : 'tall', (side * 2 + y + (s > 0 ? 1 : 0)) % 4, 0, 0.085, -0.0115, i % 3 ? 0.138 : 0.108, i % 3 ? 0.104 : 0.144, Math.PI, 0.95, 'posted'));
          }, 0, -0.12);
        }
        k.box('chrome', 0, at - 0.008, -0.14, 0.32, 0.012, 0.05, 0xb4b8bc);
      }
    }, (side * Math.PI) / 2);
}

function sleeves(k: Kit): void {
  for (const x of [-0.62, 0.62]) for (const z of [-0.22, 0.24]) k.box('timber', x, 0, z, 0.045, 0.56, 0.045, 0x4a3a2a);
  k.box('timber', 0, 0.2, 0.01, 1.28, 0.03, 0.46, 0x5a4632);
  k.box('timber', 0, 0.56, 0.01, 1.36, 0.03, 0.56, 0x5a4632);
  for (const [b, x] of [-0.45, 0, 0.45].entries()) {
    for (const s of [-1, 1]) {
      k.box('timber', x, 0.59, 0.01 + s * 0.25, 0.42, s < 0 ? 0.17 : 0.24, 0.016, 0xb08a5a);
      k.box('timber', x + s * 0.202, 0.59, 0.01, 0.016, 0.2, 0.5, 0xa37d50);
    }
    for (let i = 0; i < 13; i++)
      k.move(x, 0.595, -0.2 + i * 0.033, () => {
        k.box('card', 0, 0, 0, 0.32, 0.32, 0.008, pick(BLOOMS, i * 5 + b * 3), 0, () => (i % 2 ? 0.55 : 0.9));
        // Step 700: the first is a sleeve of the shop's own; of those behind it one sees the top.
        if (i < 5) k.fine(() => print(k, 'sleeve', b * 7 + i * 5 + 2, 0, 0.16, -0.0055, 0.314, 0.314, Math.PI, 0.95, 'posted'));
      }, 0, 0.2 + 0.05 * wave(i + b * 9));
    k.box('card', x, 0.2 + 0.03, 0.01, 0.36, 0.25, 0.36, pick([0xa9834f, 0xb08a5a, 0x9a7848], b));
  }
}

export const STAND_MODELS: Record<string, (k: Kit) => void> = { stand_blooms: blooms, stand_fruit: fruit, stand_books: trolley, stand_cards: cards, stand_sleeves: sleeves };

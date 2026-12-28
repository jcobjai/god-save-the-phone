import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/** GFX-MAP, step 396: what hangs in a shop's door: the word, what is said under it, ground and ink. All on one sheet, two across and four down. */
export const CARDS: readonly (readonly [word: string, under: string, ground: string, ink: string])[] = [
  ['OPEN', 'in a manner of speaking', '#f4efe2', '#a3221c'],
  ['COME IN', 'wipe your feet', '#1f4a37', '#f0e6cc'],
  ['OPEN', 'try not to show it', '#1b2c4a', '#f4efe2'],
  ['YES', 'we are open', '#a3221c', '#f7f1e2'],
  ['OPEN', 'by order of the door', '#17181a', '#d9b25a'],
  ['PUSH', 'with respect', '#f4efe2', '#1b2c4a'],
  ['OPEN', 'until we are not', '#e9d9a6', '#2a2018'],
  ['OPEN', 'the kettle is on', '#f4efe2', '#1f4a37'],
];
/** Step 423: the other side of it, for when the shop is shut and its grille is down: the same place, the same grounds. */
export const SHUT_CARDS: typeof CARDS = [
  ['SHUT', 'in every sense', '#f4efe2', '#a3221c'],
  ['CLOSED', 'you may still look', '#1f4a37', '#f0e6cc'],
  ['CLOSED', 'try to show it', '#1b2c4a', '#f4efe2'],
  ['NO', 'we are not open', '#a3221c', '#f7f1e2'],
  ['CLOSED', 'by order of the door', '#17181a', '#d9b25a'],
  ['PULL', 'yourself together', '#f4efe2', '#1b2c4a'],
  ['CLOSED', 'until we are not', '#e9d9a6', '#2a2018'],
  ['CLOSED', 'the kettle is off', '#f4efe2', '#1f4a37'],
];
/** The stickers beneath: four sets of four. */
export const STICKERS: readonly (readonly string[])[] = [
  ['CARDS', 'NO CASH', 'NO DOGS', 'DOGS'],
  ['CASH', 'NO CARDS', 'DOGS', 'NO OWNERS'],
  ['PUSH', 'NO PUSHING', 'SMILE', 'NO SMILING'],
  ['WI-FI', 'NO SEATS', 'SEATS', 'NO WI-FI'],
];

/** Both, on a pane of the door: the card about `x`; `look`: any whole number of the shop's own; `shuts`: it is to be seen through a grille at night. */
export function doorCard(k: Kit, x: number, look: number, shuts = false): void {
  const place = (mat: string, i: number, cols: number, rows: number, px: number, y: number, z: number, w: number, h: number): void => {
    const g = new THREE.PlaneGeometry(w, h).translate(px, y + h / 2, z);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let q = 0; q < uv.count; q++) uv.setXY(q, ((i % cols) + uv.getX(q)) / cols, (rows - 1 - Math.floor(i / cols) + uv.getY(q)) / rows);
    k.add(mat, g);
  };
  place('stickers', Math.floor(hash01(look, 396) * 4), 2, 2, -0.16, 1.1, 0.012, 0.3, 0.3);
  place('open', Math.floor(hash01(look, 397) * 8), 2, 4, x, 1.62, 0.014, 0.3, 0.18);
  if (shuts) place('shutCard', Math.floor(hash01(look, 397) * 8), 2, 4, x, 1.617, 0.019, 0.306, 0.186);
}

import * as THREE from 'three';
import type { Rng } from '../core/rng';
import { type Opening, type WindowStyle, sash, wall } from './facade';
import { archBand, archShape, panelDoor } from './gothic';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 524: the back of a range of the market hall (`market.ts`), towards the halls: a blind arcade, with a shop's back door
 * and its fanlight or its store's window in each arch, and sashes over them. In the stores: what was sent for and never fetched.
 */
const STONE = 0xe4dac4;
const DARK = 0xcfc3a8;
const FRAME = 0xf0ece2;
const GREEN = 0x1f3f33;
/** An arch's width, where its head begins, how deep its reveal is; a window's foot, and the store behind it. */
const [WIDE, SPRING, REVEAL, SILL, DEEP] = [2, 2.75, 0.24, 0.85, 1.35];
const FLOOR = 4.9;
const SASH: WindowStyle = { dress: 'architrave', panes: [2, 2], frame: FRAME, stone: 'portland', stoneColor: DARK };
const PAPER = [0xa8824f, 0x96733f, 0xb8935e, 0x8a6a42, 0xc2b08a, 0x7d6a58] as const;

const wave = (i: number): number => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

/** The half round over a door or window, its foot at y = 0: glass and seven bars. */
function fan(k: Kit, z: number): void {
  const r = WIDE / 2;
  k.add('paneGlass', new THREE.CircleGeometry(r, 14, 0, Math.PI).translate(0, 0, z));
  for (let i = 1; i < 6; i++) {
    const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
    k.rod('paint', [c * 0.28, s * 0.28, z + 0.02], [c * r, s * r, z + 0.02], 0.018, FRAME, 4);
  }
  k.add('paint', new THREE.TorusGeometry(0.28, 0.022, 4, 10, Math.PI).translate(0, 0, z + 0.02), FRAME);
  k.box('paint', 0, -0.05, z + 0.02, WIDE, 0.1, 0.07, FRAME);
}

/** Shelves of brown paper parcels against a wall at z = `back`, `hw` to either side, the lowest at `y0`. */
export function parcels(k: Kit, hw: number, back: number, y0: number, rows: number, seed: number): void {
  for (let row = 0; row < rows; row++) {
    const y = y0 + row * 0.62;
    k.box('shop', 0, y - 0.03, back + 0.2, hw * 2, 0.03, 0.4, 0x5f4a35);
    for (let x = -hw + 0.05, i = seed * 40 + row * 10; ; i++) {
      const [w, h, d] = [0.2 + 0.26 * wave(i), 0.16 + 0.3 * wave(i + 5), 0.22 + 0.12 * wave(i + 9)];
      if (x + w > hw - 0.05) break;
      // Now and then somebody did come.
      if (wave(i + 3) > 0.16) {
        const [cx, cz] = [x + w / 2, back + 0.2];
        k.box('shop', cx, y, cz, w, h, d, PAPER[Math.floor(wave(i + 1) * PAPER.length)]!, 0, (p, n) => (n.y > 0.5 ? 1 : 0.62 + 0.3 * ((p.y - y) / h)));
        // (Its string: seen from the window only.)
        const f = cz + d / 2 + 0.004;
        k.poly('shop', [[cx - 0.006, y, f], [cx + 0.006, y, f], [cx + 0.006, y + h, f], [cx - 0.006, y + h, f]], 0xd8ccb0);
        k.poly('shop', [[x, y + h * 0.5, f], [x + w, y + h * 0.5, f], [x + w, y + h * 0.5 + 0.012, f], [x, y + h * 0.5 + 0.012, f]], 0xd8ccb0);
      }
      x += w + 0.03;
    }
  }
}

/** A store behind a window or a fanlight: whitewash, a lamp, and shelves of parcels. From z = `z` back. */
function store(k: Kit, z: number, seed: number): void {
  const [hw, back, hi] = [WIDE / 2 + 0.25, z - DEEP, SPRING + WIDE / 2 + 0.15];
  k.poly('shop', [[-hw, 0, back], [hw, 0, back], [hw, hi, back], [-hw, hi, back]], 0xb3a78e);
  k.poly('shop', [[-hw, 0, z], [-hw, 0, back], [-hw, hi, back], [-hw, hi, z]], 0x8a806b);
  k.poly('shop', [[hw, 0, back], [hw, 0, z], [hw, hi, z], [hw, hi, back]], 0x958a74);
  k.poly('shop', [[-hw, hi, back], [hw, hi, back], [hw, hi, z], [-hw, hi, z]], 0xa1967f);
  parcels(k, hw, back, 0.75, 4, seed);
  k.rod('shop', [0, hi, z - 0.5], [0, hi - 0.5, z - 0.5], 0.008, 0x111111, 4);
  k.ball('bulb', 0, hi - 0.56, z - 0.5, 0.07, 0xffd9a0, 1, 8);
}

/** From x = `a`, `n` bays each `w` wide, up to `top`; the face at z = 0, the hall at +z. */
export function hallWall(k: Kit, a: number, w: number, n: number, top: number, r: Rng): void {
  const b = a + w * n;
  const holes: Opening[] = Array.from({ length: n }, (_, i) => ({ x: a + (i + 0.5) * w - 0.6, y: 5.6, w: 1.2, h: 1.95 }));
  for (let i = 0; i < n; i++)
    k.move(a + (i + 0.5) * w, 0, 0, () => {
      const door = i % 3 === 1;
      const foot = door ? 0.02 : SILL;
      const face = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, FLOOR), new THREE.Vector2(-w / 2, FLOOR)]);
      face.holes.push(new THREE.Path(archShape(WIDE, SPRING - foot, 'round').getPoints(10).map((p) => p.add(new THREE.Vector2(0, foot)))));
      k.add('portland', new THREE.ShapeGeometry(face, 10), STONE, (p) => 0.7 + 0.3 * Math.min(1, p.y / 1.4));
      k.move(0, foot, 0, () => {
        archBand(k, WIDE, SPRING - foot, 'round', 0.05, -REVEAL, REVEAL, DARK);
        archBand(k, WIDE, SPRING - foot, 'round', 0.2, 0, 0.05, DARK);
      });
      k.box('portland', 0, SPRING + WIDE / 2 - 0.04, 0.06, 0.32, 0.42, 0.14, STONE);
      k.move(0, SPRING, 0, () => fan(k, -REVEAL + 0.02));
      if (door) {
        k.move(0, 0.02, -REVEAL - 0.02, () => panelDoor(k, { w: WIDE, h: SPRING - 0.06, color: GREEN }));
        k.box('granite', 0, 0, 0.08, WIDE + 0.3, 0.1, 0.36, 0xb9b4aa);
      } else {
        k.add('paneGlass', new THREE.PlaneGeometry(WIDE, SPRING - SILL).translate(0, (SPRING + SILL) / 2, -REVEAL + 0.02));
        for (let q = 1; q < 4; q++) k.box('paint', -WIDE / 2 + (q * WIDE) / 4, SILL, -REVEAL + 0.04, 0.045, SPRING - SILL, 0.05, FRAME);
        for (const y of [SILL, SILL + 0.62, SILL + 1.24]) k.box('paint', 0, y, -REVEAL + 0.04, WIDE, 0.045, 0.05, FRAME);
        k.box('portland', 0, SILL - 0.16, 0.05, WIDE + 0.4, 0.16, 0.26, DARK);
        // A panel of joinery under the sill.
        k.box('paint', 0, 0.16, 0.012, WIDE, 0.46, 0.024, GREEN);
        k.box('paint', 0, 0.24, 0.028, WIDE - 0.24, 0.3, 0.02, 0x2a5143);
      }
      store(k, -REVEAL, i + Math.round(w * 100));
    });
  wall(k, 'portland', a, b, FLOOR, top, holes, STONE);
  for (const o of holes) sash(k, o, SASH, r);
  // Flat piers from the ground to the eaves, a plinth, a course at the floor, and a gutter's cornice.
  for (let i = 0; i <= n; i++) k.box('portland', Math.min(b - 0.22, Math.max(a + 0.22, a + i * w)), 0, 0.05, 0.44, top, 0.1, STONE);
  k.moulding('portland', a, b, FLOOR - 0.1, 0.02, [[0, 0], [0.12, 0.02], [0.17, 0.08], [0.17, 0.2], [0, 0.24]], DARK);
  k.moulding('portland', a, b, top - 0.4, 0.02, [[0, 0], [0.12, 0.06], [0.2, 0.2], [0.22, 0.38], [0, 0.4]], DARK);
}

import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { onHanger } from './garment';
import { shoeBox, trainersOnly } from './footwear';
import type { Kit } from './kit';
import type { ShopSpec } from './shops';
import { printedShirt } from './shirtPrint';
import type { Room } from './taproom';
import { STEEL } from './trades';

const [RAIL, OUT, TOP] = [1.62, 0.26, 2.62];

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
/** Each side wall that is there, from behind the window's dummies (or the long glass, on the wall `glass`) to `behind` m before the back: x along it, z out of it. */
function onSides(k: Kit, q: Room, glass: 0 | 1 | -1, behind: number, build: (run: number, shade: Shade, of: (i: number) => number, e: 0 | 1) => void): void {
  for (const e of [0, 1] as const) {
    if (q.open?.[e]) continue;
    const [front, end] = [e === glass ? -1.8 : -1.05, -q.depth + behind];
    const run = front - end;
    if (run < 0.6) continue;
    const [wall, way, mid] = [e ? q.x1 : q.x0, e ? -1 : 1, (front + end) / 2];
    // (Light falls by where a thing is in the room, not by where it is along the wall.)
    const [at, up] = [new THREE.Vector3(), new THREE.Vector3()];
    k.move(wall, 0, mid, () => build(run, (p, n) => q.shade(at.set(wall + way * p.z, p.y, mid - way * p.x), up.set(way * n.z, n.y, -way * n.x)), (i) => hash01(q.look + e * 977 + 623, i), e), (way * Math.PI) / 2);
  }
}

/** Shirts shown face on in a row, their collars at y. */
function shirts(k: Kit, shade: Shade, run: number, y: number, from: number, of: (i: number) => number, range: readonly number[]): void {
  const shown = Math.floor(run / 0.72);
  for (let i = 0; i < shown; i++) printedShirt(k, shade, (i - (shown - 1) / 2) * (run / shown), y, 0.05, range[Math.floor(of(i + from) * range.length)]!, i + from);
}

/**
 * GFX-MAP, step 623: along each side wall of a clothes shop a rail of clothes, a board over it and shirts shown face on
 * above that. From behind the window's dummies (or the long glass, on the wall at `glass`) to the rail at the back. No
 * dice: the hand-built street's shops share one stream.
 */
export function sideRails(k: Kit, q: Room, range: readonly number[], wood: number, long: readonly number[], apart: number, glass: 0 | 1 | -1): void {
  onSides(k, q, glass, 0.72, (run, shade, of, e) => {
    const half = run / 2;
    k.box('shop', 0, RAIL + 0.13, 0.17, run, 0.035, 0.32, wood, 0, shade);
    k.fine(() => {
      k.box('bulb', 0, RAIL + 0.122, 0.3, run - 0.06, 0.008, 0.02, 0xfff0d8);
      k.rod('shop', [-half, RAIL + 0.02, OUT], [half, RAIL + 0.02, OUT], 0.012, STEEL, 6, true);
      for (const s of [-1, 1]) k.box('shop', s * (half - 0.015), RAIL - 0.02, 0.16, 0.03, 0.15, 0.3, wood, 0, shade);
      const step = Math.max(0.095, apart * 1.25);
      const n = Math.floor((run - 0.16) / step);
      for (let i = 0; i <= n; i++) {
        const kind = Math.floor(i / 6);
        onHanger(k, shade, (i - n / 2) * step, RAIL, OUT, range[Math.floor(of(kind) * range.length)]!, Math.min(1.35, long[Math.floor(of(kind + 40) * long.length)]!), (of(i + 80) - 0.5) * 0.16);
      }
      shirts(k, shade, run, TOP, 120 + e, of, range);
    });
    // From over the street: blocks of the colours that hang there.
    k.afar(() => {
      const some = Math.max(1, Math.round(run / 0.6));
      for (let i = 0; i < some; i++) k.box('shop', (i - (some - 1) / 2) * (run / some), RAIL - 0.85, OUT, run / some - 0.04, 0.85, 0.34, range[Math.floor(of(i) * range.length)]!, 0, shade);
    });
  });
}

/** Step 625: shirts in two rows, as in a sports shop. */
export function sideShirts(k: Kit, q: Room, range: readonly number[]): void {
  onSides(k, q, -1, 0.5, (run, shade, of) => {
    k.fine(() => {
      for (const [row, y] of [1.72, 2.55].entries()) {
        shirts(k, shade, run, y, 20 + row * 40, of, range);
        k.rod('shop', [-run / 2, y + 0.02, 0.05], [run / 2, y + 0.02, 0.05], 0.01, STEEL, 5, true);
      }
    });
  });
}

/** Step 625: boxes of shoes along the foot of the wall, four high, as they stand at the back. */
export function sideBoxes(k: Kit, q: Room, inside: readonly number[]): void {
  onSides(k, q, -1, 0.4, (run, shade, of) => {
    const n = Math.floor(run / 0.36);
    const CARD = [0xd8c4a0, 0xf2efe6, 0x8a5a3c, 0xc9b088];
    for (let row = 0; row < 4; row++) for (let i = 0; i < n; i++) if (row < 3 || of(i + 200) > 0.3) shoeBox(k, (i - (n - 1) / 2) * 0.36, 0.05 + row * 0.17, 0.12, CARD[Math.floor(of(row * 31 + i) * 4)]!, inside[Math.floor(of(row * 31 + i + 100) * inside.length)]!);
    k.afar(() => k.box('shop', 0, 0.05, 0.12, run, 0.6, 0.2, CARD[0]!, 0, shade));
  });
}

/** Whether those leave no room for pictures on the side walls. */
export const sidesFull = (goods: ShopSpec['goods'], look: number, depth: number): boolean => depth >= 2.4 && (goods === 'tailor' || (goods === 'shoes' && trainersOnly(look)));

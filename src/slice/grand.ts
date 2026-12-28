import * as THREE from 'three';
import { GFX } from '../config';
import { GROUND } from '../map/frontGrid';
import { hash01 } from '../map/geom2d';
import { type Opening, type WindowStyle, cornice } from './facade';
import type { Building } from './front';
import { carving } from './carving';
import { ironPanel, metalOf } from './ironPanels';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 289: the tall stone terraces of the big streets. They were one window over and over from the shops to the
 * roof. Now each has a foot, a body and a head: a first floor of banded stone, a balcony over it, a cornice under the top
 * floor, and between the two, one of three ways of drawing the floors together, the same all along a building:
 * `order` (columns the whole height), `metal` (windows and dark panels in one strip between stone piers) or `arcade`
 * (the top of the body has round heads). `plain` has the lines alone: a side wall, or a slice at a corner.
 */
export type Grand = 'order' | 'metal' | 'arcade' | 'plain';
const KINDS: readonly Grand[] = ['order', 'metal', 'arcade'];

/** Which, for a building `h` m tall (`house`: the same for all its fronts), if it is one of them. */
export function grandOf(family: string, h: number, storeys: number, house: number): Grand | undefined {
  if (!['portland', 'circus', 'palace'].includes(family) || h < GFX.grand.tall || storeys < 4) return undefined;
  return KINDS[Math.floor(hash01(house, 289) * KINDS.length)];
}

/** Where the balcony and the upper cornice are (m up), for floors `each` m high. */
export const grandLevels = (storeys: number, each: number): { belt: number; attic: number } => ({ belt: GROUND + 0.1 + each, attic: GROUND + 0.1 + (storeys - 1) * each });

/** How wide a window is, with a bay `bay` m wide. */
export const grandWindow = (g: Grand, bay: number): number => Math.max(0.8, g === 'metal' ? Math.min(1.7, bay - 0.62) : Math.min(1.15, bay - 0.78));

/** A floor's windows: how they are dressed. */
export function grandStyle(b: Building, floor: number): WindowStyle {
  const attic = floor === b.storeys - 1;
  if (b.grand === 'metal' && floor > 0 && !attic) return { ...b.win, dress: 'plain', panes: [3, 2], frame: metalOf(b), guard: false };
  const dress = floor === 0 || attic ? 'architrave' : b.grand === 'arcade' && floor === b.storeys - 2 ? 'plain' : 'key';
  return { ...b.win, dress, guard: false };
}

/** The lines that run along a building, from x0 to x1: they go on round its corners. */
export function grandLines(k: Kit, b: Building, each: number, x0: number, x1: number): void {
  const { belt, attic } = grandLevels(b.storeys, each);
  cornice(k, b.trim, x0, x1, belt, b.trimColor, 'none', 0.8);
  cornice(k, b.trim, x0, x1, attic, b.trimColor, 'dentil', 0.9);
}

/** All of it but the wall and the windows, for a front `w` m long with these `holes` and floors `each` m high. */
export function grand(k: Kit, w: number, b: Building, holes: readonly Opening[], margin: number, each: number): void {
  const st = b.trim;
  const c = b.trimColor;
  grandLines(k, b, each, 0, w);
  const kind = b.grand;
  if (kind === 'plain') return;
  const { belt, attic } = grandLevels(b.storeys, each);
  const piers = Array.from({ length: b.bays + 1 }, (_, i) => (i === 0 ? margin * 0.5 : i === b.bays ? w - margin * 0.5 : margin + ((w - margin * 2) * i) / b.bays));
  // The first floor: courses of raised stone, stopping at the windows.
  k.fine(() => {
    const first = holes.slice(0, b.bays);
    for (let y = GROUND + 0.2; y < belt - 0.35; y += 0.46) {
      let x = 0;
      for (const o of [...first, { x: w, y: 0, w: 0, h: 99 }]) {
        const at = y + 0.4 > o.y - 0.12 && y < o.y + o.h + 0.22;
        if (!at && o.w > 0) continue;
        const to = o.x - (o.w > 0 ? 0.2 : 0);
        if (to - x > 0.1) k.box(b.wall, (x + to) / 2, y, 0.012, to - x, 0.4, 0.055, b.wallColor);
        x = o.x + o.w + 0.2;
      }
    }
  });
  // Step 662.
  carving(k, b, holes);
  const foot = belt + 0.31;
  if (kind !== 'metal') {
    // A balcony of stone balusters on the belt.
    k.box(st, w / 2, foot + 0.4, 0.24, w, 0.09, 0.16, c, 0.02);
    k.box(st, w / 2, foot - 0.04, 0.24, w, 0.06, 0.15, c);
    for (const x of piers) k.box(st, x, foot - 0.04, 0.24, 0.36, 0.52, 0.19, c, 0.015);
    k.fine(() => {
      for (let i = 0; i + 1 < piers.length; i++) {
        const [x0, x1] = [piers[i]! + 0.18, piers[i + 1]! - 0.18];
        const n = Math.max(1, Math.round((x1 - x0) / 0.2));
        for (let q = 0; q < n; q++) {
          const x = x0 + ((q + 0.5) * (x1 - x0)) / n;
          k.tube(st, x, foot + 0.02, 0.24, 0.055, 0.03, 0.2, c, 6, true);
          k.tube(st, x, foot + 0.22, 0.24, 0.03, 0.05, 0.18, c, 6, true);
        }
      }
    });
  }
  if (kind === 'order') {
    for (const x of piers) {
      const y0 = foot + 0.5;
      const y1 = attic - 0.62;
      k.box(st, x, y0 - 0.02, 0.14, 0.5, 0.2, 0.36, c, 0.02);
      k.tube(st, x, y0 + 0.18, 0.12, 0.225, 0.2, 0.12, c, 14, true);
      k.tube(st, x, y0 + 0.3, 0.12, 0.19, 0.165, y1 - y0 - 0.3, c, 14, true);
      // A leafy capital: a bell between two plates, with its scrolls.
      k.tube(st, x, y1, 0.12, 0.17, 0.26, 0.34, c, 10, true);
      k.box(st, x, y1 + 0.34, 0.14, 0.56, 0.1, 0.4, c, 0.015);
      k.fine(() => {
        for (const s of [-1, 1]) k.add(st, new THREE.TorusGeometry(0.075, 0.032, 6, 14).translate(x + s * 0.2, y1 + 0.25, 0.3), c);
        for (let f = -1; f <= 1; f++) k.ball(st, x + f * 0.11, y1 + 0.1, 0.12 + 0.2 - Math.abs(f) * 0.05, 0.05, c, 1.7, 6);
      });
    }
    k.box(st, w / 2, attic - 0.18, 0.13, w, 0.14, 0.24, c, 0.012);
  }
  if (kind === 'metal') {
    for (const x of piers) {
      k.box(st, x, foot - 0.05, 0.1, 0.44, attic - foot - 0.1, 0.22, c, 0.015);
      k.box(st, x, attic - 0.5, 0.12, 0.54, 0.14, 0.3, c, 0.02);
      k.box(st, x, foot - 0.05, 0.12, 0.54, 0.3, 0.3, c, 0.02);
    }
    // Dark panels between a window and the one over it.
    const m = metalOf(b);
    for (let s = 1; s < b.storeys - 1; s++)
      for (let i = 0; i < b.bays; i++) {
        const o = holes[s * b.bays + i]!;
        const y0 = o.y + o.h - 0.02;
        const y1 = s === b.storeys - 2 ? attic - 0.12 : holes[(s + 1) * b.bays + i]!.y - 0.06;
        k.box('paint', o.x + o.w / 2, y0, 0.012, o.w + 0.1, y1 - y0, 0.05, m);
        // Step 656: its relief, from near.
        k.fine(() => ironPanel(k, b, o.x + o.w / 2, y0 + 0.02, o.w + 0.06, y1 - y0 - 0.1));
        k.box('paint', o.x + o.w / 2, y1 - 0.07, 0.05, o.w + 0.1, 0.07, 0.1, m, 0.01);
      }
  }
  if (kind === 'arcade') {
    for (const o of holes.slice((b.storeys - 2) * b.bays, (b.storeys - 1) * b.bays)) {
      const [x, y, r] = [o.x + o.w / 2, o.y + o.h, o.w / 2];
      const half = (a: number, z: number, d: number): THREE.BufferGeometry => new THREE.TorusGeometry(a, d, 5, 14, Math.PI).translate(x, y, z);
      k.add('paint', new THREE.CircleGeometry(r, 14, 0, Math.PI).translate(x, y, 0.012), 0x20262b);
      k.add(st, half(r + 0.07, 0.03, 0.075), c);
      k.add(st, half(r + 0.2, 0.02, 0.045), c);
      for (const a of [0.25, 0.5, 0.75]) k.rod('paint', [x, y, 0.02], [x + Math.cos(a * Math.PI) * r, y + Math.sin(a * Math.PI) * r, 0.02], 0.02, b.win.frame, 4);
      k.box('paint', x, y - 0.03, 0.02, o.w, 0.06, 0.04, b.win.frame);
      k.box(st, x, y + r - 0.02, 0.07, 0.2, 0.34, 0.14, c, 0.02);
      for (const s of [-1, 1]) {
        k.box(st, x + s * (r + 0.13), o.y - 0.02, 0.04, 0.24, o.h, 0.08, c, 0.012);
        k.box(st, x + s * (r + 0.13), y - 0.12, 0.05, 0.3, 0.12, 0.12, c, 0.012);
      }
    }
  }
}

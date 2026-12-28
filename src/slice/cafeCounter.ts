import * as THREE from 'three';
import { type Bake, shelfOfBakes } from './bakeryShelf';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { PASTRIES, pastry } from './pastries';
import { till } from './till';

/**
 * GFX-MAP, step 703: what stands along a café's counter after its machine: the grinders, cups to take away one in another
 * with their lids beside them, what is under a dome, and where one pays. Step 704: and the case of cakes before it.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type Span = readonly [from: number, to: number];
export interface Places { machine: Span; grinders?: Span; cups?: Span; bakes: readonly (Span | undefined)[]; till?: Span }

/** From where to where along x each stands, on a counter `cw` long with its middle at m; what has no room is left out. */
export function counterPlaces(m: number, cw: number): Places {
  const end = m + cw / 2;
  const mx = m - Math.min(0.9, cw / 2 - 0.5);
  const grinds = cw > 2.4;
  const pay: Span | undefined = cw > 1.7 ? [end - 0.6, end - 0.12] : undefined;
  const from = pay ? pay[0] : end;
  const free = grinds ? mx + 0.98 : mx + 0.48;
  const cups: Span | undefined = from - free > 0.3 ? [free + 0.02, free + 0.3] : undefined;
  const bakes = [0.75, 1.27].map((x, i): Span | undefined => (m + x + 0.28 < from && m + x - 0.27 > free + (i ? 0 : 0.3) ? [m + x - 0.27 + (i ? 0.02 : 0), m + x + 0.27] : undefined));
  return { machine: [mx - 0.47, mx + 0.47], grinders: grinds ? [mx + 0.5, mx + 0.98] : undefined, cups, bakes, till: pay };
}

const [PAPER, LID] = [0xf4efe2, 0x2a2624];
const BANDS = [0x3f6a58, 0xb5683a, 0x2c4a66, 0x8c2620, 0x4a2a18] as const;

/** Cups and till, on a counter whose top is at y and whose middle runs along z. */
export function counterEnd(k: Kit, shade: Shade, m: number, cw: number, y: number, z: number, look: number): void {
  const p = counterPlaces(m, cw);
  if (p.till) till(k, shade, p.till[0] + 0.17, y, z, look % 97);
  if (!p.cups) return;
  const x = p.cups[0];
  const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
  const band = BANDS[look % BANDS.length]!;
  k.fine(() => {
    const o = new Faces();
    // Upside down, one over another: the lowest shows its band, the rest their rims.
    for (const [i, u] of [0.05, 0.14].entries()) {
      const [cx, cz, n] = [x + u, z - 0.1 + i * 0.03, 4 + ((look + i * 2) % 3)];
      o.turned(cx, cz, [[0.043, y, c(PAPER, 0.8)], [0.041, y + 0.016, c(PAPER, 1.05)], [0.0385, y + 0.0161, c(band, 0.85)], [0.034, y + 0.082, c(band, 1.05)]], 8);
      for (let j = 1; j < n; j++) o.turned(cx, cz, [[0.043, y + 0.076 + j * 0.024, c(PAPER, 0.62)], [0.0425, y + 0.085 + j * 0.024, c(PAPER, 1.08)], [0.036, y + 0.1 + j * 0.024, c(PAPER, 0.72)]], 8);
      o.turned(cx, cz, [[0.036, y + 0.076 + n * 0.024, c(PAPER, 0.9)], [0.029, y + 0.17 + n * 0.024, c(PAPER, 1.05)], [0, y + 0.17 + n * 0.024, c(PAPER, 1.1)]], 8);
    }
    // The lids, and one that is ready to go.
    for (let j = 0; j < 6; j++) o.turned(x + 0.235, z - 0.1, [[0.043, y + j * 0.013, c(LID, 0.7)], [0.04, y + 0.011 + j * 0.013, c(LID, 1.9)], ...(j === 5 ? [[0, y + 0.08, c(LID, 1.6)] as const] : [])], 8);
    o.turned(x + 0.17, z + 0.12, [[0.029, y, c(PAPER, 0.7)], [0.0325, y + 0.03, c(PAPER)], [0.0327, y + 0.0301, c(band, 0.85)], [0.0365, y + 0.07, c(band, 1.05)], [0.0367, y + 0.0701, c(PAPER)], [0.039, y + 0.1, c(PAPER)], [0.043, y + 0.1, c(LID, 0.8)], [0.04, y + 0.113, c(LID, 1.8)], [0.034, y + 0.117, c(LID, 1.2)], [0, y + 0.112, c(LID)]], 8);
    o.put(k);
  });
}

const ROWS: readonly (readonly (Bake | 'tray')[])[] = [['croissants', 'cake'], ['tray', 'rolls'], ['cake', 'tray'], ['rolls', 'jars'], ['tray', 'croissants'], ['cake', 'tray'], ['croissants', 'tray']];

/** Step 706: small cakes of one kind on a tray, three before and two behind. */
function tray(k: Kit, box: (px: number, y: number, pz: number, bw: number, h: number, d: number, c: number) => void, x: number, y: number, z: number, n: number): void {
  box(x, y, z, 0.46, 0.014, 0.24, 0xc8ccd0);
  k.fine(() => {
    const o = new Faces();
    for (let j = 0; j < 5; j++) pastry(o, PASTRIES[n % 4]!, x + (j < 3 ? (j - 1) * 0.14 : (j - 3.5) * 0.14), y + 0.014, z + (j < 3 ? 0.05 : -0.065), n + (n % 4 === 2 ? j : n % 4 === 1 ? 0 : j % 2));
    o.put(k);
  });
  k.afar(() => box(x, y + 0.014, z, 0.4, 0.04, 0.18, [0xd89a48, 0x5a3018, 0xf08cae, 0xe8c890][n % 4]!));
}

/** A glazed case `w` wide on the floor with its back at z, so 0.34 deep: a foot of the counter's paint, two shelves, a light. */
export function cakeCase(k: Kit, shade: Shade, x: number, z: number, w: number, front: number, top: number, look: number): void {
  const [deep, foot, high] = [0.32, 0.3, 1.0];
  const box = (px: number, y: number, pz: number, bw: number, h: number, d: number, c: number): void => k.box('shop', px, y, pz, bw, h, d, c, 0, shade);
  const EDGE = 0xc9a860;
  box(x, 0.05, z + deep / 2, w, foot - 0.05, deep, front);
  box(x, 0, z + deep / 2 - 0.02, w - 0.04, 0.05, deep - 0.05, 0x1c1c1e);
  box(x, high - 0.03, z + deep / 2 + 0.01, w + 0.02, 0.035, deep + 0.02, top);
  k.poly('shop', [[x - w / 2, foot, z + 0.012], [x + w / 2, foot, z + 0.012], [x + w / 2, high - 0.03, z + 0.012], [x - w / 2, high - 0.03, z + 0.012]], 0xf0e6d2);
  k.box('bulb', x, high - 0.044, z + deep - 0.05, w - 0.08, 0.012, 0.02, 0xffe6b8);
  for (const e of [-1, 1]) box(x + e * (w / 2 - 0.01), foot, z + deep - 0.012, 0.02, high - foot - 0.03, 0.02, EDGE);
  box(x, foot, z + deep - 0.012, w, 0.018, 0.02, EDGE);
  const n = Math.max(1, Math.floor((w - 0.06) / 0.6));
  for (const [row, y] of [foot + 0.012, 0.655].entries()) {
    box(x, y - 0.012, z + 0.15, w - 0.03, 0.012, 0.27, row ? 0xe4eeea : 0xf6f2e8);
    for (let i = 0; i < n; i++) {
      const [what, cx, kind] = [ROWS[(look + i * 2) % ROWS.length]![row]!, x + (i - (n - 1) / 2) * 0.6, look + i * 3 + row * 2];
      if (what === 'tray') tray(k, box, cx, y, z + 0.15, kind);
      else shelfOfBakes(k, shade, what, cx, y, z + 0.15, kind % 5);
    }
    // What each is, on a card, and what it costs, which one does not read from here.
    k.fine(() => {
      const o = new Faces();
      for (let i = 0; i < n * 2; i++) {
        const cx = x + (i - (n * 2 - 1) / 2) * 0.3;
        o.quad(cx - 0.034, y, cx + 0.034, y + 0.042, z + deep - 0.03, col(0xfbf6ea));
        o.quad(cx - 0.024, y + 0.026, cx + 0.012 + (i % 2) * 0.01, y + 0.031, z + deep - 0.029, col(0x3a3230));
        o.quad(cx - 0.024, y + 0.011, cx - 0.002, y + 0.018, z + deep - 0.029, col(0x8c2620));
      }
      o.put(k);
    });
  }
  k.fine(() => k.add('glassware', new THREE.PlaneGeometry(w - 0.04, high - foot - 0.05).translate(x, (high + foot) / 2 - 0.006, z + deep - 0.004), 0xffffff));
}

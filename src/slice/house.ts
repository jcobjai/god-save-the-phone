import { LEAVES, doorLeaf } from './doorLeaf';
import * as THREE from 'three';
import { ancon } from './bracket';
import { area, cellarHoles, cellarWindow, hungTroughs } from './cellar';
import { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import { GFX } from '../config';
import { type Opening, sash, wall } from './facade';
import { halo } from './flood';
import type { Building } from './front';
import { bays, creeper } from './greenery';
import type { Kit } from './kit';
import { metalOf, wallLantern } from './wallLantern';

/** Up to where a ground floor goes (m). */
const TOP = 3.98;
const FOOT = 0.5;
const SILL = 0.85;
const HEAD = 2.85;
const CREAM = 0xefe8d8;
const IRON = 0x15171a;
/** Courses of the banded stone: between the plinth and the sills, the sills and the window heads, and over those. */
const COURSES = [[FOOT, SILL, 1], [SILL, HEAD, 6], [HEAD, 3.85, 3]] as const;

/** Front doors: black most of all, then what the estates allow. */
const DOORS = [0x15171a, 0x15171a, 0x15171a, 0x1f3d2f, 0x6a1c1c, 0x1c2f4a, 0xe9e4d6, 0x8c1f1a, 0x4b6478, 0x7d8f7a, 0xc79a2e, 0x4a2a4c] as const;

const dim = (c: number, by: number): number => new THREE.Color(c).multiplyScalar(by).getHex();

/**
 * The ground floor of a front with no shop: a front door and sashes. GFX-MAP, step 119: what a London one has besides, from a
 * stream of its own: banded stone (or stucco over the brick), stonework round the door, railings, a lamp and its light, name plates.
 */
export function house(k: Kit, w: number, b: Building, r: Rng, over: readonly Opening[] = [], eaves = 4): void {
  const own = new Rng(Math.floor(hash01(b.a[0] * 3 + b.b[0], b.a[1] * 3 + b.b[1]) * 0x7fffffff) + 119);
  const holes: Opening[] = [];
  let door = w > 4 ? (r.next() < 0.5 ? 0.6 : w - 1.6) : w / 2 - 0.5;
  if (w > 4 && b.heaped) {
    const room = (x: number): number => Math.min(...b.heaped!.map((h) => Math.abs(h - x - 0.5)));
    if (room(door) < 1.5 && room(w - 1 - door) > room(door)) door = w - 1 - door;
  }
  holes.push({ x: door, y: 0.3, w: 1.0, h: 2.75 });
  for (let x = 0.5; x + 1.1 < w - 0.3; x += 1.7) if (x + 1.1 < door - 0.25 || x > door + 1.25) holes.push({ x, y: SILL, w: 1.1, h: HEAD - SILL });
  const brick = b.wall.startsWith('brick');
  const rendered = brick && own.next() < 0.45 && b.wall !== 'brickPaint';
  // Step 748: what shows of the floor below, from a stream of its own.
  const below = new Rng(Math.floor(hash01(b.a[0] * 11 + b.b[1], b.a[1] * 11 - b.b[0]) * 0x7fffffff) + 748);
  const paints = GFX.cellar.painted;
  const [face, tone] = rendered ? ['stuccoWhite', paints[below.int(paints.length)]!] : [b.wall, b.wallColor];
  const cellars = below.next() < GFX.cellar.share ? cellarHoles(holes.slice(1), FOOT) : [];
  wall(k, face, 0, w, 0, TOP, [...holes, ...cellars], tone);
  if (!brick || rendered) banded(k, w, [...holes, ...cellars], face, tone);
  for (const o of cellars) cellarWindow(k, o, b.win.frame, below.next());
  k.moulding(b.trim, 0, w, 3.86, 0, [[0, 0], [0.06, 0.02], [0.09, 0.06], [0.09, 0.12], [0, 0.14]], b.trimColor);
  // (Step 329: no bricks over a window in render, whatever is upstairs.)
  const dress = b.win.dress === 'pediment' ? 'architrave' : rendered && (b.win.dress === 'flat' || b.win.dress === 'arch') ? 'plain' : b.win.dress;
  for (const o of holes.slice(1)) sash(k, o, { ...b.win, guard: false, dress }, r);
  // The door: panels, a fanlight, a step, a knocker, a number.
  const d = holes[0]!;
  const mid = d.x + 0.5;
  r.int(5); // Drawn as before, so that nothing after it changes.
  const c = DOORS[own.int(DOORS.length)]!;
  const lit = own.next() < 0.7;
  // Step 373: which door, from a stream of its own.
  const leaf = new Rng(Math.floor(hash01(b.a[1] * 7 + b.b[0], b.a[0] * 7 - b.b[1]) * 0x7fffffff) + 373);
  const bells = r.next() < 0.6;
  const number = 1 + own.int(98);
  k.box('granite', mid, 0, 0.12, 1.3, 0.15, 0.4, 0xa8a49c, 0.01);
  k.box('granite', mid, 0.15, 0.02, 1.1, 0.15, 0.26, 0xb0aca4, 0.01);
  k.move(mid, 0.3, -0.12, () => {
    doorLeaf(k, leaf.int(LEAVES.length), c, number, lit);
    // The frame it hangs in: the opening is a hand wider than the door.
    for (const s of [-1, 1]) k.box('gloss', s * 0.485, 0, 0.01, 0.055, 2.16, 0.12, 0xf0ede4, 0.004);
    k.add('glass', new THREE.CircleGeometry(0.46, 24, 0, Math.PI).translate(0, 2.2, 0));
    for (let i = 1; i < 6; i++) k.rod('paint', [0, 2.2, 0.01], [Math.cos((i * Math.PI) / 6) * 0.46, 2.2 + Math.sin((i * Math.PI) / 6) * 0.46, 0.01], 0.008, 0xf0ede4);
    // The hall behind the fanlight, and the wall the fan is cut in.
    // (Step 449: brightest by the lamp that hangs in it.)
    k.add(lit ? 'roomLit' : 'room', new THREE.PlaneGeometry(1.4, 1, 6, 4).translate(0, 2.5, -0.3), 0xf0d8a8, (p) => 0.42 + 0.68 * Math.exp(-(p.x * p.x + (p.y - 2.5) ** 2) / 0.09));
    const s = new THREE.Shape([[-0.5, 2.15], [-0.46, 2.15], ...Array.from({ length: 13 }, (_, i) => [-Math.cos((i * Math.PI) / 12) * 0.46, 2.2 + Math.sin((i * Math.PI) / 12) * 0.46]), [0.46, 2.15], [0.5, 2.15], [0.5, 2.75], [-0.5, 2.75]].map(([x, y]) => new THREE.Vector2(x, y)));
    k.add('paint', new THREE.ShapeGeometry(s).translate(0, 0, 0.004), 0xf0ede4);
  });
  doorcase(k, mid, own.int(3), brick ? 'stuccoWhite' : b.trim, brick ? CREAM : b.trimColor);
  const railed = w > 4 && own.next() < 0.55;
  if (railed && !b.heaped && !b.close) railings(k, w, mid, cellars.length > 0, below);
  // The lamp, on whichever side there is wall for it.
  const side = mid + 0.95 > w - 0.15 ? -1 : mid - 0.95 < 0.15 ? 1 : own.next() < 0.5 ? -1 : 1;
  const x = mid + side * 0.92;
  // (Step 678: of iron, or of brass, or of copper gone green.)
  wallLantern(k, x, 2.21, { r: 0.1, out: 0.24, roof: metalOf(b.a[0] + b.b[1] * 3), iron: IRON, mat: 'iron' });
  halo(k, x, 2.3, 0.05, w, undefined, holes.slice(1));
  // The bells of the flats, on one plate under the lamp.
  if (bells) bellPlate(k, mid + side * 0.86, 2 + own.int(4));
  // Step 320: what grows there, from a stream of its own again.
  const grown = new Rng(Math.floor(hash01(b.b[0] * 5 + b.a[1], b.a[0] * 5 - b.b[1]) * 0x7fffffff) + 320);
  const [tubbed, crept] = [grown.next() < GFX.greenery.tubbed, grown.next() < GFX.greenery.crept];
  if (tubbed && !railed && !b.heaped && !b.close) bays(k, w, mid, grown);
  // A creeper goes up on the side the lamp is not.
  const foot = mid - side * 0.86;
  if (crept && foot > 0.3 && foot < w - 0.3) creeper(k, w, foot, [...holes, ...over], eaves, grown);
}

/** A brass plate with a bell push and a name card for each of `n` flats. */
function bellPlate(k: Kit, x: number, n: number): void {
  const h = 0.05 + n * 0.055;
  // (Step 675: a plate, not a box: it stood nine centimetres out from the wall.)
  k.box('brass', x, 1.68 - h, 0.02, 0.13, h, 0.04, 0xa8863c, 0.006);
  k.fine(() => {
    for (const [u, y] of [[-0.056, 1.671], [0.056, 1.671], [-0.056, 1.689 - h], [0.056, 1.689 - h]] as const) k.add('brass', new THREE.CircleGeometry(0.004, 6).translate(x + u, y, 0.0415), 0x5a4620);
    for (let i = 0; i < n; i++) {
      const y = 1.63 - i * 0.055;
      k.add('brass', new THREE.CylinderGeometry(0.009, 0.012, 0.01, 10).rotateX(Math.PI / 2).translate(x + 0.04, y, 0.045), 0xe8d9a8);
      k.box('paint', x - 0.018, y - 0.014, 0.041, 0.066, 0.028, 0.004, 0xe9e4d6);
      // A name on each, too small to read.
      k.box('paint', x - 0.024 + hash01(i, Math.round(x * 97)) * 0.008, y - 0.002, 0.0436, 0.03, 0.004, 0.001, 0x807a6e);
    }
  });
}

/** Broad courses with a groove between them, wherever there is wall. */
function banded(k: Kit, w: number, holes: readonly Opening[], mat: string, color: number): void {
  const runs = (y0: number, y1: number): [number, number][] => {
    let left: [number, number][] = [[0, w]];
    for (const h of holes) {
      if (h.y + h.h <= y0 + 0.01 || h.y >= y1 - 0.01) continue;
      left = left.flatMap(([p, q]): [number, number][] => [[p, Math.min(q, h.x)], [Math.max(p, h.x + h.w), q]]);
      left = left.filter(([p, q]) => q - p > 0.03);
    }
    return left;
  };
  const deep = dim(color, 0.66);
  for (const [y0, y1, n] of COURSES) {
    const h = (y1 - y0) / n;
    for (let i = 0; i < n; i++)
      for (const [p, q] of runs(y0 + i * h, y0 + (i + 1) * h)) {
        k.box(mat, (p + q) / 2, y0 + i * h, 0.006, q - p, h, 0.012, deep);
        k.box(mat, (p + q) / 2, y0 + i * h + 0.03, 0.018, q - p, h - 0.03, 0.036, color);
      }
  }
  for (const [p, q] of runs(0, FOOT)) k.box(mat, (p + q) / 2, 0, 0.03, q - p, FOOT, 0.06, dim(color, 0.85));
}

/** Stone round a door whose middle is at `x`: 0 pilasters and a pediment, 1 a hood on brackets, 2 an arch with a keystone. */
export function doorcase(k: Kit, x: number, kind: number, mat: string, color: number): void {
  if (kind !== 1)
    for (const s of [-1, 1]) {
      k.box(mat, x + s * 0.6, 0, 0.07, 0.22, 0.32, 0.14, color, 0.01);
      k.box(mat, x + s * 0.6, 0.32, 0.055, 0.17, kind ? 2.1 : 2.68, 0.11, color, 0.008);
      k.box(mat, x + s * 0.6, kind ? 2.42 : 3.0, 0.07, 0.23, 0.08, 0.14, color, 0.01);
    }
  if (kind === 0) {
    k.box(mat, x, 3.08, 0.07, 1.42, 0.2, 0.14, color, 0.008);
    k.box(mat, x, 3.28, 0.12, 1.56, 0.06, 0.24, color, 0.01);
    const tri = new THREE.Shape([new THREE.Vector2(-0.7, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(0, 0.36)]);
    k.add(mat, new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).translate(x, 3.34, 0), dim(color, 0.9));
    for (const s of [-1, 1]) k.move(x + s * 0.39, 3.5, 0.12, () => k.box(mat, 0, 0, 0, 0.88, 0.06, 0.24, color, 0.01), 0, 0, -s * Math.atan2(0.4, 0.78));
  } else if (kind === 1) {
    for (const s of [-1, 1]) {
      k.box(mat, x + s * 0.58, 0.32, 0.03, 0.14, 2.8, 0.06, color, 0.008);
      // Step 592: on scrolls, where there were three steps.
      ancon(k, mat, x + s * 0.58, 2.72, 0, 0.14, 0.48, 0.42, color);
    }
    k.box(mat, x, 3.2, 0.26, 1.6, 0.07, 0.52, color, 0.01);
    k.fine(() => { for (let i = 0; i < 13; i++) k.box(mat, x + (i - 6) * 0.118, 3.14, 0.44, 0.06, 0.06, 0.06, dim(color, 0.92)); });
    k.box(mat, x, 3.27, 0.29, 1.68, 0.06, 0.58, color, 0.015);
  } else {
    // Voussoirs round the fan, and the keystone.
    voussoirs(k, mat, x, 2.5, color);
  }
}

/** Step 380: nine wedges of stone round a half circle, each with its cheeks to its neighbours', a dark joint between, the key standing up and out. */
function voussoirs(k: Kit, mat: string, x: number, y: number, color: number): void {
  const [r0, r1, n, joint] = [0.5, 0.74, 9, 0.0035];
  const ring = (a: number, r: number, z: number): [number, number, number] => [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
  const step = Math.PI / n;
  for (let i = 0; i < n; i++) {
    const key = i === (n - 1) / 2;
    const [p, q, z] = [key ? r0 - 0.03 : r0, key ? r1 + 0.07 : r1, key ? 0.17 : 0.11];
    const tone = dim(color, key ? 1 : 0.92 + ((i * 5) % 4) * 0.025);
    const at = [0, 0.5, 1].map((t) => (i + t) * step + (t === 0 ? joint / r1 : t === 1 ? -joint / r1 : 0));
    for (let j = 0; j < 2; j++) {
      const [a, b] = [at[j]!, at[j + 1]!];
      k.poly(mat, [ring(a, p, z), ring(a, q, z), ring(b, q, z), ring(b, p, z)], tone);
      k.poly(mat, [ring(a, q, z), ring(a, q, 0), ring(b, q, 0), ring(b, q, z)], tone);
      k.poly(mat, [ring(a, p, 0), ring(a, p, z), ring(b, p, z), ring(b, p, 0)], dim(tone, 0.8));
      // What the joints show.
      k.fine(() => k.poly(mat, [ring(i * step + (j * step) / 2, r0, 0.1), ring(i * step + (j * step) / 2, r1, 0.1), ring(i * step + ((j + 1) * step) / 2, r1, 0.1), ring(i * step + ((j + 1) * step) / 2, r0, 0.1)], dim(color, 0.5)));
    }
    if (!key) continue;
    for (const [a, turn] of [[at[0]!, 1], [at[2]!, -1]] as const) {
      const cheek = [ring(a, p, 0), ring(a, q, 0), ring(a, q, z), ring(a, p, z)];
      k.poly(mat, turn > 0 ? cheek : cheek.reverse(), dim(tone, 0.85));
    }
  }
}

/** Iron ones on a stone kerb before the windows, open at the door. */
function railings(k: Kit, w: number, door: number, dug: boolean, r: Rng): void {
  const z = 0.36;
  const hung = r.next() < GFX.cellar.hung;
  const planting = r.int(GFX.windowBox.plantings.length);
  for (const [p, q] of [[0.12, door - 0.8], [door + 0.8, w - 0.12]] as const) {
    if (q - p < 0.7) continue;
    if (dug) area(k, p, q, z);
    if (hung) hungTroughs(k, p, q, z, planting, r);
    k.box('granite', (p + q) / 2, 0, z, q - p, 0.1, 0.16, 0x9c988f, 0.01);
    for (const y of [0.2, 0.98]) k.box('iron', (p + q) / 2, y, z, q - p, 0.028, 0.03, IRON);
    const n = Math.round((q - p) / 0.15);
    for (let i = 0; i <= n; i++) {
      const [x, post] = [p + 0.02 + ((q - p - 0.04) * i) / n, i === 0 || i === n];
      if (post) k.box('iron', x, 0.1, z, 0.05, 1.08, 0.05, IRON);
      else k.rod('iron', [x, 0.1, z], [x, 1.1, z], 0.01, IRON, 4);
      k.fine(() => k.add('iron', new THREE.OctahedronGeometry(post ? 0.045 : 0.024).scale(1, post ? 1 : 2, 1).translate(x, post ? 1.21 : 1.13, z), IRON));
    }
  }
}

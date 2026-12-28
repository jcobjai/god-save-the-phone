import * as THREE from 'three';
import { GFX } from '../config';
import { GROUND, KERB, baysAlong, storeysOver } from '../map/frontGrid';
import { hash01 } from '../map/geom2d';
import { Rng } from '../core/rng';
import { type Opening, wall } from './facade';
import type { Building } from './front';
import { entrance } from './entrance';
import type { Kit } from './kit';
import { halo } from './flood';
import { lodger } from './lodger';
import { STATUES, crest, statue } from './statues';
import { slatted } from './slats';

/** The front of a modern block (GFX-MAP, step 99): what the plain house front of its `Building` gives way to. */
export interface Office {
  /** A frame of precast concrete with a wide window in each bay, or a wall of glass hung on thin metal. */
  kind: 'frame' | 'curtain';
  bays: number;
  storeys: number;
  /** The concrete's own tint, the window metal, and the panels under the windows. */
  tint: number;
  metal: number;
  panel: number;
  /** Step 309: how deep the hall behind its ground floor is (m); undefined: a shallow bay behind each window. */
  hall?: number;
  /** The hall goes on behind the front round the corner, at the start and at the end. */
  open?: [boolean, boolean];
  /** And there: so much of each end (m) is before the hall of that front. */
  given?: [number, number];
  /** Step 340: with no hall, how far (m) the shallow bays draw in to the back at each end, where the building's corner is sharp. */
  pinch?: [number, number];
}

const PARAPET = 0.75;
/** How far in a room goes (m). */
export const DEPTH = 1.8;

/** How a front of `w` m by `h` m is divided and coloured; `seed`: which of the looks. */
export function officeOf(family: 'concrete' | 'glass', h: number, w: number, seed: number): Office {
  const O = GFX.office;
  const kind = family === 'glass' ? 'curtain' : 'frame';
  const of = <T>(list: readonly T[], salt: number): T => list[Math.floor(hash01(seed, salt) * list.length)]!;
  return {
    kind,
    bays: baysAlong(family, w),
    storeys: storeysOver(family, h),
    tint: of(O.tints, 71),
    metal: of(O.metals, 72),
    panel: of(O.panels[kind], 73),
  };
}

const tone = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();

/** One floor's room behind a bay: a pale ceiling with strip lights, a far wall, now and then a blind, a desk with its screens. */
function room(k: Kit, x: number, y: number, w: number, h: number, lit: boolean, r: Rng, deep: number, z = -0.2): void {
  const ROOM = deep + z;
  const mat = lit ? 'workLit' : 'room';
  const paint = [0xd9dad6, 0xcfd3d2, 0xe2ddd2, 0xb9c0c2][r.int(4)]!;
  const back = z - ROOM;
  // Step 293: a lit one's walls have the strips' light: most at the head, less to the floor and in the corners.
  const [top, floor] = GFX.office.walls;
  const fall = (v: THREE.Vector3): number => {
    if (!lit) return 1;
    const up = Math.min(1, Math.max(0, (v.y - y) / h));
    const deep = Math.abs((v.z - z) / ROOM + 0.53) * 2;
    return (floor + (top - floor) * up * up) * (1 - 0.22 * deep * deep);
  };
  const [across, high] = lit ? [2, 3] : [1, 1];
  k.poly(mat, [[x, y + h, back], [x + w, y + h, back], [x + w, y + h, z], [x, y + h, z]], paint);
  k.poly(mat, [[x, y, z], [x + w, y, z], [x + w, y, back], [x, y, back]], 0x5c5f60);
  for (const [s, q] of [[x, 1], [x + w, -1]] as const) {
    k.add(mat, new THREE.PlaneGeometry(ROOM, h, across, high).rotateY((q * Math.PI) / 2).translate(s, y + h / 2, z - ROOM / 2), tone(paint, 0.66), fall);
  }
  if (lit) for (const d of [0.35, 0.72]) k.poly('strip', [[x + w * 0.15, y + h - 0.02, z - ROOM * d - 0.09], [x + w * 0.85, y + h - 0.02, z - ROOM * d - 0.09], [x + w * 0.85, y + h - 0.02, z - ROOM * d + 0.09], [x + w * 0.15, y + h - 0.02, z - ROOM * d + 0.09]], 0xffffff);
  const what = r.next();
  // Step 310: the wall behind in a colour of the firm's in some, and what hangs on it. Of its own draws: nothing else is drawn anew.
  const own = (n: number): number => hash01(Math.floor(what * 1e6), n);
  const P = GFX.office.people;
  const firm = own(1) < P.painted ? P.walls[Math.floor(own(2) * P.walls.length)]! : tone(paint, 0.8);
  k.add(mat, new THREE.PlaneGeometry(w, h, 1, high).translate(x + w / 2, y + h / 2, back), firm, fall);
  const on = (a: number, b: number, c: number, d: number, off: number, color: number): void => k.add(mat, new THREE.PlaneGeometry(b - a, d - c, 1, d - c > 1 ? high : 1).translate(x + (a + b) / 2, y + (c + d) / 2, back + off), color, fall);
  if (deep > 1.3) k.fine(() => {
    const hung = own(3);
    const at = w * (0.3 + 0.4 * own(4));
    if (hung < 0.35) {
      // A white board, and what everybody thought of at once.
      on(at - 0.55, at + 0.55, 1.0, 1.75, 0.02, 0x9aa0a4);
      on(at - 0.52, at + 0.52, 1.03, 1.72, 0.03, 0xf4f5f3);
      for (let i = 0; i < 7; i++) { const [a, b] = [at - 0.45 + 0.8 * own(20 + i), 1.1 + 0.5 * own(30 + i)]; on(a, a + 0.09, b, b + 0.09, 0.034, P.notes[i % P.notes.length]!); }
    } else if (hung < 0.65) {
      for (const s of [0.95, 1.35, 1.75]) {
        on(at - 0.6, at + 0.6, s - 0.03, s, 0.05, 0x5a4636);
        for (let i = 0; i < 9; i++) if (own(40 + i + s * 100) < 0.75) on(at - 0.55 + i * 0.12, at - 0.45 + i * 0.12, s, s + 0.2 + 0.08 * own(60 + i), 0.04, P.files[Math.floor(own(70 + i + s * 10) * P.files.length)]!);
      }
    } else if (hung < 0.85) {
      on(at - 0.42, at + 0.42, 0, 2.08, 0.02, 0x4a4238);
      on(at - 0.37, at + 0.37, 0, 2.03, 0.03, 0x9c7d58);
    }
  });
  if (lit && deep > 1.3 && what >= 0.3 && own(5) < P.share) k.fine(() => lodger(k, { x: x + w * (0.25 + 0.5 * own(6)), y, z: z - 0.42, lamp: new THREE.Vector3(x + w / 2, y + h, z - ROOM * 0.45), color: 0xffffff, seed: Math.floor(own(7) * 1e6), mat, power: P.power }));
  if (what < 0.3) {
    const drop = h * (0.2 + r.next() * 0.65);
const c = [0xe4e2da, 0xc9ccd0, 0xd9cfb8][r.int(3)]!;
    // Step 201: at the glass, where the sky lights it; in slats, every other one in the shade of the one above.
    // Step 293: with the light on behind it, by the lamps in the ceiling: `blind` of its cloth at the head and at the sill.
    const [head, sill] = GFX.office.blind;
    const by = (v: THREE.Vector3): number => (lit ? sill + (head - sill) * Math.max(0, (v.y - y) / h) : 1);
    slatted(k, lit, x + 0.04, x + w - 0.04, y + h - drop, y + h, z - 0.03, c, by);
  } else if (what < 0.75 && deep > 1.3) {
    k.box(mat, x + w / 2, y + 0.02, z - 0.75, w * 0.86, 0.05, 0.6, 0xcbb894);
    for (const s of w > 1.8 ? [0.3, 0.68] : [0.5]) k.box(mat, x + w * s, y + 0.16, z - 0.62, 0.5, 0.32, 0.04, 0x1b1d20);
    // One left on, or in use, on the desk behind.
    if (own(8) < P.screens) k.fine(() => {
      const s = x + w * (0.3 + 0.4 * own(9));
      k.box(mat, s, y + 0.1, back + 0.4, 0.62, 0.4, 0.04, 0x141618);
      k.poly('strip', [[s - 0.28, y + 0.14, back + 0.43], [s + 0.28, y + 0.14, back + 0.43], [s + 0.28, y + 0.46, back + 0.43], [s - 0.28, y + 0.46, back + 0.43]], lit ? 0x46607c : 0x2c4664);
    });
  } else if (what >= 0.75 && what < 0.85 && deep > 0.85) {
    fronds(k, x + w * 0.78, Math.max(z - 0.55, back + 0.4), 0.95, r, y - 0.1, mat);
  }
}

/** Glass, hung not quite true. */
function pane(k: Kit, x: number, y: number, w: number, h: number, z: number, r: Rng): void {
  const t = GFX.office.tilt;
  k.add('paneGlass', new THREE.PlaneGeometry(w, h).rotateX((r.next() - 0.5) * t).rotateY((r.next() - 0.5) * t).translate(x + w / 2, y + h / 2, z));
}

/** A pane in its metal frame, with an opening light at one side. */
function light(k: Kit, x: number, y: number, w: number, h: number, metal: number, z: number, split: number, r: Rng): void {
  const t = 0.06;
  for (const s of [x + t / 2, x + w - t / 2]) k.box('paint', s, y, z, t, h, 0.09, metal);
  for (const s of [y, y + h - t]) k.box('paint', x + w / 2, s, z, w, t, 0.09, metal);
  if (split > 0) k.box('paint', x + w * split, y, z, 0.05, h, 0.08, metal);
  pane(k, x + t / 2, y + t / 2, w - t, h - t, z, r);
}

/** Everything of the front above the shop, and the ground floor too where there is none (`shop` false). */
export function office(k: Kit, w: number, b: Building, o: Office, r: Rng, ground: 'shop' | 'lobby' | 'side'): void {
  const O = GFX.office;
  const top = b.h - KERB;
  const eaves = top - PARAPET;
  const each = (eaves - GROUND) / o.storeys;
  const edge = 0.3;
  const bay = (w - edge * 2) / o.bays;
  // People leave the lights on a run of rooms at a time.
  let on = r.next() < O.lit;
  const lit = (): boolean => {
    if (r.next() < 0.45) on = r.next() < O.lit;
    return on;
  };
  if (o.kind === 'frame') {
    const pier = O.pier;
    const wide = bay - pier;
    const holes: Opening[] = [];
    for (let s = 0; s < o.storeys; s++) for (let i = 0; i < o.bays; i++) holes.push({ x: edge + bay * i + pier / 2, y: GROUND + s * each + O.sill, w: wide, h: each - O.sill - O.head });
    wall(k, b.wall, 0, w, GROUND - 0.12, top, holes, o.tint);
    holes.forEach((q, i) => {
      light(k, q.x, q.y, q.w, q.h, o.metal, -0.11, i % 2 ? 0.3 : 0.7, r);
      room(k, q.x, q.y, q.w, q.h, lit(), r, b.win.deep ?? DEPTH);
      // The panel under it, and a sill to throw the rain off.
      k.box('paint', q.x + q.w / 2, q.y - O.sill + 0.06, 0.012, q.w, O.sill - 0.14, 0.03, o.panel);
      k.box('paint', q.x + q.w / 2, q.y - 0.05, 0.03, q.w, 0.05, 0.1, o.metal);
    });
    // The frame stands out in front of all that, floor by floor and pier by pier.
    for (let i = 0; i <= o.bays; i++) k.box(b.wall, edge + bay * i, GROUND, 0.09, pier, eaves - GROUND, 0.18, o.tint);
    for (let s = 0; s <= o.storeys; s++) k.box(b.wall, w / 2, GROUND + s * each - 0.12, 0.07, w, 0.24, 0.14, o.tint);
  } else {
    wall(k, b.wall, 0, edge, GROUND - 0.12, eaves, [], o.tint);
    wall(k, b.wall, w - edge, w, GROUND - 0.12, eaves, [], o.tint);
    wall(k, b.wall, 0, w, eaves, top, [], o.tint);
    const z = -0.06;
    for (let s = 0; s < o.storeys; s++) {
      const y = GROUND + s * each;
      // The floor and what hangs under it, behind a band of coloured glass.
      k.box('gloss', w / 2, y - 0.02, z - 0.02, w - edge * 2, O.band, 0.05, o.panel);
      k.box('paint', w / 2, y + O.band - 0.02, z + 0.02, w - edge * 2, 0.05, 0.07, o.metal);
      for (let i = 0; i < o.bays; i++) {
        const x = edge + bay * i;
        pane(k, x, y + O.band, bay, each - O.band, z, r);
        room(k, x, y + O.band, bay, each - O.band - 0.02, lit(), r, b.win.deep ?? DEPTH, z - 0.06);
      }
    }
    for (let i = 0; i <= o.bays; i++) k.box('paint', edge + bay * i, GROUND - 0.05, 0.02, 0.06, eaves - GROUND + 0.05, 0.16, o.metal);
    k.box('paint', w / 2, eaves - 0.06, 0.03, w - edge * 2, 0.12, 0.18, o.metal);
    k.box('paint', w / 2, GROUND - 0.14, 0.03, w, 0.14, 0.16, o.metal);
  }
  // A thin metal coping; behind it the lift's motor room and a rail for whoever sees to it.
  k.box(b.wall, w / 2, eaves, -0.2, w, PARAPET, 0.36, o.tint);
  k.box('paint', w / 2, top, -0.17, w + 0.04, 0.05, 0.46, o.metal);
  const wide = Math.min(w * 0.45, 5);
  const at = w * (0.35 + r.next() * 0.3);
  k.box('paint', at, top - 0.4, -2.3, wide, 2.2, 1.5, 0x8d9296);
  for (let i = 0; i < 6; i++) k.box('paint', at, top + 0.35 + i * 0.22, -1.53, wide * 0.8, 0.09, 0.05, 0x5d6266);
  k.fine(() => {
    k.rod('iron', [0.1, top + 0.85, -0.5], [w - 0.1, top + 0.85, -0.5], 0.02, 0x9a9ea2, 6);
    for (let x = 0.1; x <= w; x += Math.max(1.6, (w - 0.2) / 8)) k.rod('iron', [x, top, -0.5], [x, top + 0.85, -0.5], 0.018, 0x9a9ea2, 6);
  });
  if (ground === 'lobby') lobby(k, w, b, o, r);
  if (ground === 'side') yard(k, w, b, o);
}

/** The way in: glass from floor to ceiling between the piers, a pair of doors under a canopy, somebody's desk behind. */
function lobby(k: Kit, w: number, b: Building, o: Office, r: Rng): void {
  const n = Math.max(1, Math.round((w - 0.6) / 2.6));
  const each = (w - 0.6) / n;
  const pier = Math.min(0.34, each * 0.2);
  const holes = Array.from({ length: n }, (_, i): Opening => ({ x: 0.3 + each * i + pier / 2, y: 0.12, w: each - pier, h: 3.1 }));
  wall(k, b.wall, 0, w, 0, GROUND, holes, o.tint);
  const door = Math.floor(n / 2);
  const lift = door > 0 ? door - 1 : door + 1;
  holes.forEach((q, i) => {
    light(k, q.x, q.y, q.w, q.h, o.metal, -0.11, i === door ? 0.5 : 0, r);
    if (i === door) {
      for (const s of [-0.07, 0.07]) k.rod('chrome', [q.x + q.w / 2 + s, 0.9, -0.03], [q.x + q.w / 2 + s, 1.6, -0.03], 0.016, 0xd8dadc, 8);
      k.box('paint', q.x + q.w / 2, 2.35, -0.11, q.w - 0.1, 0.06, 0.09, o.metal);
      k.box('paint', q.x + q.w / 2, 2.95, 0.28, q.w + 0.5, 0.14, 0.62, o.metal);
    }
    if (o.hall || o.given) return;
    const bay = (): void => shallowBay(k, q, i, i === door, i === lift, r);
    if (o.pinch) k.narrowing(0.3, w - 0.3, DEPTH, o.pinch[0], o.pinch[1], bay);
    else bay();
  });
  k.box('granite', w / 2, 0, 0.02, w, 0.12, 0.08, 0x8f8b84);
  entrance(k, w, b, holes, door, GROUND, o.metal);
  if (o.hall) hall(k, Math.max(0.3, o.given?.[0] ?? 0), w - Math.max(0.3, o.given?.[1] ?? 0), o.hall, holes[door]!.x + holes[door]!.w / 2, r, o.open ?? [false, false]);
}

/** What is behind one window with no hall: stone, a spot or two, a lift or something in a pot. */
function shallowBay(k: Kit, q: Opening, i: number, door: boolean, lift: boolean, r: Rng): void {
  const { slab, spots, lift: [lw, lh] } = GFX.office.lobby;
  // Polished stone inside, and lit all night for the porter.
  const back = -DEPTH;
  k.poly('workLit', [[q.x, q.y, back], [q.x + q.w, q.y, back], [q.x + q.w, q.y + q.h, back], [q.x, q.y + q.h, back]], i % 2 ? 0xa89c8a : 0x9a8f7e);
  k.poly('room', [[q.x, q.y, -0.2], [q.x + q.w, q.y, -0.2], [q.x + q.w, q.y, back], [q.x, q.y, back]], 0xb8b4ab);
  k.poly('workLit', [[q.x, q.y + q.h, back], [q.x + q.w, q.y + q.h, back], [q.x + q.w, q.y + q.h, -0.2], [q.x, q.y + q.h, -0.2]], 0xe8e4da);
  for (const [s, f] of [[q.x, 1], [q.x + q.w, -1]] as const) {
    const [u, v] = f > 0 ? [-0.2, back] : [back, -0.2];
    k.poly('room', [[s, q.y, u], [s, q.y, v], [s, q.y + q.h, v], [s, q.y + q.h, u]], 0x8d867a);
  }
  // The stone is in slabs, with a spot or two over it; and one bay has the lift, going nowhere for the moment.
  const flat = (mat: string, x0: number, x1: number, y0: number, y1: number, z: number, c: number): void => k.poly(mat, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], c);
  for (let x = q.x + slab[0]; x < q.x + q.w - 0.1; x += slab[0]) flat('room', x - 0.008, x + 0.008, q.y, q.y + q.h, back + 0.006, 0x4a4238);
  for (let y = q.y + slab[1]; y < q.y + q.h - 0.1; y += slab[1]) flat('room', q.x, q.x + q.w, y - 0.008, y + 0.008, back + 0.006, 0x4a4238);
  for (let n = 0; n < spots; n++) {
    const [x, y, z] = [q.x + (q.w * (n + 0.5)) / spots, q.y + q.h - 0.012, back * 0.62];
    k.poly('strip', [[x - 0.07, y, z - 0.07], [x + 0.07, y, z - 0.07], [x + 0.07, y, z + 0.07], [x - 0.07, y, z + 0.07]], 0xfff0d6);
  }
  if (lift && q.w > lw * 2 + 0.3) {
    const m = q.x + q.w / 2;
    flat('room', m - lw - 0.09, m + lw + 0.09, q.y, q.y + lh + 0.09, back + 0.012, 0x2c2a28);
    for (const s of [-1, 1]) flat('workLit', m + (s * lw) / 2 - lw / 2 + 0.006, m + (s * lw) / 2 + lw / 2 - 0.006, q.y, q.y + lh, back + 0.02, 0xb4b8bb);
    flat('strip', m - 0.09, m + 0.09, q.y + lh + 0.16, q.y + lh + 0.24, back + 0.02, 0xc8461e);
  }
  if (door) return;
  if (r.next() < 0.5) {
    k.box('room', q.x + q.w / 2, q.y, -1.2, q.w * 0.7, 1.05, 0.45, 0x5a4636);
  } else {
    // Step 749: leaves, where there was a ball. Of its own draws.
    fronds(k, q.x + q.w * 0.7, -0.75, 1.15, new Rng(Math.round(q.x * 100) + i), q.y, 'room');
  }
}

/** What a hall is lined and furnished with: the wall behind the desk, the other walls, the floor, the desk, the seats. */
const HALLS = [
  { slats: true, back: 0x8a5c38, wall: 0xe4e0d6, floor: 0xa8a49a, desk: 0xe9e6de, seat: 0x2f5a52 },
  { slats: false, back: 0xc9bda6, wall: 0xdcd6c8, floor: 0x8e8a82, desk: 0x5a3f2a, seat: 0x9a4a2c },
  { slats: true, back: 0x3a4048, wall: 0xd6d8d8, floor: 0xb4b2aa, desk: 0xc9a468, seat: 0x3a4c74 },
  { slats: false, back: 0x37584e, wall: 0xe8e3d6, floor: 0x9c968a, desk: 0xf0ece2, seat: 0xb98a2e },
] as const;

/** A plant in a pot: long leaves that rise and hang over. */
export function fronds(k: Kit, x: number, z: number, high: number, r: Rng, y = 0.12, mat = 'workLit'): void {
  k.tube(mat, x, y, z, 0.2, 0.15, 0.42, 0xd8d4ca, 12);
  k.tube(mat, x, y + 0.4, z, 0.18, 0.18, 0.02, 0x3a2c20, 12);
  const turn = r.next() * 6;
  for (let i = 0; i < 13; i++) {
    const a = turn + i * 2.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const up = high * (0.6 + 0.4 * r.next());
    const out = 0.16 + 0.36 * r.next();
    const wide = 0.045 + 0.02 * r.next();
    // Step 481: the outer ones bend right over; each has a rib, a lit half and one in shade, and is widest before the middle.
    const bend = i < 6 ? 0.75 : 0.36;
    const at = (t: number, q: number): [number, number, number] => [x + c * out * t * t * (0.7 + bend) - s * q, y + 0.4 + up * (t - bend * t * t * t) - Math.abs(q) * 0.35, z + s * out * t * t * (0.7 + bend) + c * q];
    const green = [0x46693a, 0x365a32, 0x587546, 0x2c5236][i % 4]!;
    k.fine(() => {
      const n = 6;
      const w = (t: number): number => wide * Math.max(0.12, Math.sin(Math.PI * t ** 0.75)) * (t === 1 ? 0 : 1);
      for (let q = 0; q < n; q++) {
        const [t, u] = [q / n, (q + 1) / n];
        for (const side of [-1, 1]) {
          const shade = (side > 0 ? 1.06 : 0.8) * (0.62 + 0.38 * Math.min(1, u * 1.6));
          const edge = [at(t, 0), at(t, side * w(t)), at(u, side * w(u)), at(u, 0)];
          k.poly(mat, q === n - 1 ? edge.slice(0, 3) : edge, tone(green, shade));
        }
      }
    });
    k.afar(() => {
      k.poly(mat, [at(0, -wide * 0.4), at(0, wide * 0.4), at(0.55, wide), at(0.55, -wide)], tone(green, 0.75));
      k.poly(mat, [at(0.55, -wide), at(0.55, wide), at(1, 0)], green);
    });
  }
}

/** Step 322: one side wall of a hall, at `x`, looking `s` (1: to +x). */
function sideWall(k: Kit, x: number, s: 1 | -1, deep: number, L: (typeof HALLS)[number]): void {
  const { slab, courses, tones, joint, clear } = GFX.office.lobby.side;
  const [y0, y1, z0, z1] = [0.12, 3.24, -0.2, -deep + 0.06];
  const n = Math.max(1, Math.round((z0 - z1) / slab));
  const each = (z0 - z1) / n;
  const face = (a: number, b: number, c: number, d: number, out: number, color: number, mat = 'workLit'): void => {
    const [u, v] = s > 0 ? [a, b] : [b, a];
    k.poly(mat, [[x + s * out, c, u], [x + s * out, c, v], [x + s * out, d, v], [x + s * out, d, u]], color);
  };
  // The dressed bay: past the first slab, two slabs of it where there are four.
  const [from, to] = [Math.min(1, n - 1), Math.min(1, n - 1) + (n > 3 ? 2 : 1)];
  k.fine(() => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [z0 - each * i - joint, z0 - each * (i + 1) + joint];
      const dressed = i >= from && i < to;
      const rows = dressed ? 1 : courses;
      const high = (y1 - y0 - clear) / rows;
      for (let j = 0; j < rows; j++) face(a, b, y0 + high * j + joint, y0 + high * (j + 1) - joint, clear, dressed ? tone(L.back, 0.8) : tone(L.wall, tones[(i * 2 + j * 3) % tones.length]!));
      if (dressed && L.slats) for (let q = 0; q < 6; q++) k.box('workLit', x + s * (clear + 0.02), y0, a + ((b - a) * (q + 0.5)) / 6, 0.04, y1 - y0 - clear, 0.07, tone(L.back, q % 2 ? 1 : 1.18), 0, (_, n2) => (Math.abs(n2.z) > 0.5 ? 0.55 : 1));
    }
    face(z0 - each * from, z0 - each * to, y1 - 0.075, y1 - 0.03, clear + 0.045, 0xffe2b0, 'strip');
  });
}

/** Step 309: the hall behind all the glass: a desk with a porter before a dressed wall, lifts, gates, somewhere to wait. y 0 is the pavement, z back into the building. */
function hall(k: Kit, x0: number, x1: number, deep: number, way: number, r: Rng, open: readonly [boolean, boolean]): void {
  const L = HALLS[r.int(HALLS.length)]!;
  const [y0, y1, back] = [0.12, 3.24, -deep];
  const door = Math.min(x1 - 0.8, Math.max(x0 + 0.8, way));
  const m = (x0 + x1) / 2;
  const { lift: [lw, lh] } = GFX.office.lobby;
  const fall = (v: THREE.Vector3): number => 0.62 + 0.42 * ((v.y - y0) / (y1 - y0));
  const flat = (mat: string, a: number, b: number, c: number, d: number, z: number, color: number): void => k.poly(mat, [[a, c, z], [b, c, z], [b, d, z], [a, d, z]], color);
  k.add('workLit', new THREE.PlaneGeometry(x1 - x0, y1 - y0, 1, 3).translate(m, (y0 + y1) / 2, back), L.wall, fall);
  for (const [x, s, shut] of [[x0, 1, !open[0]], [x1, -1, !open[1]]] as const) if (shut) k.add('workLit', new THREE.PlaneGeometry(deep - 0.16, y1 - y0, 1, 3).rotateY((s * Math.PI) / 2).translate(x, (y0 + y1) / 2, (back - 0.16) / 2), tone(L.wall, 0.82), fall);
  k.poly('workLit', [[x0, y0, -0.16], [x1, y0, -0.16], [x1, y0, back], [x0, y0, back]], tone(L.floor, 0.72));
  k.poly('workLit', [[x0, y1, back], [x1, y1, back], [x1, y1, -0.16], [x0, y1, -0.16]], 0xd2cfc6);
  // Lines of light in the ceiling, front to back; their shine on the floor under them.
  const lines = Math.max(1, Math.round((x1 - x0) / 2.6));
  for (let i = 0; i < lines; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / lines;
    const [z0, z1] = [-0.5, back + 0.35];
    k.poly('strip', [[x - 0.05, y1 - 0.012, z0], [x + 0.05, y1 - 0.012, z0], [x + 0.05, y1 - 0.012, z1], [x - 0.05, y1 - 0.012, z1]], 0xfff2dc);
    k.fine(() => k.poly('workLit', [[x - 0.12, y0 + 0.004, z0], [x + 0.12, y0 + 0.004, z0], [x + 0.12, y0 + 0.004, z1], [x - 0.12, y0 + 0.004, z1]], tone(L.floor, 0.95)));
  }
  k.fine(() => {
    for (let x = x0 + 0.9; x < x1 - 0.2; x += 0.9) k.poly('workLit', [[x - 0.006, y0 + 0.003, -0.16], [x + 0.006, y0 + 0.003, -0.16], [x + 0.006, y0 + 0.003, back], [x - 0.006, y0 + 0.003, back]], tone(L.floor, 0.5));
    for (let z = -0.9; z > back + 0.2; z -= 0.9) k.poly('workLit', [[x0, y0 + 0.003, z - 0.006], [x1, y0 + 0.003, z - 0.006], [x1, y0 + 0.003, z + 0.006], [x0, y0 + 0.003, z + 0.006]], tone(L.floor, 0.5));
  });
  // Step 322: the side walls, which are what shows from along the street: slabs with their joints, a bay of them dressed as the wall behind the desk is, lit from its head.
  for (const [x, s, shut] of [[x0, 1, !open[0]], [x1, -1, !open[1]]] as const) if (shut) sideWall(k, x, s, deep, L);
  if (x1 - x0 < 2.6) return;
  // The desk is to the longer side of the door; the lifts to the other, if there is a side.
  const right = x1 - door >= door - x0;
  const [d0, d1] = right ? [Math.max(x0, door - 0.4), x1] : [x0, Math.min(x1, door + 0.4)];
  const dressed = Math.min(4.4, d1 - d0 - 0.2);
  const desk = Math.min(2.6, dressed * 0.72);
  const dx = right ? d0 + 0.1 + dressed / 2 : d1 - 0.1 - dressed / 2;
  const face = back + 0.03;
  k.box('workLit', dx, y0, face, dressed, y1 - y0 - 0.12, 0.04, tone(L.back, 0.85));
  if (L.slats) k.fine(() => {
    const n = Math.round(dressed / 0.13);
    for (let i = 0; i < n; i++) k.box('workLit', dx - dressed / 2 + ((i + 0.5) * dressed) / n, y0, face + 0.045, 0.06, y1 - y0 - 0.12, 0.05, i % 2 ? L.back : tone(L.back, 1.18), 0, (_, n2) => (Math.abs(n2.x) > 0.5 ? 0.55 : 1));
  });
  else for (const q of [1 / 3, 2 / 3]) flat('workLit', dx - dressed / 2, dx + dressed / 2, y0 + (y1 - y0) * q - 0.01, y0 + (y1 - y0) * q + 0.01, face + 0.03, tone(L.back, 0.45));
  // Light down the dressed wall from a slot at its head.
  flat('strip', dx - dressed / 2, dx + dressed / 2, y1 - 0.12, y1 - 0.07, face + 0.06, 0xffe2b0);
  const dz = back + 1.15;
  k.box('workLit', dx, y0 + 0.08, dz, desk, 0.94, 0.5, tone(L.desk, 0.9), 0, (_, n2) => (n2.y > 0.5 ? 1.1 : Math.abs(n2.x) > 0.5 ? 0.7 : 0.88));
  k.box('workLit', dx, y0 + 1.02, dz + 0.02, desk + 0.08, 0.05, 0.6, tone(L.desk, 1.1));
  flat('strip', dx - desk / 2 + 0.05, dx + desk / 2 - 0.05, y0 + 0.02, y0 + 0.07, dz + 0.24, 0xffd9a0);
  k.box('workLit', dx + desk * 0.26, y0 + 1.09, dz - 0.08, 0.46, 0.3, 0.03, 0x17191b);
  if (deep > 2.6) k.somebody(dx - desk * 0.12, y0, back + 0.55, 0, 0x23282e, 0x23282e);
  // Lifts, two leaves each, in the wall on the other side, or past the desk.
  const [l0, l1] = right ? [x0, dx - dressed / 2] : [dx + dressed / 2, x1];
  const [e0, e1] = right ? [dx + dressed / 2, x1] : [x0, dx - dressed / 2];
  const [s0, s1] = l1 - l0 > lw * 2 + 0.4 ? [l0, l1] : [e0, e1];
  const lifts = Math.min(3, Math.floor((s1 - s0) / (lw * 2 + 0.5)));
  for (let i = 0; i < lifts; i++) {
    const x = s0 + ((s1 - s0) * (i + 0.5)) / lifts;
    flat('workLit', x - lw - 0.08, x + lw + 0.08, y0, y0 + lh + 0.08, face, 0x4a4844);
    for (const s of [-1, 1]) flat('workLit', x + (s * lw) / 2 - lw / 2 + 0.006, x + (s * lw) / 2 + lw / 2 - 0.006, y0, y0 + lh, face + 0.01, s < 0 ? 0xa6aaac : 0xb8bcbe);
    flat('strip', x - 0.09, x + 0.09, y0 + lh + 0.16, y0 + lh + 0.24, face + 0.01, 0xd86a2e);
  }
  // Gates before them: nobody goes up without a pass.
  if (lifts > 1 && deep > 3.2)
    for (let i = 0; i <= lifts; i++) {
      const x = s0 + 0.25 + ((s1 - s0 - 0.5) * i) / lifts;
      k.box('workLit', x, y0, back + 1.7, 0.16, 0.94, 1.0, 0xa9adaf, 0.02, (_, n2) => (n2.y > 0.5 ? 1.15 : Math.abs(n2.x) > 0.5 ? 0.65 : 0.85));
      flat('strip', x - 0.03, x + 0.03, y0 + 0.8, y0 + 0.86, back + 2.21, i % 2 ? 0x4ad07a : 0xe05038);
    }
  // Step 468: something to be looked at, on the side of the door the seats are not, between the glass and the gates.
  const [a0, a1] = right ? [x0, door - 0.9] : [door + 0.9, x1];
  const art = hash01(Math.round(way * 100), Math.round((x1 - x0) * 100));
  if (dressed > 1.8) crest(k, dx - desk * 0.12, y0 + 2.12, face + 0.08, 0.5);
  if (a1 - a0 > 1.7 && deep > 3.6) k.move((a0 + a1) / 2, y0, -1.15, () => statue(k, Math.floor(art * STATUES), y1 - y0));
  // Somewhere to wait, by the glass, clear of the door; a picture on the wall beside it.
  const seats = right ? x1 : x0;
  const s = right ? -1 : 1;
  if (Math.abs(seats - door) > 3.4) {
    const one = (x: number, z: number, yaw: number): void => k.move(x, y0, z, () => {
      const shade = (_: THREE.Vector3, n2: THREE.Vector3): number => (n2.y > 0.5 ? 1.12 : Math.abs(n2.x) > 0.5 ? 0.68 : 0.88);
      k.box('workLit', 0, 0.14, 0, 0.72, 0.28, 0.66, L.seat, 0.05, shade);
      k.box('workLit', 0, 0.36, -0.28, 0.72, 0.44, 0.16, L.seat, 0.05, shade);
      for (const q of [-0.33, 0.33]) k.box('workLit', q, 0.3, 0, 0.12, 0.28, 0.66, L.seat, 0.04, shade);
      for (const q of [-0.28, 0.28]) k.rod('workLit', [q, 0, 0.2], [q, 0.16, 0.2], 0.018, 0x2a2622, 6);
    }, yaw);
    const cx = seats + s * 1.35;
    one(cx - 0.75, -1.15, Math.PI / 2);
    one(cx + 0.75, -1.15, -Math.PI / 2);
    k.tube('workLit', cx, y0 + 0.36, -1.15, 0.27, 0.27, 0.03, 0xe6e0d2, 16);
    k.tube('workLit', cx, y0, -1.15, 0.03, 0.05, 0.36, 0x3a3632, 8);
    if (deep > 2.6 && r.next() < 0.55) k.somebody(cx + 0.75, y0 + 0.02, -1.15, -Math.PI / 2, [0x6a7a8a, 0x8a5a4a, 0x4a5a4a][r.int(3)]!, 0, true);
    fronds(k, seats + s * 0.34, -0.55, 1.15, r);
    if (!open[right ? 1 : 0]) k.fine(() => {
      const z = Math.max(back + 0.75, -deep * 0.55);
      const [pw, ph, ink] = [1.0, 1.3, [0xc8472e, 0x2f5a8a, 0xd8a02e, 0x37584e]] as const;
      k.move(seats + s * 0.07, 1.0, z, () => {
        k.box('workLit', 0, 0, 0, pw + 0.08, ph + 0.08, 0.04, 0x2a2622);
        flat('workLit', -pw / 2, pw / 2, 0.04, ph + 0.04, 0.025, 0xeee6d4);
        for (let i = 0; i < 5; i++) {
          const [a, b] = [(r.next() - 0.5) * pw * 0.8, r.next() * ph * 0.7];
          flat('workLit', Math.max(-pw / 2, a - 0.2), Math.min(pw / 2, a + 0.14), b + 0.06, Math.min(ph, b + 0.1 + r.next() * 0.35), 0.028 + i * 0.002, ink[r.int(4)]!);
        }
      }, (s * Math.PI) / 2);
    });
  }
  fronds(k, dx + (right ? 1 : -1) * Math.min(dressed / 2 + 0.05, (right ? x1 - dx : dx - x0) - 0.5), back + 0.6, 1.35, r);
}

/** A side at the ground: a roller shutter for the bins and the deliveries, and the plant room's louvres. */
function yard(k: Kit, w: number, b: Building, o: Office): void {
  const own = Math.floor(hash01(b.a[0] * 5 + b.b[0], b.a[1] * 5 + b.b[1]) * 1000);
  // Bare galvanised, or painted long ago.
  const steel = [0x8b8f92, 0x7d8488, 0x5d6f78, 0x6b7a6c][own % 4]!;
  // The door by one end, the shutter in the middle of what is left, a grating after it.
  const door: Opening | null = w >= 2.2 ? { x: w >= 5.4 ? 0.7 : w / 2 - 0.475, y: 0.03, w: 0.95, h: 2.12 } : null;
  const gate: Opening | null = w >= 5.4 ? { x: 2.3, y: 0.03, w: 2.7, h: 2.7 } : null;
  const vent: Opening | null = w > 7.4 ? { x: 5.6, y: 1.75, w: 1.5, h: 1.05 } : null;
  const flip = (q: Opening | null): Opening | null => (q && own & 4 ? { ...q, x: w - q.x - q.w } : q);
  const [d, g, v] = [flip(door), flip(gate), flip(vent)];
  const holes = [d, g, v].filter((q): q is Opening => !!q).sort((p, q) => p.x - q.x);
  wall(k, b.wall, 0, w, 0, GROUND, holes, o.tint);
  let at = 0;
  for (const q of [...holes.filter((q) => q.y < 0.3), { x: w, w: 0 }]) {
    if (q.x - at > 0.05) k.box('granite', (at + q.x) / 2, 0, 0.02, q.x - at, 0.3, 0.05, 0x8f8b84);
    at = q.x + q.w;
  }
  const lit = (q: Opening): void => {
    const [x, y] = [q.x + q.w / 2, q.y + q.h + 0.32];
    k.box('iron', x, y - 0.07, 0.05, 0.24, 0.13, 0.07, 0x1b1d20, 0.02);
    k.ball('lamp', x, y, 0.09, 0.05, 0xffe2b4, 1.2, 8);
    halo(k, x, y - 0.05, 0.05, w, GROUND);
  };
  if (d) {
    const mid = d.x + d.w / 2;
    const paint = tone(o.metal, 1.9);
    k.box('granite', mid, 0, 0.03, d.w + 0.1, 0.04, 0.3, 0x9c988f);
    for (const x of [d.x + 0.03, d.x + d.w - 0.03]) k.box('paint', x, 0.03, -0.08, 0.06, d.h, 0.1, o.metal);
    k.box('paint', mid, d.y + d.h - 0.06, -0.08, d.w, 0.06, 0.1, o.metal);
    k.box('paint', mid, 0.04, -0.1, d.w - 0.13, d.h - 0.09, 0.05, paint);
    // A kicking plate, a push plate, a lever; a pad to be let in by.
    k.box('chrome', mid, 0.07, -0.07, d.w - 0.2, 0.22, 0.006, 0xb8bcc0);
    k.box('chrome', mid + 0.3, 0.98, -0.07, 0.05, 0.2, 0.012, 0xc4c8cc);
    k.rod('chrome', [mid + 0.3, 1.09, -0.035], [mid + 0.18, 1.09, -0.035], 0.01, 0xc4c8cc, 6);
    k.box('plastic', d.x + d.w + 0.16, 1.2, 0.02, 0.09, 0.15, 0.03, 0x24272b, 0.006);
    lit(d);
  }
  if (g) {
    const mid = g.x + g.w / 2;
    k.box('concrete', mid, 0, 0.03, g.w, 0.03, 0.4, 0x8d8a84);
    // The curtain: slats that overhang one another, between two rails, under its box.
    const n = 16;
    const tall = g.h - 0.42;
    k.box('paint', mid, 0.03, -0.17, g.w - 0.1, g.h - 0.1, 0.02, tone(steel, 0.55));
    for (let i = 0; i < n; i++) k.box('paint', mid, 0.12 + (tall * i) / n, -0.14, g.w - 0.16, tall / n - 0.022, 0.035, tone(steel, 0.94 + 0.1 * hash01(own + i, 7)), 0.012);
    k.box('paint', mid, 0.035, -0.13, g.w - 0.14, 0.085, 0.05, tone(steel, 0.8));
    for (const x of [g.x + 0.05, g.x + g.w - 0.05]) k.box('paint', x, 0.03, -0.11, 0.09, g.h, 0.11, tone(steel, 0.7));
    k.box('paint', mid, g.y + g.h - 0.32, -0.08, g.w - 0.02, 0.31, 0.16, tone(steel, 0.85), 0.012);
    // Posts that vans have leaned on.
    for (const x of [g.x - 0.14, g.x + g.w + 0.14]) k.rod('paint', [x, 0, 0.16], [x, 0.85, 0.16], 0.06, 0xb99a2e, 10);
  }
  if (v) {
    const mid = v.x + v.w / 2;
    k.box('paint', mid, v.y, -0.18, v.w, v.h, 0.02, 0x0c0d0e);
    for (let y = v.y + 0.06; y < v.y + v.h - 0.05; y += 0.115) k.box('paint', mid, y, -0.08, v.w - 0.04, 0.045, 0.09, steel);
    for (const x of [v.x + 0.02, v.x + v.w - 0.02]) k.box('paint', x, v.y, -0.05, 0.045, v.h, 0.12, tone(steel, 0.85));
  }
}

import type * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import { banquette, benchOf } from './banquette';
import { centreOf, centrepiece, hung, hungOf, placeOf } from './centrepiece';
import { diningWalls, finishOf, lampsAt } from './diningWall';
import { framed, hang, roomOf, subjectsOf } from './framed';
import { candle, dishOf, laid, posy, hasWine } from './meals';
import type { Kit, Trade } from './kit';
import { chair, tablecloth } from './napery';
import { pictureAt, print } from './prints';

/**
 * GFX-MAP, step 103: a restaurant's room. Tables in the window either side of the door, and along the back a bench the
 * width of the room with a table to every place, pictures and lamps over it. The frame is the front's: x along it, z
 * towards the street, the glass at 0.
 */
export interface Table {
  x: number;
  z: number;
  half: number;
}
export interface Seat {
  x: number;
  z: number;
  /** 0 looks out at the street. */
  yaw: number;
  /** On the bench, not on a chair. */
  bench: boolean;
  /** Which table. */
  table: number;
}

const HALF = 0.34;
/** From the middle of a table to the middle of a seat at it. */
const REACH = 0.6;

/** Where the tables and seats go in a room from x0 to x1, `depth` deep, with its door from d0 to d1. */
export function planDining(x0: number, x1: number, d0: number, d1: number, depth: number): { tables: Table[]; seats: Seat[]; bench: boolean } {
  const tables: Table[] = [];
  const seats: Seat[] = [];
  const bench = depth >= 2.3;
  const sit = (x: number, z: number, yaw: number, onBench = false): void => void seats.push({ x, z, yaw, bench: onBench, table: tables.length - 1 });
  // In the window. How far back it goes there says whether the bench's tables have chairs on this side too.
  let back = -0.2;
  if (depth >= 2.7 || (!bench && depth >= 1.3))
    for (const [a, b] of [[x0, d0 - 0.05], [d1 + 0.05, x1]] as const) {
      const room = b - a;
      const n = Math.floor(room / 1.65);
      for (let i = 0; i < n; i++) {
        const x = a + (room * (i + 0.5)) / n;
        tables.push({ x, z: -0.75, half: HALF });
        sit(x - REACH, -0.75, Math.PI / 2);
        sit(x + REACH, -0.75, -Math.PI / 2);
        back = Math.min(back, -1.1);
      }
      // Too narrow for a table with a chair at each side: one before it and one behind.
      if (n === 0 && room >= 0.75 && depth >= 3.4) {
        const x = (a + b) / 2;
        tables.push({ x, z: -1.02, half: HALF });
        sit(x, -1.02 + REACH, Math.PI);
        sit(x, -1.02 - REACH, 0);
        back = Math.min(back, -1.84);
      }
      // Step 314: nor room behind it: one, for somebody on their own.
      const alone = HALF + REACH + 0.2;
      if (n === 0 && !bench && room >= alone) {
        const x = a + (room - alone) / 2 + HALF;
        tables.push({ x, z: -0.75, half: HALF });
        sit(x + REACH, -0.75, -Math.PI / 2);
      }
    }
  if (bench) {
    const z = -depth + 0.95;
    const n = Math.max(1, Math.floor((x1 - x0 - 0.1) / 1.05));
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.05 + ((x1 - x0 - 0.1) * (i + 0.5)) / n;
      tables.push({ x, z, half: HALF });
      sit(x, z - REACH, 0, true);
      // (Nor in the way of the door, which opens 0.9 m in.)
      if (z + REACH + 0.2 < Math.min(-0.9, back - 0.2)) sit(x, z + REACH, Math.PI);
    }
  }
  return { tables, seats, bench };
}

/** Step 457: which seats are taken: by table, two together or one alone. The first in the window always is, and one on the bench. */
export function whoSits(seats: readonly Seat[], r: Rng): boolean[] {
  const { room, table } = GFX.keepers;
  const taken = seats.map(() => false);
  const at = [...new Set(seats.map((s) => s.table))].map((t) => seats.flatMap((s, n) => (s.table === t ? [n] : [])));
  let left = Math.min(room, Math.ceil(seats.length * 0.6));
  const sit = (of: readonly number[]): void => {
    for (const n of of) if (left > 0 && !taken[n]) [taken[n], left] = [true, left - 1];
  };
  if (at[0]) sit(at[0]);
  const bench = at.filter((l) => l !== at[0] && seats[l[0]!]!.bench);
  const sure = bench[r.int(Math.max(1, bench.length))];
  if (sure) sit(sure);
  // In no order, so that they are not all at one end.
  const rest = at.filter((l) => l !== at[0] && l !== sure).map((l) => ({ l, o: r.next(), d: r.next() })).sort((a, b) => a.o - b.o);
  for (const { l, d } of rest) if (d < table.full) sit(l);
    else if (d < table.full + table.one) sit([l[d * 1000 % 2 < 1 ? 0 : l.length - 1]!]);
  return taken;
}

/** Step 463: how many of the tables somebody sits at are taken at this hour, 0..1. */
export const tableShare = (hours: number): number => shareAt(GFX.keepers.busy, hours);
/** Step 467: and how much of a shop's customers, or a pub's or a café's. */
export const tradeShare = (trade: Trade, hours: number): number => shareAt(GFX.keepers.trade[trade], hours);
function shareAt(l: readonly (readonly [number, number])[], hours: number): number {
  const i = Math.max(1, l.findIndex(([h]) => h >= hours));
  const [[a, p], [b, q]] = [l[i - 1]!, l[i]!];
  return p + (q - p) * Math.max(0, Math.min(1, (hours - a) / (b - a)));
}

/** Cloth (none: the wood shows), seats, wood, metal. */
const LOOKS = [
  { cloth: 0xf4f0e6, seat: 0x7a2f2a, wood: 0x3a2416, metal: 0xd6b060 },
  { cloth: 0, seat: 0x2f5a4a, wood: 0x5a3a22, metal: 0xd6b060 },
  { cloth: 0xf2ece0, seat: 0x2a3a5a, wood: 0x2a2018, metal: 0xc4c8ca },
  { cloth: 0, seat: 0xa8602f, wood: 0x7a5230, metal: 0x22262a },
] as const;
const SHIRTS = [0x2f4f6a, 0xe9e2d0, 0x8a3a2f, 0x556a4a, 0x3a3f46, 0xb08a4a, 0x6a3a5a] as const;

const WALLS = [0xd8c4a0, 0x8fa08a, 0x6f8496, 0xb06a48, 0xe4d9c4, 0x8a5a5c] as const;
/** What a restaurant looks like goes by its name, so that it is the same wherever it is on the map. */
export const lookOf = (sign: string): number => [...sign].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
export const wallOf = (look: number): number => finishOf(look)?.wall ?? WALLS[(look >>> 5) % WALLS.length]!;

export function dining(k: Kit, q: { x0: number; x1: number; d0: number; d1: number; depth: number; shade: (p: THREE.Vector3, n: THREE.Vector3) => number; look: number; open?: readonly [boolean, boolean] }, r: Rng): void {
  const { x0, x1, depth } = q;
  const w = x1 - x0;
  const m = (x0 + x1) / 2;
  const S = LOOKS[Math.abs(q.look) % LOOKS.length]!;
  const box = (x: number, y: number, z: number, bw: number, h: number, d: number, c: number, round = 0): void => k.box('shop', x, y, z, bw, h, d, c, round, q.shade);
  const { tables, seats, bench } = planDining(x0, x1, q.d0, q.d1, depth);
  const taken = whoSits(seats, r);
  const kind = (q.look >>> 9) % 4;

  tables.forEach((t, i) => {
    const mine = seats.map((s, n) => ({ s, n })).filter(({ s }) => s.table === i);
    if (S.cloth) tablecloth(k, q.shade, t.x, t.z, HALF, 0.75, S.cloth);
    else box(t.x, 0.7, t.z, HALF * 2, 0.045, HALF * 2, S.wood, 0.012);
    // Step 425: a light over those in the window.
    if (t.z > -1.1) hung(k, hungOf(q.look), t.x, t.z, 3.05, S.seat, q.shade);
    k.tube('shop', t.x, 0, t.z, 0.2, 0.2, 0.025, 0x1c1c1e, 12);
    k.tube('shop', t.x, 0.02, t.z, 0.03, 0.03, 0.69, 0x1c1c1e, 8);
    // A light in a glass, or a flower.
    if (i % 3 !== 1) {
      candle(k, q.shade, t.x, 0.75, t.z);
      k.ball('bulb', t.x, 0.785, t.z, 0.012, 0xffd08a, 2, 6);
    } else posy(k, q.shade, t.x, 0.75, t.z, i);
    for (const { s, n } of mine) {
      // A place laid: plate, what is on it, a glass, a knife and a napkin.
      const [ux, uz] = [Math.sin(s.yaw), Math.cos(s.yaw)];
      const [px, pz] = [t.x - ux * 0.19, t.z - uz * 0.19];
      k.move(px, 0.752, pz, () => laid(k, q.shade, { dish: taken[n] ? dishOf(q.look, n * 7 + i) : null, n, napkin: S.seat }), s.yaw);
    }
  });

  seats.forEach((s, n) => {
    if (!s.bench) k.move(s.x, 0, s.z, () => chair(k, q.shade, kind, S.seat, S.wood), s.yaw);
    if (!taken[n]) return;
    const before = k.people.length;
    k.somebody(s.x, 0.02, s.z, s.yaw + (r.next() - 0.5) * 0.3, SHIRTS[r.int(SHIRTS.length)]!, 0, true);
    // (Whoever is at the first table is there at every hour.)
    // Step 607: before a glass of wine sits somebody who may well drink it (`reserved`).
    if (hasWine(n)) for (const p of k.people.slice(before)) p.wary = true;
    for (const p of k.people.slice(before)) p.party = s.table === seats[0]!.table ? 0 : hash01((q.look % 4096) + Math.round(w * 100), 4630 + s.table);
  });

  if (depth < 1.3) return cellar(k, q, S);
  // Step 663.
  diningWalls(k, q, lampsAt(x0, w, Math.max(1, Math.round(w / 1.5))), wallOf(q.look));
  if (bench) {
    // Step 665.
    banquette(k, q.shade, benchOf(q.look), x0 + 0.02, x1 - 0.02, depth, S.seat, S.wood, S.metal);
  } else {
    // Step 314: panels alone, where there is no room for the bench.
    box(m, 0, -depth + 0.025, w - 0.02, 0.92, 0.05, S.wood);
    box(m, 0.92, -depth + 0.045, w - 0.02, 0.05, 0.09, S.wood, 0.01);
    const n = Math.max(2, Math.round(w / 0.55));
    for (let i = 0; i < n; i++) box(x0 + (w * (i + 0.5)) / n, 0.16, -depth + 0.054, w / n - 0.14, 0.62, 0.01, S.seat, 0.004);
  }
  // Pictures, a glass in the middle, and a lamp between each.
  const p = Math.max(1, Math.round(w / 1.5));
  const centre = centreOf(q.look);
  const subjects = subjectsOf(q.look);
  const room = roomOf(q.look, x0, x1, q.d0, depth);
  const place = placeOf(x0, x1, q.d0, q.d1, p);
  for (let i = 0; i < p; i++) {
    const x = x0 + (w * (i + 0.5)) / p;
    const glass = p > 1 ? i === place : w > 3;
    if (glass && centre) {
      centrepiece(k, centre, { x, z: -depth, w: w / p - 0.3, wood: S.wood, metal: S.metal, shade: q.shade });
      continue;
    }
    if (!glass) {
      // Step 664.
      for (const [n, [px, py, pw, ph]] of hang(w / p - 0.26, x, hash01(room % 4093, 41 + i)).entries())
        k.move(px, py, -depth + 0.014, () => framed(k, subjects[(i + n) % 3]!, room + i * 17 + n * 5, pw, ph, hash01(room % 997, i) < 0.4 ? S.metal : S.wood, 0.94));
    } else {
      box(x, 1.365, -depth + 0.035, 0.95, 0.95, 0.05, S.metal, 0.01);
      box(x, 1.405, -depth + 0.064, 0.87, 0.87, 0.006, 0x8a7a60);
      print(k, 'glass', pictureAt(q.look, i), x, 1.88, -depth + 0.072, 0.85, 0.85, 0, 0.92);
    }
    if (i === 0) continue;
    const lx = x0 + (w * i) / p;
    k.rod('shop', [lx, 1.78, -depth + 0.03], [lx, 1.86, -depth + 0.13], 0.012, S.metal, 5);
    k.tube('bulb', lx, 1.86, -depth + 0.13, 0.05, 0.085, 0.13, 0xffdca0, 10, true);
  }
  // Somebody to serve, in the way between the two rows, or by the end of the bench where there is none.
  const lane = depth >= 3.4 ? -depth + 2.1 : -1.15;
  if (depth >= 2.9) k.somebody(q.d0 + 0.5 < m ? Math.min(x1 - 0.5, q.d1 + 0.2) : Math.max(x0 + 0.5, Math.min(x1 - 0.5, q.d0 - 0.2)), 0.02, lane, (r.next() - 0.5) * 1.6, 0xf2efe6, 0x1c1c1e);
}

/** Step 314: under 1.3 m, where no table goes in: bottles on racks along the wall, and the window dressed. */
function cellar(k: Kit, q: Parameters<typeof dining>[1], S: (typeof LOOKS)[number]): void {
  const { x0, x1, depth } = q;
  const box = (x: number, y: number, z: number, bw: number, h: number, d: number, c: number, round = 0): void => k.box('shop', x, y, z, bw, h, d, c, round, q.shade);
  const [w, m, z] = [x1 - x0, (x0 + x1) / 2, -depth + 0.14];
  box(m, 0, z, w - 0.04, 0.86, 0.24, S.wood);
  box(m, 0.86, z, w - 0.02, 0.04, 0.27, S.metal, 0.01);
  const GLASS = [0x24361f, 0x1a2418, 0x4a1a20, 0xb9b06a, 0x2c2a1a] as const;
  const bays = Math.max(2, Math.round(w / 0.9));
  for (let i = 0; i <= bays; i++) box(x0 + 0.03 + ((w - 0.06) * i) / bays, 0.9, z, 0.035, 1.5, 0.22, S.wood);
  for (const [row, y] of [0.9, 1.4, 1.9, 2.38].entries()) {
    if (row) box(m, y - 0.03, z, w - 0.06, 0.03, 0.22, S.wood);
    if (row === 3) continue;
    k.box('bulb', m, y + 0.455, z + 0.09, w - 0.1, 0.008, 0.012, 0xffd9a0);
    for (let i = 0; i < bays; i++) {
      const [a, b] = [x0 + 0.03 + ((w - 0.06) * i) / bays + 0.09, x0 + 0.03 + ((w - 0.06) * (i + 1)) / bays - 0.05];
      const c = GLASS[(i * 3 + row + Math.abs(q.look)) % GLASS.length]!;
      for (let x = a; x < b; x += 0.105) {
        k.tube('shop', x, y, z + 0.02, 0.036, 0.036, 0.2, c, 8);
        k.tube('shop', x, y + 0.2, z + 0.02, 0.014, 0.034, 0.05, c, 8);
        k.tube('shop', x, y + 0.25, z + 0.02, 0.014, 0.014, 0.07, c === 0xb9b06a ? 0xd8c890 : 0x8a2a2a, 6);
        k.fine(() => box(x, y + 0.06, z + 0.055, 0.045, 0.075, 0.004, 0xefe6d0));
      }
    }
  }
  // In the window, either side of the door: a shelf with a cloth, a bowl of lemons, candles, oil, a card.
  for (const [a, b] of [[x0, q.d0 - 0.05], [q.d1 + 0.05, x1]] as const) {
    if (b - a < 0.6) continue;
    const mid = (a + b) / 2;
    box(mid, 0, -0.3, b - a - 0.06, 0.6, 0.24, S.wood);
    box(mid, 0.6, -0.3, b - a - 0.04, 0.025, 0.27, S.cloth || 0xeae2d0, 0.008);
    k.tube('shop', mid, 0.625, -0.3, 0.12, 0.07, 0.07, 0x5a7a8a, 14);
    for (let i = 0; i < 6; i++) k.ball('shop', mid + Math.cos(i * 1.26) * (i < 5 ? 0.065 : 0), i < 5 ? 0.71 : 0.75, -0.3 + Math.sin(i * 1.26) * (i < 5 ? 0.065 : 0), 0.035, 0xe6c22e, 0.85, 8);
    for (const x of [a + 0.16, b - 0.16]) {
      k.tube('shop', x, 0.625, -0.3, 0.045, 0.045, 0.015, S.metal, 10);
      k.tube('shop', x, 0.64, -0.3, 0.013, 0.013, 0.2, 0xf2ead8, 8);
      k.ball('bulb', x, 0.855, -0.3, 0.011, 0xffc070, 1.8, 6);
    }
    if (b - a > 1) {
      k.tube('shop', mid - 0.3, 0.625, -0.31, 0.04, 0.04, 0.17, 0x8a8a2a, 8);
      k.tube('shop', mid - 0.3, 0.795, -0.31, 0.012, 0.03, 0.06, 0x8a8a2a, 8);
      k.move(mid + 0.3, 0.625, -0.27, () => box(0, 0, 0, 0.16, 0.23, 0.012, 0xf4eee0), -0.2);
    }
  }
}

import { fittedCounter } from './fittings';
import { drink } from './chilled';
import { betweenGlasses } from './barberWall';
import { barberChair, station, waitingChair } from './barberChair';
import * as THREE from 'three';
import { laptop } from './cups';
import { caption, oil } from './oils';
import { carrier } from './carrier';
import { till } from './till';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { COUNTER, cornerCounter, squeezy } from './cornerCounter';
import { FRUIT, fruitCrate } from './fruitCrates';
import type { Kit } from './kit';
import { onHanger } from './garment';
import { printedShirt } from './shirtPrint';
import { grocerOf, grocerWindow, pint } from './grocer';
import { foldedPile } from './knits';
import { sideRails } from './sideRail';
import { mannequin } from './mannequin';
import { houseOf } from './outfitters';
import { label, packets, tin } from './packets';
import { print } from './prints';
import { galleryBench, moneyFor, moneyPicture } from './moneyPictures';
import { cordOff, nothing, viewOf, viewWindow } from './privateView';
import { hairdo, pictured } from './hairdos';
import { barberDress, barberOf } from './scissors';
import { type Room, spots } from './taproom';

/**
 * GFX-MAP, step 105: a barber's, a gallery, a clothes shop and a corner shop, each furnished to fit whatever width and
 * depth its front has. The frame is the front's: x along it, the glass at z 0, the back wall at -depth.
 */
export type Box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, round?: number) => void;
export interface Tools {
  w: number;
  m: number;
  back: number;
  r: Rng;
  box: Box;
  pick: <T>(l: readonly T[]) => T;
  /** Places `step` apart across the room, `end` m clear of its side walls. */
  across: (step: number, end: number) => number[];
}

export function tools(k: Kit, q: Room): Tools {
  const w = q.x1 - q.x0;
  const r = new Rng(q.look ^ Math.round(w * 977));
  return {
    w,
    m: (q.x0 + q.x1) / 2,
    back: -q.depth,
    r,
    box: (x, y, z, bw, h, d, c, round = 0) => {
      if (bw > 0 && h > 0 && d > 0) k.box('shop', x, y, z, bw, h, d, c, round, q.shade);
    },
    pick: (l) => l[r.int(l.length)]!,
    across: (step, end) => {
      const room = w - end * 2;
      const n = Math.max(1, Math.floor(room / step));
      return room <= 0 ? [] : Array.from({ length: n }, (_, i) => q.x0 + end + (room * (i + 0.5)) / n);
    },
  };
}
export const SHIRTS = [0x2f4f6a, 0x8a3a2f, 0xe9e2d0, 0x3a3f46, 0x556a4a, 0xb08a4a, 0x6a3a5a] as const;
export const STEEL = 0xb8bcc0;

export function barberShop(k: Kit, q: Room): void {
  const { m, w, back, r, box, pick, across } = tools(k, q);
  const cuts = barberOf(q.look);
  const leather = cuts?.leather[0] ?? pick([0x7a1c1c, 0x1c1c1e, 0x5a3a22]);
  if (cuts) barberDress(k, q, cuts);
  const WOOD = pick([0x5a3a22, 0x2a2a2e, 0x8a6a44]);
  // Tiles, two colours.
  const T = 0.5;
  for (let i = 0; i * T < w; i++) for (let j = 0; j * T < q.depth; j++) {
    if ((i + j) % 2) continue;
    const [a, b] = [q.x0 + i * T, Math.min(q.x1, q.x0 + (i + 1) * T)];
    const [c, d] = [-0.02 - j * T, Math.max(back, -0.02 - (j + 1) * T)];
    k.poly('shop', [[a, 0.024, c], [b, 0.024, c], [b, 0.024, d], [a, 0.024, d]], 0x2a2a2c);
  }
  // A place at the back for each chair: a glass with lamps down both sides, a shelf of bottles, a cupboard under it.
  const chairs = across(1.45, 0.15);
  const z = back + 1.15;
  // No chair where it would stand in the way in, nor in a room too shallow for one.
  const seated = chairs.map((x) => z <= -1 && (z + 0.3 < -0.9 || x < q.d0 - 0.4 || x > q.d1 + 0.4));
  const free = chairs.map((_, i) => i).filter((i) => seated[i]);
  const cut = free.length ? free[r.int(free.length)]! : -1;
  box(m, 0.86, back + 0.2, w - 0.2, 0.05, 0.4, 0xe9e6de);
  chairs.forEach((x, i) => {
    box(x, 0.1, back + 0.2, 0.9, 0.76, 0.34, WOOD, 0.01);
    for (const a of [-0.22, 0.22]) box(x + a, 0.46, back + 0.375, 0.4, 0.02, 0.01, STEEL);
    box(x, 1.12, back + 0.04, 0.86, 1.1, 0.05, WOOD, 0.01);
    print(k, 'glass', i, x, 1.67, back + 0.078, 0.74, 1.02, 0, 0.95);
    for (const a of [-0.4, 0.4]) for (let n = 0; n < 4; n++) k.ball('bulb', x + a, 1.3 + n * 0.25, back + 0.09, 0.035, 0xfff0d0, 1, 8);
    station(k, q.shade, x, 0.91, back + 0.22, i + (q.look % 5));
    if (!seated[i]) return;
    const LEATHER = cuts ? cuts.leather[cuts.fade ? Math.round((i * (cuts.leather.length - 1)) / Math.max(1, chairs.length - 1)) : i % cuts.leather.length]! : leather;
    k.move(x, 0, z, () => barberChair(k, q.shade, LEATHER, cuts?.short ?? false));
    if (i === cut) {
      // Under a sheet, being seen to.
      const before = k.people.length;
      k.somebody(x, 0.06, z - 0.02, Math.PI, 0xf2efe6, 0, true);
      // (Nobody under a scarf is having their hair cut in a window.)
      for (const p of k.people.slice(before)) p.wary = true;
      const s = x + 0.62 < q.x1 - 0.25 ? 1 : -1;
      k.somebody(x + s * 0.55, 0.02, z + 0.12, Math.PI + s * 0.9, 0x22262a, 0x1c1c1e);
    }
  });
  // Step 713.
  betweenGlasses(k, chairs, back, q.look, leather);
  // Those who wait, in the window: chairs in a row, a low table of papers.
  let waiting = 1;
  if (q.depth >= 1.4)
    for (const x of spots(q, 0.62, 0.3)) {
      const z = -0.42;
      k.move(x, 0, z, () => waitingChair(k, q.shade, leather));
      if (waiting > 0) {
        waiting--;
        k.somebody(x, 0.02, z, Math.PI, pick(SHIRTS), 0, true);
      } else if (r.next() < 0.4) box(x, 0.46, z, 0.22, 0.012, 0.3, pick([0xc9a24a, 0x2f6a8a, 0xd8d4c8]));
    }
  // Heads of hair to choose from, on the side walls.
  let hung = 0;
  for (const e of [0, 1] as const) {
    if (q.open?.[e]) continue;
    const [x, s] = e ? [q.x1, -1] : [q.x0, 1];
    for (let z = -0.6; z > back + 0.5; z -= 0.72) {
      box(x + s * 0.015, 1.4, z, 0.03, 0.72, 0.54, 0x1c1c1e);
      box(x + s * 0.033, 1.44, z, 0.008, 0.64, 0.46, pick([0xe9dcc0, 0xc9d4d8, 0xd8c0a8]));
      // Step 557. (As many throws as when it was a square on a disc.)
      const n = pictured(q.look, hung++, r.next(), r.next());
      k.move(x + s * 0.04, 1.76, z, () => hairdo(k, n, pick(SHIRTS)), (s * Math.PI) / 2);
    }
  }
}

/** A picture on a wall, `yaw` 0 facing the street: something else in each. */
function painting(k: Kit, t: Tools, x: number, y: number, z: number, w: number, h: number, yaw: number): void {
  const { r, box, pick } = t;
  const P = pick([
    [0x1f3a5a, 0xc8742f, 0xe9d8b0, 0x7a2f2a, 0x3a5a5a],
    [0x2a4a3a, 0xd8b84a, 0xe8e4d8, 0x8a4a2a, 0x5a7a4a],
    [0x1c1c22, 0xd8483a, 0xf0ece0, 0x3a6a9a, 0xe0a8a0],
    [0x4a2a4a, 0xe08a6a, 0xf0dcc8, 0x2a3a5a, 0xb0506a],
  ] as const);
  const [x0, x1, y0, y1] = [-w / 2, w / 2, -h / 2, h / 2];
  const flat = (l: readonly (readonly [number, number])[], c: number, up: number): void => k.poly('shop', l.map(([a, b]) => [Math.max(x0, Math.min(x1, a)), Math.max(y0, Math.min(y1, b)), 0.03 + up * 0.0015] as const), c);
  const rect = (a: number, b: number, c: number, d: number, col: number, up: number): void => flat([[a, c], [b, c], [b, d], [a, d]], col, up);
  k.move(x, y, z, () => {
    const frame = pick([0x18181a, 0x18181a, 0xc9a24a, 0x7a5a3a]);
    box(0, y0 - 0.03, 0, w + 0.06, h + 0.06, 0.05, frame);
    rect(x0, x1, y0, y1, P[2], 1);
    // Step 640: the frame stands out round it.
    for (const e of [-1, 1]) {
      box(0, e * (h / 2 + 0.018) - 0.018, 0.032, w + 0.072, 0.036, 0.036, frame);
      box(e * (w / 2 + 0.018), y0, 0.032, 0.036, h, 0.036, frame);
    }
    const kind = r.int(5);
    if (kind === 0 || kind === 4) {
      // Step 399: something in paint.
      print(k, w > h ? 'wide' : 'tall', r.int(4), 0, 0, 0.034, w, h);
    } else if (kind === 1 || kind === 2) {
      // Step 640: in strokes (there were fields and squares of one flat colour).
      const n = r.int(97);
      oil(k, n, n, 0, 0, 0.034, w, h);
    } else {
      // Rounds over one another.
      for (let n = 0; n < 6; n++) {
        const [cx, cy, R] = [(r.next() - 0.5) * w * 0.7, (r.next() - 0.5) * h * 0.7, (0.1 + r.next() * 0.2) * Math.min(w, h)];
        flat(Array.from({ length: 36 }, (_, i) => [cx + Math.cos((i / 36) * Math.PI * 2) * R, cy + Math.sin((i / 36) * Math.PI * 2) * R] as const), P[n % 5]!, 2 + n);
      }
    }
  }, yaw);
}

export function galleryRoom(k: Kit, q: Room): void {
  const t = tools(k, q);
  const { m, w, back, r, box, pick, across } = t;
  const hang = across(1.6, 0.2);
  const view = viewOf(q.look);
  hang.forEach((x, i) => {
    const pw = 0.75 + r.next() * 0.5;
    if (view === 'blank') nothing(k, x, 1.6, back + 0.004, 1.1, 1.0, 0);
    else if (view === 'money') moneyPicture(k, x, 1.62, back + 0.01, moneyFor(w, i), 0);
    else painting(k, t, x, 1.6, back + 0.03, pw, 0.7 + r.next() * 0.45, 0);
    if (view === 'blank' && q.depth >= 2.6) cordOff(k, x, back + 0.7, 1.0, 0x7a1c2a);
    caption(k, i + q.look, x + pw / 2 + 0.15, 1.24, back + 0.006);
    // A lamp on the track for each.
    k.rod('shop', [x, 2.93, back + 1.0], [x, 2.82, back + 0.94], 0.035, 0x18181a, 8);
    k.ball('bulb', x, 2.81, back + 0.93, 0.03, 0xfff4dc, 1, 6);
  });
  box(m, 2.94, back + 1.0, w - 0.4, 0.03, 0.04, 0x18181a);
  for (const e of [0, 1] as const) for (let z = q.open?.[e] ? back : -GFX.shell.lining.wide - 0.66, n = 0; z > back + 0.6; z -= 1.5, n++) {
    const [px, yaw] = e ? [q.x1, -Math.PI / 2] : [q.x0, Math.PI / 2];
    if (view === 'blank') nothing(k, px, 1.6, z, 0.9, 0.9, yaw);
    else if (view === 'money') moneyPicture(k, px + (e ? -0.01 : 0.01), 1.62, z, moneyFor(w, hang.length + e * 2 + n), yaw);
    else painting(k, t, e ? q.x1 - 0.03 : q.x0 + 0.03, 1.6, z, 0.9, 0.9, yaw);
  }
  // In the window, on plinths: a pile of stones, a ring, blocks turning as they rise, a figure.
  if (view) viewWindow(k, q, view);
  else spots(q, 1.7, 0.42).forEach((x, i) => {
    const z = -0.5;
    if (q.depth < 1.2) return;
    box(x, 0, z, 0.38, 0.9, 0.38, 0xf6f4f0);
    const c = pick([0x2a2a2e, 0xb08a4a, 0xe8e4dc, 0x7a3a2a]);
    const kind = (i + q.look) % 4;
    if (kind === 0) for (const [n, R] of [0.15, 0.115, 0.085, 0.05].entries()) k.ball('shop', x + (n % 2 ? 0.02 : -0.015), 0.98 + [0, 0.155, 0.28, 0.375][n]!, z, R, [0x8a8a86, 0x6a6a6a, 0xb0aca4, 0x4a4a4c][n]!, 0.55, 12);
    else if (kind === 1) k.add('shop', new THREE.TorusGeometry(0.19, 0.05, 8, 22).rotateY(0.5).translate(x, 1.14, z), c);
    else if (kind === 2) for (let n = 0; n < 6; n++) k.move(x, 0.9 + n * 0.085, z, () => box(0, 0, 0, 0.26 - n * 0.02, 0.08, 0.26 - n * 0.02, c), n * 0.28);
    else {
      k.tube('shop', x, 0.9, z, 0.05, 0.03, 0.34, c, 8);
      k.ball('shop', x, 1.3, z, 0.09, c, 1.5, 10);
      k.ball('shop', x + 0.03, 1.5, z, 0.05, c, 1.2, 8);
      k.add('shop', new THREE.TorusGeometry(0.13, 0.02, 6, 12, Math.PI * 1.1).translate(x, 1.3, z), c);
    }
  });
  if (q.depth < 2.6) return;
  // A bench, those who look, and a desk with somebody behind it who does not look up.
  galleryBench(k, m, back + 1.86, view === 'money' ? 0x6a1f28 : view ? 0xd8d2c6 : [0x2a2622, 0x7a4a2a, 0x3a4a44][q.look % 3]!, q.shade);
  if (w > 5) k.somebody(m - 0.42, 0.02, back + 1.86, Math.PI + 0.1, pick(SHIRTS), 0, true);
  k.somebody(hang[0]! + 0.15, 0.02, back + 1.25, Math.PI, pick(SHIRTS));
  if (hang.length > 2) {
    const x = hang[hang.length - 2]!;
    k.somebody(x - 0.24, 0.02, back + 1.3, Math.PI + 0.15, pick(SHIRTS));
    k.somebody(x + 0.3, 0.02, back + 1.35, Math.PI - 0.2, pick(SHIRTS));
  }
  const dx = q.x1 - 0.75;
  // Step 640: a white desk with a top and a foot to it, the computer open towards whoever sits there, catalogues and a bell.
  box(dx, 0, back + 0.95, 0.94, 0.05, 0.44, 0x8a8a88);
  box(dx, 0.05, back + 0.95, 1.0, 0.66, 0.5, 0xf6f4f0);
  box(dx, 0.71, back + 0.95, 1.06, 0.05, 0.56, 0xffffff, 0.01);
  laptop(k, q.shade, dx - 0.1, 0.76, back + 0.93, q.look);
  const spine = pick([0xc8402f, 0x2f4a66, 0x1c1c1e]);
  for (let n = 0; n < 4; n++) k.move(dx + 0.34, 0.76 + n * 0.014, back + 0.98, () => box(0, 0, 0, 0.2, 0.013, 0.26, n % 2 ? 0xf2efe6 : spine), (n % 3) * 0.09 - 0.08);
  k.somebody(dx, 0.02, back + 0.45, 0, 0x1c1c1e, 0x1c1c1e);
}

export function clothesShop(k: Kit, q: Room, stock: readonly number[]): void {
  const { m, w, back, r, box, pick, across } = tools(k, q);
  // (Step 430: by what the shop is called.)
  const H = houseOf(q.look);
  const RANGE = H?.range ?? [...stock, 0xe8e4da, 0x23262e, 0x6a6a5a, pick([0xa84a4a, 0x4a6a8a, 0xc89a4a])];
  const WOOD = H?.wood ?? pick([0xb08a5a, 0x3a3a3e, 0xd8c8a8]);
  const LONG = H?.long ?? [0.72, 0.8, 1.1, 1.3];
  const apart = H?.apart ?? 0.075;
  const pile = (few: number, more: number): number => Math.min(H?.piles ?? 9, few + r.int(more));
  const ticket = (x: number, y: number, z: number): void => { if (H?.tickets) k.fine(() => box(x, y, z, 0.05, 0.075, 0.006, 0xf6e9c0)); };
  // Along the back, a bay at a time: a rail with a shelf of folded things over it, or shirts shown face on.
  const bays = across(1.3, 0.1);
  const bw = (w - 0.2) / bays.length;
  k.box('bulb', m, 2.74, back + 0.14, w - 0.3, 0.02, 0.05, 0xfff0d8);
  box(m, 2.76, back + 0.12, w - 0.1, 0.16, 0.24, WOOD);
  bays.forEach((x, i) => {
    box(x - bw / 2 + 0.02, 0, back + 0.14, 0.035, 2.76, 0.28, WOOD);
    if ((i + q.look) % 3 === 2) {
      for (const [n, y] of [2.5, 1.62].entries()) {
        const c = RANGE[(i + n * 2 + (q.look % 5)) % RANGE.length]!;
        printedShirt(k, q.shade, x, y - 0.03, back + 0.06, c, i + n + (q.look % 7));
        k.rod('shop', [x, y - 0.04, back + 0.08], [x, y + 0.06, back + 0.06], 0.006, STEEL, 4);
      }
      return;
    }
    box(x, 1.86, back + 0.16, bw - 0.06, 0.03, 0.32, WOOD);
    for (let p = x - bw / 2 + 0.22; p < x + bw / 2 - 0.12; p += 0.3) foldedPile(k, q.shade, p, 1.89, back + 0.17, 0.25, 0.052, 0.24, Array.from({ length: pile(3, 3) }, () => pick(RANGE)), Math.round(p * 100) + i);
    k.rod('shop', [x - bw / 2 + 0.04, 1.72, back + 0.26], [x + bw / 2 - 0.04, 1.72, back + 0.26], 0.012, STEEL, 6);
    // Hung by kind: a run of one thing in one colour, then a run of another.
    let c = pick(RANGE);
    let long = 0.8;
    for (let p = x - bw / 2 + 0.12, n = 0; p < x + bw / 2 - 0.08; p += apart, n++) {
      if (n % 5 === 0) [c, long] = [pick(RANGE), pick(LONG)];
      onHanger(k, q.shade, p, 1.7, back + 0.26, c, long, H?.drilled ? 0 : (r.next() - 0.5) * 0.18);
      ticket(p, 1.5, back + 0.47);
    }
  });
  // On the floor: tables of folded things and racks, turn about; somebody going through one.
  if (q.depth >= 3) {
    const z = back + 1.75;
    const at = across(1.9, 0.3);
    const who = r.int(at.length);
    at.forEach((x, i) => {
      if (i === at.length - 1) {
        // The till.
        fittedCounter(k, q.shade, x, z, 1.2, 0.945, 0.5, WOOD, 0xf2efe6, q.look);
        till(k, q.shade, x + 0.25, 0.985, z, q.look + i);
        carrier(k, q.shade, x - 0.32, 0.985, z, pick([0xf2efe6, 0x1c1c1e, 0xc9a24a]), q.look);
        k.somebody(x, 0.02, z - 0.55, (r.next() - 0.5) * 0.4, 0x1c1c1e, 0x1c1c1e);
        return;
      }
      if (i % 2) {
        for (const a of [-0.55, 0.55]) k.rod('shop', [x + a, 0, z], [x + a, 1.45, z], 0.014, STEEL, 6);
        k.rod('shop', [x - 0.55, 1.45, z], [x + 0.55, 1.45, z], 0.014, STEEL, 6);
        const c = pick(RANGE);
        const step = Math.max(0.084, apart);
        for (let n = 0; n * step < 0.95; n++) onHanger(k, q.shade, x - 0.46 + n * step, 1.43, z, n < 6 ? c : RANGE[(n + i) % RANGE.length]!, H ? Math.min(1.2, LONG[0]!) : n < 6 ? 0.95 : 0.75, H?.drilled ? 0 : (r.next() - 0.5) * 0.25);
      } else {
        box(x, 0.74, z, 1.3, 0.05, 0.7, WOOD, 0.01);
        for (const a of [-0.58, 0.58]) for (const b of [-0.28, 0.28]) box(x + a, 0, z + b, 0.05, 0.74, 0.05, WOOD);
        for (let n = 0; n < 8; n++) {
          const c = RANGE[(n + i) % RANGE.length]!;
          foldedPile(k, q.shade, x - 0.48 + (n % 4) * 0.32, 0.79, z - 0.17 + (n >> 2) * 0.34, 0.26, 0.048, 0.27, Array.from({ length: pile(2, 4) }, () => c), n * 13 + i);
        }
      }
      if (i === who) k.somebody(x + 0.2, 0.02, z + 0.62, Math.PI - 0.2, pick(SHIRTS));
    });
    if (who === at.length - 1) k.somebody(at[who]! - 0.2, 0.02, z + 0.62, Math.PI + 0.1, pick(SHIRTS));
  }
  // Dummies in the window, in two and threes; a long glass on the side wall.
  if (q.depth >= 1.2)
    for (const x of spots(q, 0.95, 0.42)) {
      box(x, 0, -0.5, 0.56, 0.05, 0.5, 0xd8d4cc);
      const on = { top: pick(RANGE), legs: r.next() < 0.5 ? 0x23262e : pick([0x3a4a62, 0x6a5a44, 0x2a2a2c]), coat: r.next() < 0.45 ? 0.58 : 0, pose: Math.abs(Math.round(x * 10)) % 3 };
      // Step 410: one in three in a frock, some with a hat on or a bag to go with it.
      const q10 = Math.abs(Math.round(x * 10 + on.top % 97));
      const more = { gown: q10 % 3 === 0 ? 0.42 + (q10 % 4) * 0.06 : 0, hat: q10 % 5 < 3 ? (q10 % 3) + 1 : 0, bag: q10 % 4 < 2 ? [0x7a3a22, 0x1f2a3a, 0xb8862f, 0x6a1f2a][q10 % 7 % 4] : undefined };
      const own = H && { top: H.range[q10 % H.range.length]!, legs: H.legs[q10 % H.legs.length]!, coat: H.coat ?? 0, gown: H.gowns?.[q10 % H.gowns.length] ?? 0, hat: H.hat ?? 0, bag: undefined, ...(H.drilled ? { pose: 1 } : {}) };
      k.move(x, 0.06, -0.5, () => mannequin(k, { ...on, ...more, ...own }), (r.next() - 0.5) * (H?.drilled ? 0 : 0.7));
    }
  sideRails(k, q, RANGE, WOOD, LONG, apart, q.depth < 2.2 ? -1 : q.open?.[0] ? 1 : 0);
  const [wall, way] = q.open?.[0] ? [q.x1, -1] : [q.x0, 1];
  if (q.depth >= 2.2 && !(q.open?.[0] && q.open[1])) {
    box(wall + way * 0.03, 0.2, -1.4, 0.04, 1.8, 0.66, WOOD);
    print(k, 'long', Math.abs(Math.round(q.x0 * 10)), wall + way * 0.054, 1.1, -1.4, 0.56, 1.7, (way * Math.PI) / 2, 0.95);
  }
}

export function cornerShop(k: Kit, q: Room): void {
  const { w, back, r, box, pick } = tools(k, q);
  // (Step 432: by its name.)
  const kind = grocerOf(q.look);
  const BRIGHT = [0xc8322c, 0xe9b52a, 0x2f7a4a, 0x2f5a9a, 0xe8702a, 0xf2efe6, 0x7a3a8a, 0x5ab0c0] as const;
  /** A run of one product along a shelf: packets, tins, bottles or boxes. */
  const run = (x: number, y: number, z: number, len: number, high: number): void => {
    for (let at = 0; at < len - 0.1; ) {
      const [kind, c, l] = [r.int(4), pick(BRIGHT), 0.3 + r.next() * 0.3];
      const what = Math.floor(l * 9973);
      const end = Math.min(len, at + l);
      const step = [0.115, 0.09, 0.085, 0.16][kind]!;
      const h = Math.min(high, [0.2, 0.12, 0.2, 0.25][kind]!) * (0.9 + r.next() * 0.1);
      for (let p = at + step / 2; p + step / 2 <= end + 1e-6; p += step) {
        // Step 544: with what it is on it.
        if (kind === 1) tin(k, what, x + p, y, z, 0.038, h);
        else if (kind === 2) {
          squeezy(k, x + p, y, z, c, h, what);
          label(k, what, x + p, y + h * 0.14, z + 0.0375, 0.052, h * 0.4);
        }
      }
      if (kind === 0 || kind === 3) packets(k, q.shade, what, x + at, y, z, step * 0.92, h, kind ? 0.08 : 0.07, Math.floor((end - at) / step + 1e-6), step);
      at = end;
    }
  };
  // The back wall: groceries, and at one end cold drinks behind lit glass.
  const cold = w > 3.2 && q.depth >= 1.7 ? (kind ? w * 0.62 : Math.min(2.1, w * 0.36)) : 0;
  const [a0, a1] = [q.x0 + 0.1, q.x1 - 0.1 - cold];
  box((a0 + a1) / 2, 0, back + 0.03, a1 - a0, 2.45, 0.04, 0xe8e6de);
  for (const y of [0.15, 0.55, 0.95, 1.35, 1.75, 2.15]) {
    box((a0 + a1) / 2, y, back + 0.2, a1 - a0, 0.025, 0.32, 0xf2f0ea);
    box((a0 + a1) / 2, y - 0.02, back + 0.365, a1 - a0, 0.05, 0.008, y === 1.35 ? 0xe9c22a : 0xf8f6f0);
    run(a0 + 0.03, y + 0.025, back + 0.25, a1 - a0 - 0.06, 0.32);
  }
  if (cold) {
    const x = q.x1 - 0.1 - cold / 2;
    box(x, 0, back + 0.3, cold, 2.3, 0.56, 0x2a2e33);
    k.box('bulb', x, 2.06, back + 0.585, cold - 0.06, 0.2, 0.006, 0xbfe4ff);
    const doors = Math.max(1, Math.round(cold / 0.7));
    for (let i = 0; i < doors; i++) {
      const dx = x - cold / 2 + (cold * (i + 0.5)) / doors;
      const dw = cold / doors - 0.05;
      k.box('bulb', dx, 0.2, back + 0.585, dw, 1.8, 0.004, 0x6a8490);
      for (const y of [0.24, 0.66, 1.08, 1.5]) {
        box(dx, y - 0.02, back + 0.62, dw, 0.015, 0.07, 0xdfe6ea);
        for (let p = dx - dw / 2 + 0.05; p < dx + dw / 2 - 0.02; p += kind === 'milk' ? 0.16 : 0.115) if (kind === 'milk') pint(k, p, y, back + 0.63, 1, 5);
          // (Step 582: two or three of a kind together; one skittle in eight colours, before.)
          else drink(k, Math.floor((p - dx + dw / 2) / 0.24) * 3 + i * 7 + Math.round(y * 5) + (q.look % 5), p, y, back + 0.625);
      }
      k.rod('shop', [dx + dw / 2 - 0.03, 0.9, back + 0.69], [dx + dw / 2 - 0.03, 1.4, back + 0.69], 0.012, STEEL, 5);
    }
  }
  // Down the middle, a stand of shelves; by the door the counter, with what is not on show behind it.
  if (q.depth >= 3) {
    const left = q.d0 + q.d1 > q.x0 + q.x1 + 0.4;
    const tx = left ? q.x0 + 0.75 : q.x1 - 0.75;
    const z = Math.min(back + 1.95, -1.25);
    // Room for somebody between the shelves and the window, or only behind them.
    const roomy = z + 0.72 < -1.05;
    // (Step 697: `cornerCounter.ts`; what was on it drew ten numbers, and the rest goes by the ones after.)
    const drawn = Array.from({ length: 10 }, () => r.next());
    cornerCounter(k, q.shade, tx, z, Math.floor(drawn[0]! * 97), -0.89 - (z + COUNTER.d / 2));
    k.somebody(tx, 0.02, z - 0.55, 0, pick([0x7a2f2a, 0x2f4a66, 0x4a5a3a]), 0x33463a);
    const len = w - 2.6;
    if (len > 0.7) {
      const gx = left ? q.x1 - 0.35 - len / 2 : q.x0 + 0.35 + len / 2;
      box(gx, 0, z, len, 1.36, 0.06, 0xe8e6de);
      for (const y of [0.12, 0.52, 0.92]) {
        box(gx, y, z + 0.14, len, 0.025, 0.26, 0xf2f0ea);
        run(gx - len / 2 + 0.03, y + 0.025, z + 0.18, len - 0.06, 0.32);
      }
      k.somebody(gx - len * 0.2, 0.02, roomy ? z + 0.72 : back + 0.95, Math.PI + 0.2, pick(SHIRTS));
      if (len > 2.5) k.somebody(gx + len * 0.25, 0.02, back + 0.98, Math.PI - 0.2, pick(SHIRTS));
    } else if (roomy) k.somebody(tx + (left ? 0.2 : -0.2), 0.02, z + 0.62, Math.PI, pick(SHIRTS));
  }
  if (kind) {
    // Light along the ceiling's edge for those who come late.
    if (kind === 'late') for (const [c, z] of [[0xff4ab0, back + 0.1], [0x4ad8ff, back + 0.75]] as const) if (q.depth > 1.7) k.box('bulb', (q.x0 + q.x1) / 2, 2.72, z, w - 0.2, 0.025, 0.025, c);
    return grocerWindow(k, q, kind);
  }
  // In the window, fruit in crates, tipped to be seen, with its price on a card (step 695: `fruitCrates.ts`).
  if (q.depth >= 1.2) for (const [i, x] of spots(q, 0.62, 0.3).entries()) fruitCrate(k, q.shade, x, FRUIT[(i + q.look) % FRUIT.length]!, i);
}

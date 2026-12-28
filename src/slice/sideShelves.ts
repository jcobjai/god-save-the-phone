import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { backs, volumes } from './bookcase';
import { BUNCHES, bunch } from './flowers';
import type { Kit } from './kit';
import { BOXED, boxOf, sideFront } from './packets';
import { print } from './prints';
import type { ShopSpec } from './shops';

type Goods = ShopSpec['goods'];
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;

/** How a trade's stock stands on a shelf: books by their spines, sleeves and cards face out, bottles, folded cloth, boxes, or few things with room about them. */
type Way = 'spines' | 'covers' | 'bottles' | 'folds' | 'boxes' | 'sparse' | 'gems';
const WAYS: Partial<Record<Goods, Way>> = {
  shelves: 'boxes', deli: 'bottles', records: 'covers', bikes: 'boxes', guitars: 'covers', screens: 'sparse', toys: 'boxes', bottles: 'boxes', books: 'spines', glasses: 'sparse', vape: 'boxes', piles: 'boxes', demo: 'sparse',
  florist: 'sparse', counters: 'sparse', beauty: 'bottles', coffee: 'boxes', gifts: 'boxes', foodhall: 'bottles', jewels: 'gems', cakes: 'boxes',
};
/** The trades whose side walls have their stock on them. */
export const STOCKED = Object.keys(WAYS) as readonly Goods[];

/** Rooms with a great deal in them already: half as many things here. */
const FULL: ReadonlySet<Goods> = new Set(['shelves', 'bottles', 'gifts', 'foodhall', 'cakes', 'deli']);

/** Trades that keep their things on white. */
const PALE: ReadonlySet<Goods> = new Set(['demo', 'screens', 'glasses']);

/** What is lit on the telephones on their boxes. */
export const SCREENS = [0x5aa8e0, 0xe07a9a, 0x7ac08a, 0xe8b850, 0x9a7ad0, 0xe06a48] as const;
const POTS = [0xb86a44, 0xf0ece2, 0x5a7a8a, 0x3a4a40, 0xd8b04a] as const;
const GOLD = 0xd9a93e;
/** Step 629: a beauty shop's jars; what is in a jar; and which of the grocers' labels are of things to eat. */
const CREAMS = [0xf2b8c0, 0xf4ece0, 0xb8d8c8, 0xd8c4e8, 0xe89a86, 0xa8cce0, 0x2f3a4a] as const;
const JAM = [0x8a1a20, 0xd87a1c, 0x5a2450, 0xd8b030, 0x4a6a24] as const;
const FOOD = [1, 2, 3, 4, 10] as const;
const LEATHER = [0x7a2430, 0x2c2a2c, 0xb5763a, 0x2c4a3c, 0xe8dcc4, 0x23304a, 0xc87a80] as const;
export const LENS = 0xcfe0e6;
const STONES = [0xe8e8f0, 0xd8322a, 0x2f9a5a, 0x2f6fd0] as const;

/** Step 622: what is drawn on the boxes of a bicycle shop (a wheel) and of a vape shop (a cloud). */
export const DRAWN = { bikes: 0x1b1d20, vape: 0xf2f4f6 } as const;
const HELMETS = [0xe8e4da, 0xd8322a, 0x2f6fd0, 0x24262a, 0xe8b83a] as const;

const mul = (c: number, k: number): number => {
  const q = new THREE.Color(c).multiplyScalar(k);
  return q.setRGB(Math.min(1, q.r), Math.min(1, q.g), Math.min(1, q.b)).getHex();
};

/**
 * GFX-MAP, step 362: shelves along the side walls of a shop. One rides past along the pavement and sees the near side wall
 * of each before anything else in it; it was a bare sheet in most. Cases with a board in the shop's colour over them, and
 * on each shelf what the trade sells the way it is kept. No dice: the hand-built street's shops share one stream.
 */
export function sideShelves(k: Kit, q: { x0: number; x1: number; depth: number; open: readonly [boolean, boolean] }, s: ShopSpec, look: number, shade: Shade): void {
  const way = WAYS[s.goods];
  if (!way) return;
  const S = GFX.shelving;
  const shallow = q.depth < S.shallow;
  const deep = shallow ? S.thin : S.deep;
  const [from, to] = [shallow ? S.front : S.from, q.depth - S.back];
  if (to - from < S.least) return;
  const n = Math.max(1, Math.round((to - from) / S.wide));
  const each = (to - from) / n;
  // (Step 686: a bookshop's are of its own dark wood; white, they were the brightest thing in it. Guitars hang by black ones; step 691: records stand on brown.)
  const wood = way === 'gems' ? 0x3a2018 : s.goods === 'books' ? 0x5a3c28 : s.goods === 'guitars' ? 0x3a3432 : s.goods === 'records' ? 0x7a5236 : [0x7a5a3c, 0xe6e1d6, 0x3a3432, 0xb08a5c][PALE.has(s.goods) ? 1 : Math.floor(hash01(look, 361) * 4)]!;
  // Step 458: a jeweller keeps things on velvet, in dark cases.
  const gems = way === 'gems';
  const velvet = [0x5a1420, 0x1c2c4a, 0x1f3f34, 0x4a2a52][Math.floor(hash01(look, 458) * 4)]!;
  const stock = s.stock?.length ? s.stock : [s.accent, 0xb8503e, s.paint, 0x4f7a6a, 0xe8dcc4];
  const tall = S.shelf[S.shelf.length - 1]! + S.over;
  for (const e of [0, 1] as const) {
    if (q.open[e]) continue;
    // `out` m from the wall to `out + thick`, `along` m into the shop at its middle.
    const put = (out: number, thick: number, y: number, h: number, along: number, long: number, color: number): void =>
      k.box('shop', e ? q.x1 - out - thick / 2 : q.x0 + out + thick / 2, y, -along, thick, h, long, color, 0, shade);
    // What stands on them, by tone: only the faces one can see, one geometry for each.
    const [faces, frame] = [new Map<number, number[]>(), new Map<number, number[]>()];
    let into = faces;
    const quad = (color: number, ...p: (readonly [number, number, number])[]): void => {
      const l = into.get(color) ?? [];
      // (On the far side of the room it is the other way about.)
      for (const i of e ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) l.push(e ? q.x1 - p[i]![0] : q.x0 + p[i]![0], p[i]![1], -p[i]![2]);
      into.set(color, l);
    };
    /** A box from the wall out: its front, its top and its two ends. */
    const pack = (out: number, y: number, h: number, along: number, long: number, color: number, back = 0.02): void => {
      const [a, b, t] = [along - long / 2, along + long / 2, y + h];
      quad(color, [out, y, a], [out, y, b], [out, t, b], [out, t, a]);
      quad(mul(color, 1.12), [out, t, a], [out, t, b], [back, t, b], [back, t, a]);
      quad(mul(color, 0.8), [back, y, a], [out, y, a], [out, t, a], [back, t, a]);
      quad(mul(color, 0.8), [out, y, b], [back, y, b], [back, t, b], [out, t, b]);
    };
    const label = (out: number, y: number, h: number, along: number, long: number, color: number): void =>
      quad(color, [out, y, along - long / 2], [out, y, along + long / 2], [out, y + h, along + long / 2], [out, y + h, along - long / 2]);
    /** Six-sided and flat to the room. */
    const six = (out: number, y: number, along: number, ru: number, rv: number, color: number): void => {
      const p = (i: number): [number, number, number] => [out, y + Math.sin((i * Math.PI) / 3) * rv, along + Math.cos((i * Math.PI) / 3) * ru];
      for (const i of [0, 2]) quad(color, p(0), p(i + 1), p(i + 2), p(i + 3));
    };
    /** The half of a bottle that is turned to the room. */
    const bottle = (mid: number, y: number, h: number, neck: number, along: number, rad: number, color: number): void => {
      const at = (i: number, rr: number, yy: number): [number, number, number] => [mid + Math.sin((i * Math.PI) / 3) * rr, yy, along - Math.cos((i * Math.PI) / 3) * rr];
      for (let i = 0; i < 3; i++) {
        const c = mul(color, [0.82, 1.08, 0.9][i]!);
        quad(c, at(i, rad, y), at(i + 1, rad, y), at(i + 1, rad, y + h), at(i, rad, y + h));
        quad(c, at(i, rad, y + h), at(i + 1, rad, y + h), at(i + 1, rad * 0.35, y + h + neck * 0.5), at(i, rad * 0.35, y + h + neck * 0.5));
      }
      label(mid + rad * 0.36, y + h + neck * 0.5, neck * 0.7, along, rad * 0.8, mul(color, 0.55));
    };
    /** The half towards the room of a turned thing: rings of radius, height and colour. */
    const lathe = (mid: number, along: number, rings: readonly (readonly [number, number, number])[]): void => {
      const at = (i: number, rr: number, yy: number): [number, number, number] => [mid + Math.sin((i * Math.PI) / 3) * rr, yy, along - Math.cos((i * Math.PI) / 3) * rr];
      for (let g = 1; g < rings.length; g++) {
        const [[r0, y0], [r1, y1, c]] = [rings[g - 1]!, rings[g]!];
        // (Where only the colour changes there is nothing to see.)
        if (y1 - y0 > 0.0005) for (let i = 0; i < 3; i++) quad(mul(c, [0.82, 1.08, 0.9][i]!), at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1));
      }
    };
    /** Of the case itself: a front and a top, and its ends or its underside where one sees them. */
    const board = (out: number, y: number, h: number, along: number, long: number, color: number, ends = false, under = false): void => {
      into = frame;
      const [a, b, t] = [along - long / 2, along + long / 2, y + h];
      quad(color, [out, y, a], [out, y, b], [out, t, b], [out, t, a]);
      if (!under) quad(mul(color, 1.12), [out, t, a], [out, t, b], [0, t, b], [0, t, a]);
      else quad(mul(color, 0.6), [0, y, a], [0, y, b], [out, y, b], [out, y, a]);
      if (ends) {
        quad(mul(color, 0.85), [0, y, a], [out, y, a], [out, t, a], [0, t, a]);
        quad(mul(color, 0.85), [out, y, b], [0, y, b], [0, t, b], [out, t, b]);
      }
      into = faces;
    };
    const more = FULL.has(s.goods) ? 1.9 : 1;
    for (let c = 0; c < n; c++) {
      const [a, m] = [from + each * c, from + each * (c + 0.5)];
      const wide = each - 0.05;
      into = frame;
      label(0.018, 0.1, tall - 0.1, m, wide, gems ? velvet : mul(wood, 0.72));
      label(deep - 0.03, 0.02, 0.1, m, wide, mul(wood, 0.6));
      into = faces;
      board(deep + 0.02, tall, 0.24, m, each, s.paint, c === 0 || c === n - 1, true);
      k.fine(() => {
        for (const at of [a + 0.025, a + each - 0.025]) pack(deep, 0.1, tall - 0.1, at, 0.03, wood, 0);
        label(deep + 0.023, tall + 0.08, 0.07, m, wide * 0.55, s.accent);
        label(deep + 0.024, tall + 0.215, 0.025, m, each, mul(s.paint, 1.3));
      });
      S.shelf.forEach((y, j) => {
        board(deep, y, 0.025, m, wide, wood);
        const room = (S.shelf[j + 1] ?? tall) - y - 0.06;
        const of = (i: number): number => hash01(look + e * 977 + c * 131 + j * 17, i);
        const tone = (i: number): number => mul(stock[Math.floor(of(i + 40) * stock.length)]!, 0.75 + 0.4 * of(i + 80));
        const top = y + 0.025;
        const long = wide - 0.08;
        // From across the street: how much of the shelf is full, in two tones.
        k.afar(() => {
          const full = way === 'sparse' || gems ? 0.35 : 0.9;
          for (const t of [-1, 1]) put(0.03, deep * 0.7, top, room * (way === 'folds' ? 0.55 : 0.75), m + (t * long) / 4, (long / 2) * full, tone(t + 2));
        });
        k.fine(() => {
          const row = (step: number, one: (at: number, w: number, i: number) => void): void => {
            const count = Math.max(1, Math.floor(long / step));
            for (let i = 0; i < count; i++) one(m - long / 2 + (long * (i + 0.5)) / count, long / count, i);
          };
          if (way === 'spines') backs(volumes(look + e * 977 + c * 131 + j * 17, long, room), deep * 0.9, (color, ...p) => quad(color, ...p.map(([along, up, out]) => [Math.max(0.02, out), top + up, m - long / 2 + along] as const)));
          else if (s.goods === 'guitars')
            // Step 611: small amplifiers, and boxes of strings between them.
            row(0.4, (at, w, i) => {
              const o = deep * 0.74;
              const [cover, cloth] = ([[0x1a1a1c, 0x8a7a5a], [0x7a3020, 0xd8c8a0], [0x1a1a1c, 0x4a4a4e], [0xb89858, 0x5a3420]] as const)[Math.floor(of(i + 4) * 4)]!;
              if (of(i) < 0.3) {
                for (let f = 0; f < 3; f++) {
                  const [z, c, high] = [at + (f - 1) * 0.12, tone(i + f), 1 + Math.floor(of(i + 8 + f) * 4)];
                  pack(o - 0.03, top, high * 0.036, z, 0.11, c);
                  for (let g = 0; g < high; g++) label(o - 0.028, top + g * 0.036 + 0.01, 0.017, z, 0.07, 0xf0ece0);
                }
                return;
              }
              const [h, long] = [Math.min(0.3, room * 0.86), w * 0.8];
              pack(o, top, h, at, long, cover);
              label(o + 0.002, top + 0.022, h * 0.7, at, long - 0.04, cloth);
              const R = Math.min(h * 0.31, long * 0.4);
              six(o + 0.004, top + 0.022 + h * 0.35, at, R, R, mul(cloth, 0.55));
              six(o + 0.006, top + 0.022 + h * 0.35, at, R * 0.36, R * 0.36, mul(cloth, 0.95));
              label(o + 0.002, top + h * 0.8, h * 0.13, at, long - 0.04, GOLD);
              for (let f = 0; f < 4; f++) label(o + 0.004, top + h * 0.835, h * 0.065, at + (f - 1.5) * long * 0.17, h * 0.07, 0x141416);
            });
          else if (way === 'covers')
            row(0.27, (at, w, i) => {
              const side = Math.min(w * 0.9, room);
              pack(deep * 0.55, top, side, at, side, tone(i));
              if (s.goods === 'records') print(k, 'sleeve', Math.floor(of(i + 3) * 24), e ? q.x1 - deep * 0.55 - 0.004 : q.x0 + deep * 0.55 + 0.004, top + side / 2, -at, side, side, ((e ? -1 : 1) * Math.PI) / 2, 0.9);
              else label(deep * 0.55 + 0.003, top + side * (0.18 + 0.3 * of(i + 3)), side * 0.32, at, side * (0.4 + 0.4 * of(i + 5)), tone(i + 7));
            });
          else if (s.goods === 'beauty')
            // Step 629: creams, tubes, bottles to press and bottles to dab, four of each together.
            row(0.115, (at, w, i) => {
              if (of(i) < 0.07) return;
              const [g, mid] = [i >> 2, deep * 0.55];
              const [c, cap, kind] = [CREAMS[Math.floor(of(g + 6) * CREAMS.length)]!, of(g + 9) < 0.6 ? GOLD : 0xf6f2ea, Math.floor(of(g + 3) * 4)];
              const R = Math.min(0.042, w * 0.42);
              const h = Math.min(room, 0.3) * [0.24, 0.62, 0.55, 0.5][kind]!;
              const mark = (y0: number, high: number): void => label(mid + R * 0.87 + 0.002, top + y0, high, at, R * 0.7, mul(c, 0.55));
              if (kind === 0) (lathe(mid, at, [[R, top, c], [R, top + h, c], [R * 1.06, top + h, cap], [R * 1.06, top + h * 1.5, cap], [0, top + h * 1.5, cap]]), mark(h * 0.35, h * 0.3));
              else if (kind === 1) (lathe(mid, at, [[R * 0.62, top, cap], [R * 0.62, top + h * 0.22, cap], [R * 0.66, top + h * 0.22, c], [R * 0.95, top + h, c]]), label(mid + R * 0.72, top + h * 0.4, h * 0.34, at, R * 0.4, mul(c, 0.55)));
              else if (kind === 2) {
                lathe(mid, at, [[R, top, c], [R, top + h * 0.78, c], [R * 0.4, top + h * 0.86, cap], [R * 0.2, top + h, cap]]);
                label(mid + R * 1.1, top + h, h * 0.09, at, R * 0.7, cap);
                mark(h * 0.22, h * 0.3);
              } else {
                lathe(mid, at, [[R * 0.8, top, c], [R, top + h * 0.5, c], [R * 0.3, top + h * 0.72, c]]);
                six(mid + R * 0.4, top + h * 0.88, at, R * 0.6, h * 0.18, cap);
              }
            });
          else if (way === 'bottles')
            // Step 629: oil, jars and tins, by name, two of each together.
            row(0.115 * more, (at, w, i) => {
              if (of(i) < 0.07) return;
              const g = i >> 1;
              const [kind, what, mid] = [Math.floor(of(g + 3) * 3), Math.floor(of(g + 6) * FOOD.length), deep * 0.52];
              const R = Math.min(kind ? 0.062 : 0.046, w * 0.42);
              const h = Math.min(room * 0.86, [0.3, 0.17, 0.13][kind]!);
              const paper = (y0: number, high: number, as: 'label' | 'tin', n: number): void => {
                const x = mid + R * 0.87 + 0.003;
                const [a, b] = [-at - R / 2, -at + R / 2];
                sideFront(k, n, e ? q.x1 - x : q.x0 + x, top + y0, high, e ? a : b, e ? b : a, as);
              };
              if (kind === 0) {
                const c = [0x9a8a1e, 0x5a2a14, 0x3d5a22][Math.floor(of(g + 9) * 3)]!;
                lathe(mid, at, [[R, top, c], [R, top + h * 0.6, c], [R * 0.34, top + h * 0.8, c], [R * 0.34, top + h, mul(c, 0.45)]]);
                paper(h * 0.12, h * 0.36, 'label', FOOD[what]!);
              } else if (kind === 1) {
                const c = JAM[Math.floor(of(g + 9) * JAM.length)]!;
                lathe(mid, at, [[R, top, c], [R, top + h * 0.76, c], [R * 0.9, top + h * 0.8, 0xe8dcc0], [R * 0.9, top + h, 0xe8dcc0]]);
                paper(h * 0.16, h * 0.44, 'label', FOOD[what]!);
              } else {
                lathe(mid, at, [[R, top, boxOf('tin', what * 3)], [R, top + h, boxOf('tin', what * 3)], [R * 0.94, top + h * 1.01, 0xc4c8ca]]);
                paper(0, h, 'tin', what * 3);
              }
            });
          else if (way === 'folds') row(0.3, (at, w, i) => { for (let f = 0; f < 3 + Math.floor(of(i) * 2.9); f++) pack(deep * 0.8, top + f * 0.043, 0.038, at + (of(i + f) - 0.5) * 0.012, w * 0.86, tone(i * 3 + f)); });
          else if (way === 'gems')
            row(0.24, (at, w, i) => {
              if (of(i) < 0.08) return;
              if (of(i + 4) < 0.6) {
                // Neck and shoulders, what is round them, and a stone.
                const h = room * (0.42 + 0.14 * of(i + 2));
                bottle(deep * 0.42, top, h * 0.5, h * 0.8, at, w * 0.32, of(i + 6) < 0.5 ? 0x17171a : 0xe9e0cc);
                const [o, y0] = [deep * 0.42 + w * 0.32 + 0.004, top + h * 0.42];
                for (const d of [-1, 1]) quad(GOLD, [o - 0.03, y0 + h * 0.42, at + d * 0.045], [o - 0.03, y0 + h * 0.42, at + d * 0.033], [o, y0, at - 0.006], [o, y0, at + 0.006]);
                label(o + 0.002, y0 - 0.022, 0.026, at, 0.024, STONES[Math.floor(of(i + 8) * STONES.length)]!);
              } else {
                pack(deep * 0.8, top, 0.03, at, w * 0.86, 0xe9e0cc);
                for (let g = 0; g < 3; g++) pack(deep * 0.62, top + 0.03, 0.05, at + (g - 1) * w * 0.27, 0.03, g === 1 ? STONES[Math.floor(of(i + 9) * STONES.length)]! : GOLD, deep * 0.45);
              }
            });
          else if (s.goods === 'florist')
            // Step 570: a bunch in each pot, two pots of a kind together.
            row(0.24, (at, _, i) => {
              if (of(i) < 0.1) return;
              const [x, high] = [e ? q.x1 - deep * 0.55 : q.x0 + deep * 0.55, 0.1 + 0.03 * of((i >> 1) + 5)];
              k.tube('shop', x, top, -at, 0.042, 0.055, high, POTS[Math.floor(of((i >> 1) + 9) * POTS.length)]!, 9, true);
              k.move(x, top + high * 0.88, -at, () => bunch(k, Math.floor(of((i >> 1) + 20) * BUNCHES), 0, 0, 0, Math.min(0.31, room * 0.8), 'bunches', 0.94), ((e ? -1 : 1) * Math.PI) / 2);
            });
          else if (s.goods === 'glasses')
            // Step 574: spectacles, each pair on a little step of its own. (Step 652: of a size to be seen, closer, and now and then the case.)
            row(0.25, (at, _, i) => {
              if (of(i) < 0.08) return;
              const [o, y0, rim] = [deep * 0.62, top + 0.075, SCREENS[Math.floor(of((i >> 1) + 9) * SCREENS.length)]!];
              if (of(i + 3) < 0.2) {
                pack(o, top, 0.055, at, 0.17, rim, o - 0.07);
                label(o + 0.002, top + 0.03, 0.006, at, 0.17, mul(rim, 0.5));
                return;
              }
              quad(0xd9d2c4, [o - 0.004, top, at - 0.075], [o - 0.004, top, at + 0.075], [o - 0.035, top + 0.07, at + 0.075], [o - 0.035, top + 0.07, at - 0.075]);
              const flat = 0.8 + 0.4 * of((i >> 1) + 5);
              for (const d of [-0.054, 0.054]) {
                six(o, y0 + 0.034, at + d, 0.052, 0.044 * flat, mul(rim, 0.6));
                six(o + 0.002, y0 + 0.034, at + d, 0.041, 0.033 * flat, LENS);
              }
              label(o + 0.001, y0 + 0.04, 0.01, at, 0.024, mul(rim, 0.6));
            });
          else if (s.goods === 'counters')
            // Handbags, boxes tied with ribbon, scarves in folds.
            row(0.36, (at, _, i) => {
              if (of(i) < 0.1) return;
              const [kind, c, o] = [Math.floor(of(i + 3) * 3), LEATHER[Math.floor(of(i + 6) * LEATHER.length)]!, deep * 0.74];
              if (kind === 0) {
                const [long, h] = [0.24 + 0.05 * of(i + 8), Math.min(0.19, room * 0.5)];
                pack(o, top, h, at, long, c, o - 0.11);
                label(o + 0.003, top + h * 0.42, h * 0.58, at, long * 0.98, mul(c, 1.3));
                label(o + 0.005, top + h * 0.36, 0.028, at, 0.04, GOLD);
                const up = h + 0.085;
                for (const d of [-1, 1]) quad(mul(c, 0.8), [o - 0.05, top + h, at + d * 0.075 - 0.008], [o - 0.05, top + h, at + d * 0.075 + 0.008], [o - 0.05, top + up, at + d * 0.045 + 0.008], [o - 0.05, top + up, at + d * 0.045 - 0.008]);
                label(o - 0.05, top + up - 0.012, 0.016, at, 0.1, mul(c, 0.8));
              } else if (kind === 1) {
                // One on another, the upper one smaller, each with its lid.
                let y0 = top;
                for (const [long, h] of [[0.26, room * 0.4], [0.19, room * 0.28]] as const) {
                  const t = LEATHER[Math.floor(of(i + 6 + Math.round(long * 50)) * LEATHER.length)]!;
                  pack(o - 0.005, y0, h, at, long, t);
                  pack(o + 0.004, y0 + h * 0.72, h * 0.28, at, long + 0.014, mul(t, 0.82));
                  label(o + 0.007, y0, h, at, 0.022, GOLD);
                  y0 += h;
                  if (of(i + 12) < 0.4) break;
                }
              } else for (let f = 0; f < 4; f++) pack(o - 0.01 * (f % 2), top + f * 0.032, 0.028, at, 0.25, LEATHER[Math.floor(of(i + 20 + f) * LEATHER.length)]!);
            });
          else if (s.goods === 'bikes')
            // Step 622: helmets, bottles for the frame, and boxes with a wheel on them.
            row(0.25, (at, w, i) => {
              if (of(i) < 0.08) return;
              const [kind, o] = [of(i + 3), deep * 0.76];
              if (kind < 0.3) {
                const [c, R, h] = [HELMETS[Math.floor(of(i + 6) * HELMETS.length)]!, 0.095, Math.min(0.13, room * 0.7)];
                const mid = deep * 0.5;
                // Up over the head in three rings, and slots along it.
                const at3 = (ring: number, j: number): [number, number, number] => {
                  const [rr, yy] = [[1, 0.12], [0.92, 0.6], [0.5, 0.95], [0, 1]][ring]!;
                  const a = (j * Math.PI) / 5;
                  return [mid + Math.sin(a) * R * 0.8 * rr!, top + h * yy!, at - Math.cos(a) * R * 1.15 * rr!];
                };
                for (let ring = 0; ring < 3; ring++) for (let j = 0; j < 5; j++) quad(mul(ring === 1 && j % 2 ? 0x2a2c30 : c, [0.85, 1, 1.12][ring]!), at3(ring, j), at3(ring, j + 1), at3(ring + 1, j + 1), at3(ring + 1, j));
              } else if (kind < 0.5) for (const d of [-0.065, 0.065]) {
                const c = tone(i + (d > 0 ? 1 : 0));
                bottle(deep * 0.5, top, Math.min(0.15, room * 0.62), 0.05, at + d, 0.036, c);
              } else {
                const [h, long, card] = [Math.min(0.26, room * 0.9), w * 0.86, tone(i >> 1)];
                pack(o, top, h, at, long, card);
                const [y0, R] = [top + h * 0.54, Math.min(h * 0.36, long * 0.4)];
                const disc = (z: number, rr: number, c: number): void => {
                  const p = (i: number): [number, number, number] => [z, y0 + Math.sin((i * Math.PI) / 6) * rr, at + Math.cos((i * Math.PI) / 6) * rr];
                  for (const i of [1, 3, 5, 7, 9]) quad(c, p(0), p(i), p(i + 1), p(i + 2));
                };
                disc(o + 0.003, R, DRAWN.bikes);
                disc(o + 0.005, R * 0.84, 0xe8e4da);
                six(o + 0.009, y0, at, R * 0.14, R * 0.14, DRAWN.bikes);
                for (const [u, v] of [[1, 0.03], [0.03, 1]] as const) label(o + 0.007, y0 - v * R * 0.78, 2 * v * R * 0.78, at, 2 * u * R * 0.78, DRAWN.bikes);
                label(o + 0.003, top + h * 0.05, h * 0.07, at, long * 0.6, 0xe8e4da);
              }
            });
          else if (way === 'sparse')
            row(0.42, (at, w, i) => {
              if (of(i) < 0.18) return;
              pack(deep * 0.8, top, 0.018, at, w * 0.6, 0xf0ece2);
              if (s.goods === 'screens' || s.goods === 'demo') {
                // Step 567: telephones in their boxes, one or a few of a kind, a picture of it on each.
                const [h, long, some] = [Math.min(0.21, room * 0.82), 0.1, 1 + Math.floor(of(i + 4) * 2.6)];
                const [card, glow] = [of(i + 6) < 0.6 ? 0xf4f2ec : 0x2a2c32, SCREENS[Math.floor(of(i + 9) * SCREENS.length)]!];
                for (let f = 0; f < some; f++) {
                  const [z, o] = [at + (f - (some - 1) / 2) * 0.112, deep * 0.68];
                  pack(o, top + 0.018, h, z, long, card, deep * 0.4);
                  label(o + 0.002, top + 0.018 + h * 0.14, h * 0.74, z, 0.064, 0x15171c);
                  label(o + 0.004, top + 0.018 + h * 0.18, h * 0.66, z, 0.055, glow);
                  label(o + 0.006, top + 0.018 + h * 0.62, h * 0.08, z, 0.034, 0xf6f6f2);
                }
                return;
              }
              pack(deep * 0.68, top + 0.018, room * (0.35 + 0.4 * of(i + 2)), at, w * (0.2 + 0.24 * of(i + 4)), of(i + 6) < 0.4 ? 0xf4f0e6 : tone(i), deep * 0.26);
            });
          else
            row(0.15 * more, (at, w, i) => {
              if (of(i) < 0.08) return;
              // Two or three of the same side by side, a pale label on each.
              const h = room * (0.45 + 0.5 * of((i >> 1) + 11));
              // Step 544: a shop that sells groceries has them by name; so (545, 546) have a chemist, a café, a baker, a gift shop.
              const kind = BOXED[s.goods];
              if (kind) {
                const what = Math.floor(of((i >> 1) + 60) * 97);
                pack(deep * 0.78, top, h, at, w * 0.88, mul(boxOf(kind, what), 0.9));
                const [a, b] = [-at - w * 0.44, -at + w * 0.44];
                sideFront(k, what, e ? q.x1 - deep * 0.78 - 0.004 : q.x0 + deep * 0.78 + 0.004, top, h, e ? a : b, e ? b : a, kind);
                return;
              }
              pack(deep * 0.78, top, h, at, w * 0.88, tone(i >> 1));
              // (A vape shop's: a cloud, and a line under it.)
              const o = deep * 0.78 + 0.003;
              for (const [d, up, R] of [[-0.17, 0.5, 0.15], [0.02, 0.58, 0.21], [0.2, 0.5, 0.14]] as const) six(o + 0.001 * (d + 1), top + h * up, at + d * w, R * w, R * w, DRAWN.vape);
              label(o, top + h * 0.2, h * 0.06, at, w * 0.5, DRAWN.vape);
            });
        });
      });
    }
    const lay = (of: ReadonlyMap<number, number[]>): void => {
      for (const [color, at] of of) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
        g.computeVertexNormals();
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
        k.add('shop', g, color, shade);
      }
    };
    lay(frame);
    k.fine(() => lay(faces));
  }
}

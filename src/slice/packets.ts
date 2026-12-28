import * as THREE from 'three';
import type { Kit } from './kit';
import { PICTURES, SHEET, type Place } from './prints';

/**
 * GFX-MAP, step 544: what corner shops sell, by its packet: thirty-two packets, sixteen tins and sixteen bottles' labels, painted
 * on the prints' sheet by `paintPackets.ts`. All of it is nobody's: what it says on them is what is in them, and how it feels about it.
 */
export type Art = 'crown' | 'sun' | 'stripes' | 'bowl' | 'dots' | 'leaf' | 'wave' | 'phone';
export interface Pack {
  name: string;
  sub: string;
  bg: number;
  ink: number;
  art: Art;
}
const [CREAM, RED, NAVY, GOLD, GREEN, TEAL, PLUM, ORANGE, SKY, DARK, PINK, BROWN] = [0xf4ecd8, 0xc22f2a, 0x24406e, 0xe6b23a, 0x2f7348, 0x2a8088, 0x6c3568, 0xe07a30, 0x8fc4dc, 0x2a2624, 0xe8a4b0, 0x7a4c2e] as const;
const pack = (name: string, sub: string, bg: number, ink: number, art: Art): Pack => ({ name, sub, bg, ink, art });
export const PACKETS: readonly Pack[] = [
  pack('OATS', 'by appointment', RED, CREAM, 'crown'), pack('FLAKES', 'mostly air', GOLD, RED, 'sun'), pack('TEA', 'strong', GREEN, GOLD, 'leaf'), pack('TEA', 'weak', CREAM, GREEN, 'leaf'),
  pack('BISCUITS', 'plain', NAVY, CREAM, 'dots'), pack('BISCUITS', 'less plain', PLUM, GOLD, 'dots'), pack('RICE', 'long', SKY, NAVY, 'bowl'), pack('RICE', 'short', CREAM, RED, 'bowl'),
  pack('SALT', 'enough', NAVY, SKY, 'wave'), pack('SUGAR', 'too much', PINK, PLUM, 'stripes'), pack('FLOUR', 'self-possessed', CREAM, NAVY, 'stripes'), pack('CRISPS', 'eleven', ORANGE, CREAM, 'sun'),
  pack('SOAP', 'for afterwards', TEAL, CREAM, 'wave'), pack('MATCHES', 'one careful owner', GOLD, DARK, 'stripes'), pack('CUSTARD', 'ceremonial', GOLD, BROWN, 'bowl'), pack('SOUP', 'to be announced', RED, GOLD, 'bowl'),
  pack('NOODLES', 'in a hurry', ORANGE, DARK, 'wave'), pack('COFFEE', 'awake', BROWN, CREAM, 'stripes'), pack('COCOA', 'asleep', DARK, PINK, 'dots'), pack('PLASTERS', 'for pride', CREAM, RED, 'dots'),
  pack('TISSUES', 'for your loss', SKY, CREAM, 'wave'), pack('BRAN', 'as ordered', BROWN, GOLD, 'leaf'), pack('RAISINS', 'formerly grapes', PLUM, CREAM, 'dots'), pack('JELLY', 'nervous', RED, PINK, 'wave'),
  pack('GRAVY', 'state occasions', DARK, GOLD, 'crown'), pack('STUFFING', 'and nonsense', GREEN, CREAM, 'leaf'), pack('ICING', 'royal', PINK, CREAM, 'crown'), pack('DATES', 'none free', BROWN, CREAM, 'sun'),
  pack('PORRIDGE', 'the middle one', TEAL, GOLD, 'bowl'), pack('CRACKERS', 'dry', NAVY, GOLD, 'crown'), pack('CHARGERS', 'fits none', DARK, SKY, 'phone'), pack('PHONE BISCUITS', 'do not answer', GREEN, GOLD, 'phone'),
];
export const TINS: readonly Pack[] = [
  pack('BEANS', '', TEAL, CREAM, 'dots'), pack('BEANS', 'again', TEAL, GOLD, 'dots'), pack('SOUP', '', RED, CREAM, 'bowl'), pack('PEAS', '', GREEN, CREAM, 'dots'),
  pack('TOMATOES', '', CREAM, RED, 'sun'), pack('PEACHES', '', ORANGE, CREAM, 'sun'), pack('SWEETCORN', '', GOLD, GREEN, 'sun'), pack('LENTILS', '', BROWN, CREAM, 'dots'),
  pack('PRUNES', '', PLUM, CREAM, 'leaf'), pack('PEARS', '', SKY, NAVY, 'leaf'), pack('BROTH', '', NAVY, GOLD, 'bowl'), pack('CHICKPEAS', '', CREAM, NAVY, 'stripes'),
  pack('CAT FOOD', 'cat', PINK, PLUM, 'stripes'), pack('DOG FOOD', 'dog', RED, GOLD, 'stripes'), pack('RHUBARB', '', PINK, RED, 'leaf'), pack('A TIN', '', CREAM, DARK, 'crown'),
];
export const LABELS: readonly Pack[] = [
  pack('WATER', '', SKY, NAVY, 'wave'), pack('SAUCE', '', RED, CREAM, 'stripes'), pack('BROWN', '', BROWN, CREAM, 'crown'), pack('OIL', '', GOLD, GREEN, 'leaf'),
  pack('VINEGAR', '', CREAM, BROWN, 'stripes'), pack('SQUASH', '', ORANGE, CREAM, 'sun'), pack('BLEACH', '', NAVY, CREAM, 'wave'), pack('SHAMPOO', '', PINK, PLUM, 'wave'),
  pack('COLA', '', DARK, CREAM, 'dots'), pack('LEMON', '', GOLD, DARK, 'sun'), pack('SYRUP', '', PLUM, GOLD, 'crown'), pack('TONIC', '', TEAL, CREAM, 'dots'),
  pack('MILK', '', CREAM, NAVY, 'stripes'), pack('JUICE', '', GREEN, GOLD, 'leaf'), pack('POLISH', '', RED, GOLD, 'sun'), pack('GINGER', '', BROWN, GOLD, 'dots'),
];
/** Step 545: a chemist's, and a shop where everything is cheap. */
export const REMEDIES: readonly Pack[] = [
  pack('TABLETS', 'for heads', CREAM, RED, 'dots'), pack('TABLETS', 'for hearts', PINK, RED, 'dots'), pack('LOZENGES', 'royal throat', RED, CREAM, 'crown'), pack('DROPS', 'look up', SKY, NAVY, 'wave'),
  pack('SALTS', 'for fainting', CREAM, TEAL, 'wave'), pack('BANDAGE', 'long', CREAM, NAVY, 'stripes'), pack('PLASTERS', 'assorted regrets', TEAL, CREAM, 'stripes'), pack('SLEEP', 'one night', NAVY, GOLD, 'sun'),
  pack('NERVE', 'two spoonfuls', ORANGE, CREAM, 'sun'), pack('THUMBS', 'after scrolling', CREAM, PLUM, 'phone'), pack('KNEES', 'rub in', GREEN, CREAM, 'leaf'), pack('PATIENCE', 'slow release', SKY, CREAM, 'dots'),
  pack('VITAMIN', 'Z', GOLD, GREEN, 'leaf'), pack('COUGH', 'politely', PLUM, CREAM, 'wave'), pack('COURAGE', 'dissolves', CREAM, ORANGE, 'crown'), pack('SNEEZES', 'bless you', TEAL, GOLD, 'dots'),
];
export const BARGAINS: readonly Pack[] = [
  pack('PEGS', 'nearly fifty', RED, GOLD, 'stripes'), pack('SPONGES', 'dry', GOLD, RED, 'dots'), pack('BULBS', 'dim', NAVY, GOLD, 'sun'), pack('TAPE', 'sticks to itself', GREEN, CREAM, 'wave'),
  pack('STRING', 'a length', BROWN, CREAM, 'wave'), pack('BATTERIES', 'once full', DARK, GOLD, 'stripes'), pack('GLUE', 'and regrets', ORANGE, CREAM, 'dots'), pack('CANDLES', 'some wick', PLUM, CREAM, 'stripes'),
  pack('CROWN', 'fits most', GOLD, PLUM, 'crown'), pack('PHONE', 'not a phone', PINK, DARK, 'phone'), pack('CUPS', 'five of six', TEAL, CREAM, 'bowl'), pack('BOWL', 'lid elsewhere', SKY, RED, 'bowl'),
  pack('HOOKS', 'no catch', CREAM, NAVY, 'stripes'), pack('PLANT', 'needs nothing', GREEN, GOLD, 'leaf'), pack('CLOTHS', 'for the rest', PINK, CREAM, 'wave'), pack('TWO FOR ONE', 'one', RED, CREAM, 'sun'),
];
/** Step 546: what a café sells to take home, what a baker puts things in, and what gift and toy shops do. */
export const BEANS: readonly Pack[] = [
  pack('BEANS', 'whole', BROWN, CREAM, 'crown'), pack('BEANS', 'ground down', DARK, GOLD, 'sun'), pack('DARK', 'very', DARK, CREAM, 'dots'), pack('DECAF', 'why', CREAM, BROWN, 'wave'),
  pack('HOUSE', 'not for sale', GREEN, CREAM, 'crown'), pack('MORNING', 'unavoidable', ORANGE, CREAM, 'sun'), pack('HIGH', 'altitude', TEAL, CREAM, 'stripes'), pack('SLOW', 'please wait', CREAM, RED, 'leaf'),
];
export const CAKE_BOXES: readonly Pack[] = [pack('CAKE', 'was', PINK, RED, 'crown'), pack('BUNS', 'a dozen, nearly', CREAM, RED, 'dots'), pack('TARTS', 'hold level', SKY, CREAM, 'sun'), pack('CRUMBS', 'by weight', CREAM, BROWN, 'stripes')];
export const PRESENTS: readonly Pack[] = [pack('GIFT', 'for whom', RED, GOLD, 'stripes'), pack('SURPRISE', 'a mug', NAVY, GOLD, 'crown'), pack('PUZZLE', 'one missing', TEAL, GOLD, 'dots'), pack('BELL', 'do not', PLUM, CREAM, 'sun')];
const LISTS = { packet: PACKETS, remedy: REMEDIES, bargain: BARGAINS, bean: BEANS, cakebox: CAKE_BOXES, present: PRESENTS, label: LABELS, tin: TINS } as const;
/** What stands in boxes on the side shelves of which trade. */
export const BOXED: Partial<Record<string, Goods>> = { shelves: 'packet', bottles: 'remedy', coffee: 'bean', cakes: 'cakebox', gifts: 'present', toys: 'present', piles: 'bargain' };
/** The colour one's sides are. */
export const boxOf = (kind: Goods, which: number): number => LISTS[kind][which % LISTS[kind].length]!.bg;
type Goods = keyof typeof LISTS;

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = [number, number, number];
const dim = (c: number, k: number): number => (Math.round((c >> 16) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);
/** The whole of a place across four corners, from `u0` to `u1` of its width; 2 px in, so that no neighbour shows. */
function face(k: Kit, p: Place, at: readonly [P, P, P, P], tone: number, u0 = 0, u1 = 1): void {
  const [a, b] = [u0, u1].map((u) => (p.x + 2 + (p.w - 4) * u) / SHEET.w) as [number, number];
  const [v0, v1] = [1 - (p.y + p.h - 2) / SHEET.h, 1 - (p.y + 2) / SHEET.h];
  k.poly('prints', at, dim(0xffffff, tone), [[a, v0], [b, v0], [b, v1], [a, v1]]);
}

/** `n` of the same packet side by side, `step` apart, the first one's place beginning at x; their fronts at z + deep / 2. */
export function packets(k: Kit, shade: Shade, which: number, x: number, y: number, z: number, w: number, h: number, deep: number, n: number, step: number, kind: Goods = 'packet'): void {
  if (n < 1) return;
  const i = which % LISTS[kind].length;
  k.box('shop', x + (n * step) / 2, y, z, n * step - (step - w), h, deep, dim(LISTS[kind][i]!.bg, 0.62), 0, shade);
  const f = z + deep / 2 + 0.003;
  for (let q = 0; q < n; q++) {
    const [a, b] = [x + (q + 0.5) * step - w / 2, x + (q + 0.5) * step + w / 2];
    face(k, PICTURES[kind][i]!, [[a, y, f], [b, y, f], [b, y + h, f], [a, y + h, f]], 0.97);
  }
}

/** The half of a tin that is turned to the shop, and its lid. */
export function tin(k: Kit, which: number, x: number, y: number, z: number, r: number, h: number): void {
  const p = PICTURES.tin[which % TINS.length]!;
  const at = (i: number, up: number): P => [x - Math.cos((i * Math.PI) / 4) * r, y + up, z + Math.sin((i * Math.PI) / 4) * r];
  for (let i = 0; i < 4; i++) face(k, p, [at(i, 0), at(i + 1, 0), at(i + 1, h), at(i, h)], [0.7, 1, 0.92, 0.6][i]!, i / 4, (i + 1) / 4);
  k.poly('shop', [at(0, h), at(1, h), at(2, h), at(3, h), at(4, h), [x, y + h, z - r]], 0xc8ccce);
}

/** A label on the front of a bottle of radius r. */
export const label = (k: Kit, which: number, x: number, y: number, z: number, w: number, h: number, tone = 0.95): void => face(k, PICTURES.label[which % LABELS.length]!, [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], tone);
/** One packet's front on a side wall: `a` and `b` are its corners along the wall, left and right as one looks at it. */
export const sideFront = (k: Kit, which: number, x: number, y: number, h: number, a: number, b: number, kind: Goods = 'packet'): void => face(k, PICTURES[kind][which % LISTS[kind].length]!, [[x, y, a], [x, y, b], [x, y + h, b], [x, y + h, a]], 0.95);

/** Step 551: a bottle behind a bar: body, shoulder, neck and stopper of four makes, light down one side of it, a label. h: as `bottle`'s. */
const MAKES = [
  // Radius, sides, how much of the height is body and shoulder, the neck's radius.
  { r: 0.036, n: 6, body: 0.86, shoulder: 0.26, neck: 0.013, tall: 1 }, { r: 0.046, n: 6, body: 0.62, shoulder: 0.2, neck: 0.015, tall: 0.86 },
  { r: 0.048, n: 4, body: 0.88, shoulder: 0.1, neck: 0.014, tall: 0.92 }, { r: 0.03, n: 6, body: 0.95, shoulder: 0.36, neck: 0.011, tall: 1.06 },
] as const;
const WHAT = [2, 5, 8, 9, 10, 11, 15] as const;
export function spirit(k: Kit, x: number, y: number, z: number, c: number, h: number, which: number): void {
  const m = MAKES[which % 4]!;
  const t = h * m.tall;
  // (A flat of it to the front, where the label goes; three flats in all, since nobody goes behind them: step 667.)
  const out = m.r * Math.cos(Math.PI / m.n);
  const glass = (r0: number, r1: number, y0: number, high: number): void => k.add('shop', new THREE.CylinderGeometry(r1, r0, high, 3, 1, true, (-3 * Math.PI) / m.n, (6 * Math.PI) / m.n).translate(x, y0 + high / 2, z), c, (_, n) => 0.62 + 0.4 * Math.max(0, n.z) + 0.12 * n.y);
  glass(m.r, m.r, y, t * m.body);
  glass(m.r, m.neck, y + t * m.body, t * m.shoulder);
  k.tube('shop', x, y + t * (m.body + m.shoulder), z, m.neck, m.neck, t * (1.36 - m.body - m.shoulder), which % 3 ? 0x1c1614 : 0xc8a24a, 5, true);
  k.fine(() => {
    const [a, b, f] = [x - out * 0.62, x - out * 0.4, z + out + 0.001];
    k.poly('shop', [[a, y + t * 0.05, f], [b, y + t * 0.05, f], [b, y + t * m.body * 0.96, f], [a, y + t * m.body * 0.96, f]], mix(c));
  });
  label(k, WHAT[which % WHAT.length]!, x + out * 0.08, y + t * m.body * 0.2, z + out + 0.002, out * 1.35, t * m.body * 0.5, 0.72);
}
/** Halfway to white. */
const mix = (c: number): number => (((c >> 16) + 255) >> 1 << 16) | ((((c >> 8) & 255) + 255) >> 1 << 8) | (((c & 255) + 255) >> 1);

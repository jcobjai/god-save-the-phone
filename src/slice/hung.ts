import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { lookOf } from './dining';
import { halo } from './flood';
import type { Kit } from './kit';
import type { ShopSpec } from './shops';
import { outlineOf } from './guitars';
import { pointed } from './facade';
import { type TreeLeaf, leafBlades } from './tree';
import { wallLantern } from './wallLantern';
import { bloom, dab } from './windowBox';

/**
 * GFX-MAP, step 110: what a shop of the town hangs on its front: a pub its painted sign, baskets of flowers and lanterns, a
 * barber the pole, and some of the rest a small sign that sticks out, with a picture of what they sell.
 */
type P = readonly [number, number];
/** Takes a flat shape in a circle of radius 1, later ones over earlier. */
type Pen = (points: readonly P[], color: number) => void;

const round = (x: number, y: number, r: number, sy = 1, from = 0, to = Math.PI * 2, n = 16): P[] => Array.from({ length: n + (to - from < 6.28 ? 1 : 0) }, (_, i) => [x + Math.cos(from + ((to - from) * i) / n) * r, y + Math.sin(from + ((to - from) * i) / n) * r * sy]);
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const turned = (l: readonly P[], a: number, x = 0, y = 0): P[] => l.map(([px, py]) => [x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)]);

const CREAM = 0xf2e8d0;
const GOLD = 0xe2b84a;
const INK = 0x1c1a1c;

/** One bird, a hand long, looking the way `s` points. */
const pigeon = (pen: Pen, x: number, y: number, s: number, c: number): void => {
  const at = (l: readonly P[]): P[] => l.map(([a, b]) => [x + a * s, y + b]);
  pen(at([[-0.42, -0.12], [-0.2, -0.17], [-0.08, 0.02], [-0.3, 0.04]]), INK);
  pen(at(round(0, 0, 0.2, 0.75)), c);
  pen(at(round(0.17, 0.17, 0.1)), 0x4a6a6a);
  pen(at([[0.25, 0.2], [0.35, 0.15], [0.25, 0.13]]), GOLD);
  pen(at(round(0.2, 0.19, 0.025, 1, 0, Math.PI * 2, 6)), 0xe2502a);
};

/** `ground`: the board's own colour, `ink`: the shop's lettering. */
export const EMBLEMS: Record<string, (pen: Pen, ground: number, ink: number, paint: number) => void> = {
  crown: (pen) => {
    const a = 0.32;
    pen(turned([[-0.55, -0.35], [0.55, -0.35], [0.5, -0.12], [-0.5, -0.12]], a), 0x8a1c2a);
    for (const [x, h] of [[-0.42, 0.42], [0, 0.6], [0.42, 0.42]] as const) {
      pen(turned([[x - 0.2, -0.12], [x + 0.2, -0.12], [x, h]], a), GOLD);
      pen(turned(round(x, h, 0.075, 1, 0, Math.PI * 2, 10), a), CREAM);
    }
    pen(turned(rect(-0.55, -0.42, 0.55, -0.24), a), GOLD);
    for (const x of [-0.32, 0, 0.32]) pen(turned(round(x, -0.33, 0.05, 1, 0, Math.PI * 2, 8), a), x ? 0x2a6a9a : 0xc8202c);
  },
  duke: (pen) => {
    pen([[-0.6, -0.75], [0.6, -0.75], [0.42, -0.35], [-0.42, -0.35]], 0x8a1c2a);
    pen(round(0, -0.02, 0.4, 1.1), 0xe8c0a0);
    pen([[-0.44, 0.1], [0.44, 0.1], [0.3, 0.5], [0.55, 0.72], [0.1, 0.6], [-0.3, 0.42]], CREAM);
    pen(round(0.56, 0.68, 0.1), 0xc8202c);
    for (const x of [-0.16, 0.16]) pen(rect(x - 0.1, 0.0, x + 0.1, 0.03), INK);
    pen([[-0.28, -0.24], [0, -0.14], [0.28, -0.24], [0.4, -0.12], [0, -0.26], [-0.4, -0.12]], 0x8a8a86);
  },
  pigeons: (pen) => {
    pen(rect(-0.8, -0.36, 0.8, -0.3), INK);
    pigeon(pen, -0.45, -0.12, 1, 0x8a949c);
    pigeon(pen, 0.42, -0.12, -1, 0xb0b4b8);
    pigeon(pen, 0, 0.36, 1, 0x6a7680);
  },
  whistle: (pen) => {
    pen(round(-0.22, -0.12, 0.36), GOLD);
    pen(rect(-0.22, -0.02, 0.62, 0.24), GOLD);
    pen(rect(0.02, 0.16, 0.18, 0.25), INK);
    pen(round(-0.22, -0.12, 0.13), 0x7a5a1c);
    for (const [x, y] of [[-0.5, 0.5], [-0.1, 0.62], [0.3, 0.5]] as const) pen([[x - 0.08, y - 0.08], [x, y - 0.16], [x + 0.08, y - 0.08], [x, y + 0.14]], 0x7ac0e0);
  },
  bell: (pen) => {
    pen([[-0.5, -0.35], [0.5, -0.35], [0.36, -0.12], [0.3, 0.3], [0.14, 0.5], [-0.14, 0.5], [-0.3, 0.3], [-0.36, -0.12]], GOLD);
    pen(rect(-0.56, -0.42, 0.56, -0.33), 0xb8862a);
    pen(round(0, -0.5, 0.12), 0x7a5a1c);
    pen(rect(-0.06, 0.48, 0.06, 0.72), 0x7a5a1c);
  },
  anchor: (pen) => {
    pen(rect(-0.05, -0.6, 0.05, 0.45), CREAM);
    pen(rect(-0.3, 0.22, 0.3, 0.32), CREAM);
    pen(round(0, 0.56, 0.14), CREAM);
    pen(round(0, 0.56, 0.07, 1, 0, Math.PI * 2, 10), 0x1c3a5a);
    for (const s of [-1, 1]) {
      pen([[0, -0.68], [s * 0.36, -0.5], [s * 0.52, -0.2], [s * 0.42, -0.22], [s * 0.28, -0.42], [0, -0.55]], CREAM);
      pen([[s * 0.62, -0.26], [s * 0.36, -0.3], [s * 0.54, -0.02]], CREAM);
    }
  },
  tankard: (pen, _g, ink) => {
    pen(rect(0.25, -0.3, 0.55, 0.25), ink);
    pen(rect(0.25, -0.18, 0.43, 0.13), INK);
    pen(rect(-0.4, -0.55, 0.3, 0.35), 0xd0902a);
    for (const x of [-0.28, -0.08, 0.12]) pen(rect(x, -0.45, x + 0.07, 0.25), 0xe8b85a);
    for (const x of [-0.3, -0.05, 0.2]) pen(round(x, 0.4, 0.19), CREAM);
  },
  glass: (pen, _g, ink) => {
    pen([[-0.55, 0.5], [0.55, 0.5], [0, -0.1]], ink);
    pen(rect(-0.035, -0.6, 0.035, -0.05), ink);
    pen(rect(-0.3, -0.66, 0.3, -0.58), ink);
    pen(round(0.05, 0.28, 0.1), 0x9af06a);
  },
  cup: (pen, _g, ink) => {
    pen(round(0.42, -0.02, 0.22), ink);
    pen(round(0.42, -0.02, 0.12), INK);
    pen([[-0.5, 0.2], [0.42, 0.2], [0.3, -0.35], [-0.38, -0.35]], ink);
    pen(rect(-0.62, -0.5, 0.55, -0.42), ink);
    for (const x of [-0.25, 0, 0.25]) pen([[x - 0.04, 0.32], [x + 0.04, 0.32], [x + 0.1, 0.5], [x + 0.04, 0.68], [x - 0.02, 0.5]], ink);
  },
  cake: (pen, _g, ink) => {
    pen([[-0.4, -0.05], [0.4, -0.05], [0.28, -0.6], [-0.28, -0.6]], ink);
    for (const [x, y, r] of [[-0.24, 0.06, 0.24], [0.24, 0.06, 0.24], [0, 0.25, 0.26]] as const) pen(round(x, y, r), 0xf0a8b8);
    pen(round(0, 0.56, 0.1), 0xc8202c);
  },
  fork: (pen, _g, ink) => {
    for (const x of [-0.36, -0.25, -0.14]) pen(rect(x - 0.03, 0.2, x + 0.03, 0.6), ink);
    pen(rect(-0.39, 0.1, -0.11, 0.22), ink);
    pen(rect(-0.29, -0.65, -0.21, 0.12), ink);
    pen([[0.18, -0.02], [0.36, -0.02], [0.38, 0.4], [0.28, 0.66], [0.18, 0.6]], ink);
    pen(rect(0.2, -0.65, 0.3, 0), ink);
  },
  book: (pen, _g, ink) => {
    for (const s of [-1, 1]) {
      pen([[0, -0.4], [s * 0.72, -0.28], [s * 0.72, 0.42], [0, 0.3]], ink);
      pen([[s * 0.04, -0.3], [s * 0.64, -0.2], [s * 0.64, 0.44], [s * 0.04, 0.34]], CREAM);
      for (const y of [-0.05, 0.08, 0.21]) pen([[s * 0.12, y - 0.02], [s * 0.55, y + 0.05], [s * 0.55, y + 0.09], [s * 0.12, y + 0.02]], 0x8a8478);
    }
  },
  guitar: (pen) => {
    const at = (l: readonly P[]): P[] => turned(l.map(([x, y]) => [x * 1.7, y * 1.6 - 0.75]), -0.35, -0.12, 0);
    pen(at(outlineOf(0, false)), 0xc87a3a);
    pen(at(round(0, 0.31, 0.055)), INK);
    pen(at(rect(-0.025, 0.36, 0.025, 0.88)), 0x4a2a16);
    pen(at(rect(-0.05, 0.86, 0.05, 1.0)), 0x4a2a16);
  },
  record: (pen, _g, ink) => {
    pen(round(0, 0, 0.72, 1, 0, Math.PI * 2, 24), INK);
    pen(round(0, 0, 0.5, 1, 0, Math.PI * 2, 20), 0x2c2a2e);
    pen(round(0, 0, 0.27), ink);
    pen(round(0, 0, 0.05, 1, 0, Math.PI * 2, 8), INK);
  },
  scissors: (pen, _g, ink) => {
    for (const s of [-1, 1]) {
      pen(turned([[-0.05, -0.1], [0.05, -0.1], [0.03, 0.72], [-0.02, 0.72]], s * 0.35), ink);
      pen(round(s * 0.24, -0.42, 0.2), ink);
      pen(round(s * 0.24, -0.42, 0.11), INK);
      pen([[0, -0.1], [s * 0.05, -0.02], [s * 0.2, -0.24], [s * 0.12, -0.3]], ink);
    }
  },
  shoe: (pen, _g, ink) => {
    pen([[-0.62, 0.35], [-0.2, 0.32], [0.05, 0.0], [0.6, -0.14], [0.7, -0.32], [-0.6, -0.32]], ink);
    pen(rect(-0.62, -0.46, 0.72, -0.34), INK);
    pen(rect(-0.62, -0.58, -0.32, -0.44), INK);
    for (const x of [-0.1, 0.0, 0.1]) pen([[x - 0.02, 0.18 - x], [x + 0.08, 0.24 - x], [x + 0.1, 0.2 - x], [x, 0.14 - x]], CREAM);
  },
  gem: (pen) => {
    pen([[-0.4, 0.35], [0.4, 0.35], [0.65, 0.08], [0, -0.6], [-0.65, 0.08]], 0x9ad8f0);
    pen([[-0.24, 0.08], [0.24, 0.08], [0, -0.6]], 0xe0f6ff);
    pen([[-0.4, 0.35], [0, 0.35], [-0.24, 0.08], [-0.65, 0.08]], 0xc0ecfa);
  },
  spectacles: (pen, _g, ink) => {
    for (const s of [-1, 1]) {
      pen(round(s * 0.4, 0, 0.33), ink);
      pen(round(s * 0.4, 0, 0.23), 0xcfe8f0);
    }
    pen(rect(-0.1, 0.04, 0.1, 0.12), ink);
  },
  flower: (pen, _g, ink) => {
    pen(rect(-0.03, -0.75, 0.03, 0.1), 0x55803c);
    pen([[0, -0.55], [0.34, -0.3], [0.3, -0.14], [0, -0.4]], 0x55803c);
    for (let i = 0; i < 6; i++) pen(round(Math.cos(i * 1.047) * 0.28, 0.25 + Math.sin(i * 1.047) * 0.28, 0.19, 1, 0, Math.PI * 2, 10), ink);
    pen(round(0, 0.25, 0.16), GOLD);
  },
  heart: (pen, _g, ink) => {
    pen([[0, -0.62], [0.6, 0.05], [0.58, 0.32], [0.36, 0.48], [0.14, 0.42], [0, 0.22], [-0.14, 0.42], [-0.36, 0.48], [-0.58, 0.32], [-0.6, 0.05]], 0xc8202c);
    pen(turned(rect(-0.72, -0.08, 0.72, 0.1), 0.15), ink);
  },
  wheel: (pen, _g, ink) => {
    pen(round(0, 0, 0.72, 1, 0, Math.PI * 2, 24), ink);
    pen(round(0, 0, 0.58, 1, 0, Math.PI * 2, 24), INK);
    for (let i = 0; i < 4; i++) pen(turned(rect(-0.6, -0.018, 0.6, 0.018), (i * Math.PI) / 4), ink);
    pen(round(0, 0, 0.12), ink);
  },
  flask: (pen, _g, ink) => {
    pen([[-0.24, -0.62], [0.24, -0.62], [0.24, 0.1], [0.09, 0.32], [0.09, 0.66], [-0.09, 0.66], [-0.09, 0.32], [-0.24, 0.1]], ink);
    pen(rect(-0.24, -0.4, 0.24, 0), CREAM);
    pen(rect(-0.05, -0.32, 0.05, -0.08), 0xc8202c);
    pen(rect(-0.12, -0.25, 0.12, -0.15), 0xc8202c);
  },
};

const PUBS = [['CROWN', 'crown'], ['DUKE', 'duke'], ['PIGEON', 'pigeons'], ['WHISTLE', 'whistle'], ['ORDER', 'bell'], ['DOCK', 'anchor']] as const;
const TRADES: Partial<Record<ShopSpec['goods'], string>> = {
  bar: 'glass', coffee: 'cup', cakes: 'cake', restaurant: 'fork', books: 'book', guitars: 'guitar', records: 'record', tailor: 'scissors', shoes: 'shoe', jewels: 'gem', glasses: 'spectacles', florist: 'flower', tattoo: 'heart', bikes: 'wheel', bottles: 'flask',
};

/** Which picture is on a shop's sign; null if its trade has none. */
export function emblemOf(s: ShopSpec): string | null {
  if (s.goods === 'pub') return PUBS.find(([w]) => s.sign.includes(w))?.[1] ?? 'tankard';
  return TRADES[s.goods] ?? null;
}

/** A sign that sticks out from the wall at `x`, its foot at `y`, painted on both sides. */
function sign(k: Kit, x: number, y: number, emblem: string, board: boolean, ground: number, ink: number, paint: number): void {
  const [w, h] = board ? [0.78, 0.98] : [0.66, 0.66];
  const top = y + h + 0.1;
  const mid = 0.3 + w / 2;
  k.rod('iron', [x, top, 0], [x, top, mid + w / 2 + 0.06], 0.016, 0x17181a, 6, true);
  k.rod('iron', [x, top + 0.36, 0], [x, top, mid], 0.01, 0x17181a, 5, true);
  k.add('iron', new THREE.TorusGeometry(0.08, 0.009, 4, 10).rotateY(Math.PI / 2).translate(x, top + 0.1, 0.12), 0x17181a);
  if (board) k.box('lamp', x, y + h + 0.03, mid, 0.05, 0.02, w * 0.5, 0xffd9a0);
  // (Step 114) From the hooks down it swings.
  k.swinging(top, () => {
    for (const s of [-1, 1]) k.rod('swing', [x, y + h * (board ? 1 : 0.92), mid + s * w * 0.3], [x, top, mid + s * w * 0.3], 0.007, 0x17181a, 4, true);
    if (board) {
      k.box('swing', x, y, mid, 0.05, h, w, paint, 0.01);
      for (const s of [-1, 1]) k.box('swing', x + s * 0.026, y + 0.05, mid, 0.006, h - 0.1, w - 0.1, GOLD);
    } else k.add('swing', new THREE.CylinderGeometry(w / 2, w / 2, 0.05, 20).rotateZ(Math.PI / 2).translate(x, y + h / 2, mid), ink);
    for (const s of [-1, 1])
      k.move(x + s * (board ? 0.03 : 0.026), y + h / 2, mid, () => {
        let up = 0.001;
        const lay = (l: readonly P[], c: number): void => void k.poly('swing', l.map(([a, b]) => [a, b, (up += 0.0004)] as const).map(([a, b]) => [a, b, up] as const), c);
        lay(board ? rect(-w / 2 + 0.07, -h / 2 + 0.07, w / 2 - 0.07, h / 2 - 0.07) : round(0, 0, w / 2 - 0.03, 1, 0, Math.PI * 2, 20), ground);
        EMBLEMS[emblem]!((l, c) => lay(l.map(([a, b]) => [a * w * 0.42, b * w * 0.42]), c), ground, ink, paint);
      }, (s * Math.PI) / 2);
  });
}

/** A basket on a bracket: moss, a head of flowers in two colours, and green that hangs over the sides. */
export function flowerBasket(k: Kit, x: number, y: number, two: readonly number[], r: Rng, z = 0.46): void {
  k.rod('iron', [x, y + 0.62, 0], [x, y + 0.62, z + 0.04], 0.014, 0x17181a, 5, true);
  k.rod('iron', [x, y + 0.3, 0], [x, y + 0.6, z * 0.7], 0.009, 0x17181a, 4, true);
  // (Step 128) From the hook down it swings.
  k.swinging(y + 0.6, () => {
    for (let i = 0; i < 3; i++) k.rod('hungLeaf', [x + Math.cos(i * 2.1) * 0.19, y + 0.06, z + Math.sin(i * 2.1) * 0.19], [x, y + 0.6, z], 0.005, 0x222222, 3, true);
    k.ball('hungLeaf', x, y - 0.02, z, 0.19, 0x3a2f20, 0.75, 7);
    const petals: TreeLeaf[][] = two.map(() => []);
    let flowers = 0;
    k.afar(() => k.ball('hungLeaf', x, y + 0.08, z, 0.27, 0x456f37, 0.85, 8));
    for (let i = 0; i < GFX.hung.leaves; i++) {
      const a = r.next() * Math.PI * 2;
      const up = r.next();
      const trail = up < 0.35;
      const flower = !trail && r.next() < GFX.hung.blooms;
      const out = trail ? 0.2 + r.next() * 0.07 : 0.3 * Math.sqrt(1 - ((up - 0.35) / 0.65) ** 2) + 0.02;
      const h = trail ? 0.05 - r.next() * 0.4 : 0.04 + ((up - 0.35) / 0.65) * 0.26;
      if (flower) {
        // Held just clear of the leaves, looking out.
        const [c, s, o] = [Math.cos(a), Math.sin(a), out + 0.02];
        const l = Math.hypot(1, 0.2 + up);
        const which = r.next() < 0.6 ? 0 : 1;
        const [at, face]: [number, number, number][] = [[x + c * o, y + h + 0.02, z + s * o], [c / l, (0.2 + up) / l, s / l]];
        if (flowers++ % GFX.windowBox.far.of === 0) k.afar(() => dab(k, 'hungLeaf', at!, face!, GFX.windowBox.far.size, two[which]!));
        bloom(petals[which]!, at!, face!, 0.05 + r.next() * 0.02, r.next() * Math.PI, 0.82 + 0.3 * r.next());
        continue;
      }
      const size = 0.09 + r.next() * 0.05;
      const g = pointed(size * 1.1, size * 1.65);
      // Facing out from the middle, no two alike.
      g.rotateX(trail ? -0.2 + r.next() * 0.4 : -up * 1.1 + (r.next() - 0.5) * 0.8);
      g.rotateZ((r.next() - 0.5) * 1.6);
      g.rotateY(Math.PI / 2 - a + (r.next() - 0.5) * 0.7);
      g.translate(x + Math.cos(a) * out, y + h, z + Math.sin(a) * out);
      k.add('hungLeaf', g, [0x4a7a3a, 0x64934a, 0x38632f, 0x7ea656][r.int(4)]!);
    }
    petals.forEach((list, i) => list.length && leafBlades(k, list, () => 1, two[i]!, 'hungLeaf', true));
  });
}

const BLOOMS = [[0xe03a5a, 0xf4efe4], [0xf07aa8, 0x9a5cd0], [0xf2a53a, 0xd8324f], [0x9a5cd0, 0xf4efe4], [0xf4efe4, 0xf2c94a]] as const;

/** `piers`: where the wall is between the windows of the floor above. */
export function hung(k: Kit, w: number, s: ShopSpec, piers?: readonly number[]): void {
  const look = lookOf(s.sign);
  const seed = look ^ Math.round(w * 977);
  const r = new Rng(seed);
  const emblem = emblemOf(s);
  // Clear of the door's end, where there is one.
  const left = s.door > 0.6 || (s.door > 0.4 && r.next() < 0.5);
  const x = left ? 0.42 : w - 0.42;
  const two = BLOOMS[look % BLOOMS.length]!;
  const places = (piers ?? [w * 0.3, w * 0.5, w * 0.7]).filter((p) => p > 0.5 && p < w - 0.5 && Math.abs(p - x) > 0.6).slice(0, 5);
  if (s.goods === 'pub') {
    if (!s.blank) sign(k, x, 4.25, emblem!, true, [0x1c3a5a, 0x2a4a34, 0x5a1c24, 0xd8c49a][look % 4]!, s.accent, s.paint);
    if (w > 3) {
      for (const bx of places) flowerBasket(k, bx, 4.3, two, r);
      for (const lx of [0.17, w - 0.17]) {
        wallLantern(k, lx, 2.5, { r: 0.13, out: 0.38, roof: 0x9a7434, iron: 0x17181a, mat: 'brass' });
        halo(k, lx, 2.5, 0.14, w);
      }
    }
    return;
  }
  // Step 264: one to a shop, where its name is.
  if (s.goods === 'barber' && s.blank) return;
  if (s.goods === 'barber') {
    k.move(left ? 0.17 : w - 0.17, 1.95, 0.32, () => {
      k.tube('chrome', 0, -0.06, 0, 0.09, 0.09, 0.06, 0xdddddd, 16);
      k.tube('barberPole', 0, 0, 0, 0.075, 0.075, 0.75, 0xffffff, 30, true);
      k.tube('chrome', 0, 0.75, 0, 0.09, 0.09, 0.06, 0xdddddd, 16);
      k.ball('chrome', 0, 0.86, 0, 0.07, 0xdddddd, 1, 10);
      for (const y of [-0.03, 0.78]) k.rod('chrome', [0, y, 0], [0, y, -0.26], 0.015, 0xaaaaaa, 5);
    });
    return;
  }
  if (!emblem || new Rng((seed >>> 0) * 31 + 7).next() > GFX.hung.share) return;
  if (!s.blank) sign(k, x, 4.2, emblem, false, s.paint, s.accent, s.paint);
  if (s.goods === 'florist') for (const bx of places) flowerBasket(k, bx, 4.3, two, r);
}

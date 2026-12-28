import * as THREE from 'three';
import { flatPack } from './flatPack';
import { Rng } from '../core/rng';
import { shopType, type ShopTypeId } from '../map/shops';
import type { NavData } from '../map/types';
import { Kit } from './kit';
import { face } from './props';
import { goodsFor, type ShopSpec } from './shops';
import { type Building, SIGNED } from './slice';
import { GFX } from '../config';
import { ceilingScreen, greatScreen, screenHall, playScreens, screenStuff } from './greatScreen';
import { overhead } from './overhead';
import { hungGuitar } from './stockists';
import type { MergePlan } from './merge';

/**
 * The landmarks (LDN-SIGNATURE, docs/SIGNATURE_FRONTS.md): the fronts people remember, debranded. Each is found by its
 * streets (a junction and which side of it), not by a position, so a re-bake does not lose them. The town rebuilds them
 * like any other front, with this file's spec and extras in place of what the bake says.
 */

type XZ = readonly [number, number];
export interface SigFront {
  id: number;
  a: XZ;
  b: XZ;
  length: number;
  h: number;
  /** A side wall, not a street front (GFX-MAP). */
  side?: boolean;
  sig?: Sig;
}
export interface Sig {
  id: string;
  /** The front the name and the big pieces go on. */
  main: boolean;
  /** Which of the landmark's fronts this is, along the street. */
  n: number;
}

type Compass = 'N' | 'S' | 'E' | 'W' | '';
interface Pick {
  id: string;
  /** The street the fronts face. */
  street: string;
  /** Measured from where these two streets meet. */
  from: readonly [string, string];
  /** Which side of the street the building stands on (so which way it faces); '' = either. */
  side: Compass;
  /** Which way along the street from the junction; '' = either. */
  way: Compass;
  /** Distance of a front's middle from the junction, metres. */
  range: readonly [number, number];
  /** How many fronts at most, nearest the junction first. */
  most: number;
}

/** Leo's four first, then the rest of the list (docs/SIGNATURE_FRONTS.md). North is -z. */
const PICKS: readonly Pick[] = [
  { id: 'furniture', street: 'Oxford Street', from: ['Oxford Street', 'Regent Street'], side: 'N', way: 'E', range: [6, 60], most: 6 },
  { id: 'furniture', street: 'Regent Street', from: ['Oxford Street', 'Regent Street'], side: 'E', way: 'N', range: [6, 45], most: 4 },
  { id: 'twigg', street: 'Oxford Street', from: ['Oxford Street', 'Newman Street'], side: 'N', way: 'W', range: [6, 40], most: 4 },
  { id: 'palace', street: 'Charing Cross Road', from: ['Charing Cross Road', 'Shaftesbury Avenue'], side: 'W', way: 'N', range: [4, 45], most: 4 },
  { id: 'palace', street: 'Shaftesbury Avenue', from: ['Charing Cross Road', 'Shaftesbury Avenue'], side: 'N', way: 'W', range: [4, 45], most: 4 },
  { id: 'outernot', street: 'Charing Cross Road', from: ['Charing Cross Road', 'Denmark Street'], side: 'E', way: 'N', range: [4, 40], most: 4 },
  { id: 'timberly', street: 'Great Marlborough Street', from: ['Great Marlborough Street', 'Regent Street'], side: 'S', way: 'E', range: [10, 60], most: 5 },
  { id: 'tinsoldier', street: 'Regent Street', from: ['Regent Street', 'Great Marlborough Street'], side: 'E', way: 'S', range: [30, 75], most: 4 },
  { id: 'palladino', street: 'Argyll Street', from: ['Argyll Street', 'Great Marlborough Street'], side: 'E', way: 'N', range: [6, 45], most: 4 },
  { id: 'clearroom', street: 'Regent Street', from: ['Regent Street', 'Hanover Street'], side: 'W', way: 'S', range: [6, 45], most: 4 },
  { id: 'percy', street: 'Oxford Street', from: ['Oxford Street', 'Poland Street'], side: 'S', way: '', range: [6, 40], most: 4 },
  { id: 'pile', street: 'Oxford Street', from: ['Oxford Street', 'Hanway Street'], side: 'N', way: '', range: [4, 40], most: 4 },
  { id: 'lantern', street: 'Charing Cross Road', from: ['Charing Cross Road', 'Manette Street'], side: 'W', way: 'N', range: [4, 36], most: 4 },
  { id: 'shows', street: 'Shaftesbury Avenue', from: ['Shaftesbury Avenue', 'Wardour Street'], side: 'N', way: 'W', range: [8, 130], most: 8 },
  { id: 'domino', street: 'Tottenham Court Road', from: ['Tottenham Court Road', 'Oxford Street'], side: 'E', way: 'N', range: [6, 50], most: 4 },
  { id: 'denmark', street: 'Denmark Street', from: ['Denmark Street', 'Charing Cross Road'], side: '', way: 'E', range: [6, 80], most: 10 },
];

/** Unit vectors for the compass, in world x, z. */
const DIR: Record<Exclude<Compass, ''>, XZ> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

type Line = { name: string; pts: readonly XZ[] };

function nearestOn(lines: readonly Line[], x: number, z: number): { name: string; d: number; p: XZ } {
  let best = { name: '', d: Infinity, p: [x, z] as XZ };
  for (const l of lines)
    for (let i = 0; i + 1 < l.pts.length; i++) {
      const [a, b] = [l.pts[i]!, l.pts[i + 1]!];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const p: XZ = [a[0] + dx * t, a[1] + dz * t];
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < best.d) best = { name: l.name, d, p };
    }
  return best;
}

/** Where two named streets meet (or come nearest). */
function junction(lines: readonly Line[], A: string, B: string): XZ | null {
  const a = lines.filter((l) => l.name === A);
  const b = lines.filter((l) => l.name === B);
  if (!a.length || !b.length) return null;
  let best: { d: number; p: XZ } = { d: Infinity, p: [0, 0] };
  for (const l of a)
    for (const p of l.pts) {
      const q = nearestOn(b, p[0], p[1]);
      if (q.d < best.d) best = { d: q.d, p: [(p[0] + q.p[0]) / 2, (p[1] + q.p[1]) / 2] };
    }
  return best.d < 30 ? best.p : null;
}

/** Mark the landmark fronts. Returns what was found, for the scenes. */
export function pickSignatures(fronts: SigFront[], nav: NavData): Record<string, number> {
  const lines: Line[] = nav.roads.edges.filter((e) => e.name).map((e) => ({ name: e.name!, pts: e.points as readonly XZ[] }));
  const found: Record<string, number> = {};
  const seen = new Map<string, SigFront[]>();
  for (const p of PICKS) {
    const j = junction(lines, p.from[0], p.from[1]);
    if (!j) continue;
    const list: { f: SigFront; d: number }[] = [];
    for (const f of fronts) {
      // A side wall (GFX-MAP) is nobody's landmark.
      if (f.sig || f.side) continue;
      const mx = (f.a[0] + f.b[0]) / 2;
      const mz = (f.a[1] + f.b[1]) / 2;
      const d = Math.hypot(mx - j[0], mz - j[1]);
      if (d < p.range[0] || d > p.range[1]) continue;
      if (p.way && (mx - j[0]) * DIR[p.way][0] + (mz - j[1]) * DIR[p.way][1] < 0) continue;
      // The street in front of it (frame z points at the street). A building on the north side faces south.
      const nx = -(f.b[1] - f.a[1]) / f.length;
      const nz = (f.b[0] - f.a[0]) / f.length;
      if (p.side && -(nx * DIR[p.side][0] + nz * DIR[p.side][1]) < 0.3) continue;
      const s = nearestOn(lines, mx + nx * 6, mz + nz * 6);
      if (s.name !== p.street || s.d > 7) continue;
      list.push({ f, d });
    }
    list.sort((q, r) => q.d - r.d);
    for (const { f } of list.slice(0, p.most)) {
      f.sig = { id: p.id, main: false, n: 0 };
      const l = seen.get(p.id);
      if (l) l.push(f);
      else seen.set(p.id, [f]);
    }
  }
  for (const [id, list] of seen) {
    // Numbered along the first front's direction; the main one is the longest of those nearest the middle.
    const [ux, uz] = [list[0]!.b[0] - list[0]!.a[0], list[0]!.b[1] - list[0]!.a[1]];
    list.sort((p, q) => (p.a[0] + p.b[0]) * ux + (p.a[1] + p.b[1]) * uz - ((q.a[0] + q.b[0]) * ux + (q.a[1] + q.b[1]) * uz));
    list.forEach((f, i) => (f.sig!.n = i));
    const main = [...list].sort((p, q) => q.length - p.length)[0]!;
    main.sig!.main = true;
    found[id] = list.length;
  }
  return found;
}

// --- Looks ------------------------------------------------------------------------------------------------------

type SignMaker = (text: string, board: number, ink: number, serif: boolean) => string;
export interface SigContext {
  mats: Map<string, THREE.Material>;
  sign: SignMaker;
}

const SANS = "'Gill Sans', 'Gill Sans MT', Futura, sans-serif";
const SERIF = "Didot, 'Bodoni 72', Georgia, serif";
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const OWN_ROOMS: ReadonlySet<ShopSpec['goods']> = new Set(['bikes', 'guitars', 'gallery', 'florist', 'screens', 'toys', 'jewels', 'bottles', 'books', 'wash', 'glasses', 'vape', 'piles', 'demo', 'foodhall', 'counters', 'bank', 'hotel', 'shoes', 'beauty', 'coffee', 'fryer', 'lunch', 'steamers', 'tattoo', 'gifts', 'roast', 'tailor', 'curtain', 'boarded']);

function shopOf(type: ShopTypeId, sign: string, over: Partial<ShopSpec> = {}): ShopSpec {
  const t = shopType(type);
  const d = t.display;
  const goods: ShopSpec['goods'] = d === 'bar' ? 'bar' : d === 'foyer' ? 'theatre' : ['mannequins', 'curtain', 'glassbox'].includes(d) ? 'rails' : 'shelves';
  // GFX-MAP, step 28: the rooms that show what is sold are the heroes' too.
  const shown = goodsFor(d, type);
  if (OWN_ROOMS.has(shown)) return { id: `t_${type}`, paint: t.frame, accent: t.ink, sign, goods: shown, door: 0.5, lights: 4, riser: Math.max(0.2, t.riser), stock: t.goods?.map((g) => g[2]), room: t.room, ...over };
  return { id: `t_${type}`, paint: t.frame, accent: t.ink, sign, goods, door: 0.5, lights: 4, riser: Math.max(0.2, t.riser), stock: t.goods?.map((g) => g[2]), room: t.room, ...over };
}

/** A banner across the upper floors, drawn by `draw` on a canvas of the front's own shape. */
function banner(ctx: SigContext, key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, glows = 0.4): string {
  const k = Math.min(1, 1024 / Math.max(w, h) / 40);
  return face(ctx.mats, key, Math.round(w * 40 * k * 2) || 64, Math.round(h * 40 * k * 2) || 64, draw, glows);
}

function lettering(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, font: string, fill: string): void {
  let s = size;
  do g.font = `bold ${s}px ${font}`;
  while (g.measureText(text).width > max && (s -= 2) > 8);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

/** A row of bulbs along a line, as a theatre canopy has. */
function bulbs(k: Kit, x0: number, x1: number, y: number, z: number, step = 0.22): void {
  for (let x = x0; x <= x1 + 1e-6; x += step) k.ball('bulb', x, y, z, 0.035, 0xffe2a8, 1, 8);
}

/** A theatre canopy over the doors: a glazed box with bulbs round its edge and its name along the front. */
function canopy(k: Kit, ctx: SigContext, w: number, name: string, board: number, ink: number): void {
  const d = 1.9;
  k.box('iron', w / 2, 3.95, d / 2, w - 0.2, 0.42, d, 0x17181a, 0.02);
  for (const s of [-1, 1]) k.rod('iron', [w / 2 + s * (w / 2 - 0.4), 4.35, d - 0.1], [w / 2 + s * (w / 2 - 0.4), 6.2, 0.05], 0.025, 0x17181a);
  const key = ctx.sign(name, board, ink, true);
  k.add(key, new THREE.PlaneGeometry(w - 0.5, 0.36).translate(w / 2, 4.16, d + 0.005));
  bulbs(k, 0.2, w - 0.2, 4.4, d - 0.02);
  bulbs(k, 0.2, w - 0.2, 3.92, d + 0.02);
}

/** Show artwork: the title and a picture, for a theatre's upper floors. */
function poster(ctx: SigContext, key: string, w: number, h: number, title: string, sub: string, bg: readonly [string, string], ink: string, pic: 'pigeon' | 'phone' | 'mask' | 'lion' | 'disco' | 'slipper' | 'lamp'): string {
  return banner(ctx, key, w, h, (g, W, H) => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, bg[0]);
    grad.addColorStop(1, bg[1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = ink;
    g.lineWidth = Math.max(3, W * 0.008);
    g.strokeRect(W * 0.03, H * 0.03, W * 0.94, H * 0.94);
    // The picture: simple shapes, in the ink.
    g.fillStyle = ink;
    const cx = W / 2;
    const cy = H * 0.42;
    const R = Math.min(W, H) * 0.2;
    g.beginPath();
    if (pic === 'pigeon' || pic === 'phone') {
      g.ellipse(cx, cy, R * 1.1, R * 0.7, -0.2, 0, Math.PI * 2);
      g.moveTo(cx + R * 0.9, cy - R * 0.4);
      g.arc(cx + R * 0.95, cy - R * 0.55, R * 0.38, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(cx + R * 1.3, cy - R * 0.6);
      g.lineTo(cx + R * 1.65, cy - R * 0.5);
      g.lineTo(cx + R * 1.3, cy - R * 0.42);
      g.fill();
      if (pic === 'phone') {
        g.fillStyle = bg[0];
        g.fillRect(cx - R * 0.2, cy - R * 0.25, R * 0.36, R * 0.6);
        g.fillStyle = ink;
      }
    } else if (pic === 'mask') {
      g.ellipse(cx, cy, R, R * 1.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = bg[0];
      g.beginPath();
      g.ellipse(cx - R * 0.4, cy - R * 0.2, R * 0.22, R * 0.14, 0.2, 0, Math.PI * 2);
      g.ellipse(cx + R * 0.4, cy - R * 0.2, R * 0.22, R * 0.14, -0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
    } else if (pic === 'lion') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        g.moveTo(cx, cy);
        g.arc(cx, cy, R * 1.25, a, a + 0.3);
      }
      g.fill();
      g.fillStyle = bg[1];
      g.beginPath();
      g.arc(cx, cy, R * 0.7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
    } else if (pic === 'disco') {
      g.arc(cx, cy, R, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = bg[0];
      for (let i = -3; i <= 3; i++) g.fillRect(cx - R, cy + i * R * 0.28, R * 2, R * 0.05);
      g.fillStyle = ink;
    } else if (pic === 'slipper') {
      g.moveTo(cx - R * 1.3, cy + R * 0.4);
      g.quadraticCurveTo(cx, cy - R, cx + R * 1.3, cy + R * 0.4);
      g.lineTo(cx + R * 0.9, cy + R * 0.7);
      g.lineTo(cx - R * 1.1, cy + R * 0.7);
      g.fill();
    } else {
      g.ellipse(cx, cy, R * 1.3, R * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(cx + R * 1.1, cy - R * 0.2, R * 0.7, R * 0.16);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lettering(g, title, W / 2, H * 0.76, W * 0.86, Math.round(H * 0.11), SERIF, ink);
    lettering(g, sub, W / 2, H * 0.88, W * 0.8, Math.round(H * 0.05), SANS, ink);
  }, 0.45);
}

interface Look {
  spec: (b: Building, s: Sig, ctx: SigContext, f: SigFront) => Building;
  extras?: (k: Kit, w: number, b: Building, r: Rng, ctx: SigContext) => void;
}

const MOSS = 0x2f4a32;
const CREAM = 0xf1ead2;
const PLUM = 0x3e1834;
const BRASS = 0xc9a24a;

const SHOWS = [
  ['LES MISSED CALLS', 'A NEW PRODUCTION OF AN OLD VOICEMAIL', ['#1b1b22', '#5a1d24'], '#f2e6c8', 'phone'],
  ['PHONE OF THE OPERA', 'HE IS THERE, INSIDE YOUR POCKET', ['#0c0c10', '#2a2a34'], '#f4f2ea', 'mask'],
  ['THE LION SLEEPS', '(ON THE NIGHT BUS)', ['#e08a2a', '#7a2a10'], '#1a120a', 'lion'],
  ['MAMMA MIA, MY CHARGER', 'THE FEEL-GOOD SEARCH OF THE YEAR', ['#2a3d8a', '#d04a8a'], '#fff4e0', 'disco'],
] as const;

export const LOOKS: Record<string, Look> = {
  // 1. The flat-pack corner at Oxford Circus.
  furniture: {
    spec: (b, s, ctx) => ({ ...b, wall: 'portland', wallColor: 0xf4efe0, trim: 'portland', trimColor: 0xece4d0, top: 'none', boxes: false, quoins: false, giant: false, shop: shopOf('department', ctx.sign('FURNITURE', MOSS, CREAM, false), { paint: MOSS, accent: CREAM, lights: 3, awning: undefined, door: s.main ? 0.5 : 0.85 }) }),
    extras: (k, w, b, _r, ctx) => {
      const s = b.sig!;
      const top = b.h - 0.14 - 1.6;
      const y0 = 4.7;
      if (top - y0 < 3) return;
      const step = 7 + s.n * 23;
      const key = banner(ctx, `sig:furniture:${s.n}`, w, top - y0, (g, W, H) => {
        g.fillStyle = '#f6f3ea';
        g.fillRect(0, 0, W, H);
        g.strokeStyle = '#1d2a1f';
        g.lineWidth = Math.max(2, W * 0.004);
        g.strokeRect(W * 0.02, H * 0.02, W * 0.96, H * 0.96);
        g.fillStyle = '#1d2a1f';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        lettering(g, `STEP ${step} OF 312`, W * 0.06, H * 0.04, W * 0.88, Math.round(H * 0.075), SANS, '#1d2a1f');
        // Step 445: how it is put together, a different step on each.
        flatPack(g, W, H, s.n);
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.arc(W * 0.13 + i * W * 0.1, H * 0.915, W * 0.032, 0, Math.PI * 2);
          g.fillStyle = '#b8bcc0';
          g.fill();
          g.stroke();
          g.fillStyle = '#1d2a1f';
          g.fillRect(W * (0.13 + i * 0.1 - 0.02), H * 0.915 - W * 0.004, W * 0.04, W * 0.008);
        }
        lettering(g, s.main ? 'x 1 (spare)' : `x ${4 + s.n}`, W * 0.56, H * 0.89, W * 0.38, Math.round(H * 0.055), SANS, '#1d2a1f');
      }, 0.06);
      k.sheet(key, w / 2, y0, 0.32, w - 0.2, top - y0);
      for (const x of [0.1, w - 0.1]) k.box('iron', x, y0, 0.25, 0.08, top - y0, 0.08, 0x2a2e31);
      k.box('iron', w / 2, top, 0.25, w, 0.08, 0.08, 0x2a2e31);
      // On the main front: the name in tall box letters on the roof, and parcels waiting by the door.
      if (s.main) {
        const name = ctx.sign('FURNITURE', MOSS, CREAM, false);
        k.box('iron', w / 2, b.h - 0.14, -0.6, Math.min(w - 1, 9), 2.2, 0.25, MOSS, 0.03);
        k.add(name, new THREE.PlaneGeometry(Math.min(w - 1.2, 8.8), 1.9).translate(w / 2, b.h - 0.14 + 1.1, -0.47));
        for (let i = 0; i < 5; i++) k.box('card', w * 0.8 + (i % 2) * 0.12, i * 0.09, 0.9, 1.6, 0.08, 0.6, 0xc8a878, 0.004);
      }
    },
  },

  // 2. The wizard-gift flagship on Oxford Street.
  twigg: {
    spec: (b, s, ctx) => ({ ...b, shop: shopOf('gifts', ctx.sign(s.main ? 'ASH & TWIGG' : 'ASH & TWIGG · WANDS', PLUM, BRASS, true), { paint: PLUM, accent: BRASS, lights: 5, riser: 0.6, awning: undefined, room: 0x2a1a22, stock: [0x5a3a2a, 0x2a1a12, 0x7a5a3a, BRASS] }) }),
    extras: (k, w, b, r, ctx) => {
      const s = b.sig!;
      // Candles floating in the window, lit, at no particular height.
      for (let i = 0; i < Math.floor(w / 0.55); i++) {
        const x = 0.5 + i * 0.55 + r.next() * 0.2;
        if (x > w - 0.4) break;
        const y = 2.0 + r.next() * 0.9;
        const z = -0.4 - r.next() * 1.2;
        k.tube('porcelain', x, y, z, 0.03, 0.03, 0.16 + r.next() * 0.1, 0xf4eedc, 10);
        k.ball('lamp', x, y + 0.24, z, 0.02, 0xffc870, 1.6, 6);
      }
      // A motto under the fascia.
      const motto = face(ctx.mats, 'sig:twigg:motto', 512, 48, (g, W, H) => {
        g.fillStyle = hex(PLUM);
        g.fillRect(0, 0, W, H);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        lettering(g, 'PURVEYORS OF STICKS SINCE TUESDAY', W / 2, H / 2 + 2, W * 0.92, 30, SERIF, hex(BRASS));
      }, 0.3);
      k.add(motto, new THREE.PlaneGeometry(Math.min(w - 0.8, 6), 0.22).translate(w / 2, 2.82, 0.12));
      if (!s.main) return;
      // A hanging sign: a brass pigeon in a top hat on a bracket.
      k.rod('iron', [w - 0.6, 4.6, 0.05], [w - 0.6, 4.6, 1.25], 0.025, 0x15181a);
      k.rod('iron', [w - 0.6, 4.2, 0.05], [w - 0.6, 4.6, 0.9], 0.015, 0x15181a);
      k.move(w - 0.6, 4.05, 1.1, () => {
        k.ball('brass', 0, 0, 0, 0.22, BRASS, 0.8, 16);
        k.ball('brass', 0, 0.2, 0.16, 0.12, BRASS, 1, 14);
        k.add('brass', new THREE.ConeGeometry(0.04, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0.18, 0.32), 0xb08a3a);
        k.tube('trim', 0, 0.3, 0.16, 0.08, 0.08, 0.02, 0x111111, 14);
        k.tube('trim', 0, 0.32, 0.16, 0.055, 0.055, 0.17, 0x111111, 14);
        k.ball('brass', 0, -0.18, -0.24, 0.1, BRASS, 0.5, 10);
      });
      // A wand over the fascia, lit at the tip.
      k.rod('timber', [0.6, 3.75, 0.25], [w * 0.55, 4.25, 0.25], 0.04, 0x3a2416);
      k.ball('lamp', w * 0.55, 4.26, 0.25, 0.09, 0xfff0c0, 1, 12);
      // The queue: posts and a red rope along the kerb side of the pavement.
      for (let i = 0; i <= Math.floor((w - 1) / 1.6); i++) {
        const x = 0.5 + i * 1.6;
        k.tube('chrome', x, 0, 1.6, 0.14, 0.14, 0.04, 0xb8b2a4, 14);
        k.tube('chrome', x, 0.04, 1.6, 0.025, 0.025, 0.92, 0xd8d2c4, 10);
        k.ball('chrome', x, 0.98, 1.6, 0.04, 0xd8d2c4, 1, 10);
        if (x + 1.6 < w) {
          const pts = Array.from({ length: 9 }, (_, q) => new THREE.Vector3(x + (q / 8) * 1.6, 0.92 - Math.sin((q / 8) * Math.PI) * 0.16, 1.6));
          k.add('canvas', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.018, 6), 0x8a1420);
        }
      }
    },
  },

  // 3. The red-brick theatre on Cambridge Circus, and its own show.
  palace: {
    spec: (b, s, ctx) => ({ ...b, wall: 'brickRed', wallColor: 0xffffff, trim: 'terracotta', trimColor: 0xd8875c, top: 'bracket', giant: true, bands: true, boxes: false, win: { ...b.win, dress: 'arch', stone: 'terracotta', stoneColor: 0xd8875c, guard: false }, shop: shopOf('theatre', ctx.sign(s.main ? 'THE PALACE' : 'THE PALACE · BOX OFFICE', 0x111111, 0xf2d48a, true), { paint: 0x5a1a14, accent: 0xf2d48a, goods: 'theatre', awning: undefined, lights: 3 }) }),
    extras: (k, w, b, _r, ctx) => {
      const s = b.sig!;
      canopy(k, ctx, w, s.main ? 'NOW PLAYING' : 'PARTS ONE AND TWO', 0x111111, 0xf2d48a);
      const top = b.h - 0.14 - 1.6;
      if (top - 5 < 3) return;
      const key = poster(ctx, `sig:palace:${s.main ? 'main' : 'side'}`, w - 1, top - 5, 'THE CURSED CHARGER', 'PARTS ONE AND TWO', ['#0d0d10', '#24161a'], '#e8c46a', 'phone');
      k.sheet(key, w / 2, 5, 0.45, w - 1.2, top - 5);
      k.box('iron', w / 2, top, 0.26, w - 1, 0.06, 0.06, 0x111111);
      if (s.main) {
        // The name in the frieze, lit, and a terracotta pediment over it.
        const name = ctx.sign('THE PALACE', 0x5a1a14, 0xf2d48a, true);
        k.add(name, new THREE.PlaneGeometry(Math.min(w - 1, 8), 0.7).translate(w / 2, b.h - 0.14 - 1.1, 0.33));
        const tri = new THREE.Shape([new THREE.Vector2(-w * 0.3, 0), new THREE.Vector2(w * 0.3, 0), new THREE.Vector2(0, 1.4)]);
        k.add('terracotta', new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false }).translate(w / 2, b.h - 0.14, -0.1), 0xd8875c);
      }
    },
  },

  // 4. The screens at Tottenham Court Road.
  outernot: {
    spec: (b, s, ctx) => ({ ...b, wall: 'concrete', wallColor: 0x3a3d42, trim: 'concrete', trimColor: 0x2a2d31, top: 'none', boxes: false, bands: false, quoins: false, giant: false, shop: shopOf('tech', ctx.sign(s.main ? 'OUTERNOT — THE NOT BUILDING' : 'OUTERNOT', 0x0d0f14, 0xf4f4f2, false), { paint: 0x1a1c20, accent: 0xf4f4f2, goods: 'none', lights: 2, awning: undefined, room: 0x101218 }) }),
    extras: (k, w, b, r, ctx) => {
      const s = b.sig!;
      const top = b.h - 0.14 - 0.4;
      screenHall(k, w, Math.min(GFX.room.depth, b.shop?.depth ?? GFX.room.depth), r);
      // Screens floor to roof over the face, framed in black; one moving picture over all the fronts.
      screens(ctx.mats);
      k.box('trim', w / 2, 4.3, 0.12, w, top - 4.3, 0.2, 0x0b0c0e);
      greatScreen(k, s.n % 3, 0.06, w - 0.06, 4.6, top, 0.23);
      // And low down, the atrium's mouth: a screen ceiling glowing over the pavement.
      ceilingScreen(k, s.n % 3, 0.2, w - 0.2, 4.15, 0.05, 1.45);
      k.box('trim', w / 2, 4.15, 0.75, w, 0.15, 1.6, 0x0b0c0e);
    },
  },

  // 5. Mock Tudor on Great Marlborough Street.
  timberly: {
    spec: (b, _s, ctx) => ({ ...b, wall: 'stuccoWhite', wallColor: 0xf2efe6, trim: 'timber', trimColor: 0x2a1e16, top: 'bracket', boxes: false, bands: true, win: { ...b.win, dress: 'flat', panes: [4, 4], frame: 0x1a1410, stone: 'timber', stoneColor: 0x2a1e16, guard: false }, shop: shopOf('department', ctx.sign("TIMBERLY'S", 0x141210, 0xe8d8a8, true), { paint: 0x1e1712, accent: 0xe8d8a8, awning: undefined, lights: 6 }) }),
    extras: (k, w, b, _r, ctx) => {
      const s = b.sig!;
      const top = b.h - 0.14 - 1.05;
      // Black oak studs and braces over the render.
      for (let x = 0.25; x < w; x += 0.6) k.box('timber', x, 4.0, 0.06, 0.16, top - 4.0, 0.12, 0x2a1e16, 0.01);
      for (let y = 4.0; y < top - 1.4; y += 3.05)
        for (let x = 0.25; x + 1.2 < w; x += 2.4) {
          k.rod('timber', [x, y + 0.2, 0.08], [x + 1.2, y + 1.6, 0.08], 0.06, 0x2a1e16, 4);
          k.rod('timber', [x + 2.4, y + 0.2, 0.08], [x + 1.2, y + 1.6, 0.08], 0.06, 0x2a1e16, 4);
        }
      if (!s.main) return;
      // A clock over the door, struck by a carved pigeon.
      const dial = face(ctx.mats, 'sig:timberly:clock', 256, 256, (g, W, H) => {
        g.fillStyle = '#efe6cc';
        g.beginPath();
        g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#1a1410';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `bold 26px ${SERIF}`;
        ['XII', 'III', 'VI', 'IX'].forEach((t, i) => g.fillText(t, W / 2 + Math.sin((i * Math.PI) / 2) * W * 0.36, H / 2 - Math.cos((i * Math.PI) / 2) * H * 0.36));
        g.lineWidth = 8;
        g.strokeStyle = '#1a1410';
        g.beginPath();
        g.moveTo(W / 2, H / 2);
        g.lineTo(W / 2 + W * 0.2, H / 2 - H * 0.1);
        g.moveTo(W / 2, H / 2);
        g.lineTo(W / 2, H / 2 - H * 0.32);
        g.stroke();
      }, 0.3);
      k.box('timber', w / 2, 4.3, 0.2, 1.5, 1.9, 0.4, 0x2a1e16, 0.02);
      k.add(dial, new THREE.CircleGeometry(0.6, 32).translate(w / 2, 5.25, 0.41));
      k.move(w / 2 + 0.95, 4.35, 0.3, () => {
        k.ball('timber', 0, 0.35, 0, 0.22, 0x8a8a8a, 0.8, 12);
        k.ball('timber', 0, 0.58, 0.1, 0.11, 0x8a8a8a, 1, 12);
        k.rod('brass', [0, 0.45, 0.1], [-0.4, 0.7, 0.1], 0.02, BRASS, 6);
      });
    },
  },

  // 6. The toy shop on Regent Street: the TIN SOLDIER flagship.
  tinsoldier: {
    spec: (b, s, ctx) => ({ ...b, shop: shopOf('toys', ctx.sign('TIN SOLDIER', 0xb3201b, 0xffffff, true), { lights: 4, awning: undefined, door: s.main ? 0.5 : 0.2 }) }),
    extras: (k, w, b) => {
      if (!b.sig!.main) return;
      // Two guardsmen taller than the door, in green and gold.
      for (const x of [w / 2 - 1.5, w / 2 + 1.5])
        k.move(x, 0, 0.9, () => {
          k.box('gloss', 0, 0, 0, 0.7, 0.18, 0.7, 0x17181a, 0.02);
          for (const s of [-0.13, 0.13]) k.tube('gloss', s, 0.18, 0, 0.11, 0.11, 1.0, 0x1d1f24, 16);
          k.tube('gloss', 0, 1.15, 0, 0.32, 0.3, 1.0, 0x1f5a3a, 20);
          k.tube('brass', 0, 1.3, 0, 0.33, 0.33, 0.08, BRASS, 20, true);
          k.ball('gloss', 0, 2.38, 0, 0.24, 0xf0c8a8, 1.05, 18);
          for (const s of [-0.08, 0.08]) k.ball('gloss', s, 2.42, 0.22, 0.035, 0x111111, 1, 8);
          k.ball('gloss', 0, 2.3, 0.22, 0.05, 0xd84a4a, 1, 8);
          k.tube('gloss', 0, 2.55, 0, 0.22, 0.24, 0.6, 0x1f5a3a, 20);
          k.tube('brass', 0, 2.55, 0, 0.245, 0.245, 0.06, BRASS, 20, true);
          for (const s of [-1, 1]) k.rod('gloss', [s * 0.33, 2.05, 0], [s * 0.38, 1.3, 0.05], 0.07, 0x1f5a3a, 10);
        });
      // A bubble machine over the door.
      k.box('plastic', w / 2, 3.72, 0.35, 0.6, 0.25, 0.3, 0xf2d43a, 0.04);
      for (let i = 0; i < 9; i++) k.ball('glass', w / 2 - 0.6 + (i % 3) * 0.6, 4.1 + Math.floor(i / 3) * 0.45, 0.8 + (i % 2) * 0.3, 0.06 + (i % 3) * 0.02, 0xd8e8ff, 1, 10);
    },
  },

  // 7. The columned theatre on Argyll Street.
  palladino: {
    spec: (b, s, ctx) => ({ ...b, wall: 'portland', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, top: 'bracket', giant: !s.main, shop: shopOf('theatre', ctx.sign('THE PALLADINO', 0x14213d, 0xf2d48a, true), { goods: 'theatre', awning: undefined }) }),
    extras: (k, w, b, _r, ctx) => {
      const s = b.sig!;
      canopy(k, ctx, w, s.main ? 'CINDERELLA AND THE GLASS PHONE CASE' : 'THE PALLADINO', 0x14213d, 0xf2d48a);
      if (!s.main) return;
      // A portico of six columns from the canopy to the cornice.
      const y0 = 4.4;
      const y1 = b.h - 0.14 - 1.4;
      for (let i = 0; i < 6; i++) {
        const x = 0.6 + ((w - 1.2) * i) / 5;
        k.tube('portland', x, y0, 0.6, 0.3, 0.3, 0.3, 0xe8e0cc, 20);
        k.tube('portland', x, y0 + 0.3, 0.6, 0.24, 0.2, y1 - y0 - 0.7, 0xf0e8d6, 24);
        k.tube('portland', x, y1 - 0.4, 0.6, 0.2, 0.34, 0.4, 0xf0e8d6, 20);
      }
      k.box('portland', w / 2, y1, 0.45, w, 0.6, 0.9, 0xf0e8d6, 0.03);
      const name = ctx.sign('THE PALLADINO', 0x14213d, 0xf2d48a, true);
      k.add(name, new THREE.PlaneGeometry(Math.min(w - 1, 7), 0.5).translate(w / 2, y1 + 0.3, 0.91));
      const key = poster(ctx, 'sig:palladino', w - 1.6, Math.min(5, y1 - y0 - 1), 'CINDERELLA', 'AND THE GLASS PHONE CASE · THIS YEAR AND, AGAIN, NEXT', ['#14213d', '#3a5aa0'], '#f2e6b8', 'slipper');
      k.sheet(key, w / 2, y0 + 0.5, 0.25, w - 1.8, Math.min(5, y1 - y0 - 1));
    },
  },

  // 8. Regent Street: the CLEARROOM flagship.
  clearroom: {
    spec: (b, s, ctx) => ({ ...b, wall: 'portland', wallColor: 0xffffff, shop: shopOf('tech', ctx.sign('CLEARROOM', 0xf4f4f2, 0x1a1c1e, false), { lights: 1, awning: undefined, door: s.main ? 0.5 : 0.85, room: 0xf2f2f0 }) }),
    extras: (k, w, b, _r, ctx) => {
      // One plain lit glyph hanging in the glass: a rounded square, nothing else.
      k.box('lamp', w / 2, 2.0, -0.5, 0.7, 0.7, 0.04, 0xffffff, 0.15);
      k.rod('iron', [w / 2, 2.7, -0.5], [w / 2, 3.1, -0.5], 0.006, 0xaaaaaa, 4);
      // A long timber table of phones, chained.
      k.box('timber', w / 2, 0.75, -2.0, w * 0.7, 0.06, 1.0, 0xc8a878, 0.01);
      for (const x of [w * 0.2, w * 0.8]) k.box('timber', x, 0, -2.0, 0.08, 0.75, 0.9, 0xc8a878);
      for (let i = 0; i < Math.floor(w * 0.7 / 0.5); i++) k.box('plastic', w * 0.15 + 0.25 + i * 0.5, 0.81, -1.8, 0.1, 0.01, 0.2, 0x15171a, 0.003);
      if (!b.sig!.main) return;
      const note = face(ctx.mats, 'sig:clear:note', 512, 64, (g, W, H) => {
        g.fillStyle = '#f4f4f2';
        g.fillRect(0, 0, W, H);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        lettering(g, 'DISPLAY MODELS ARE TETHERED. YES, ALL OF THEM.', W / 2, H / 2, W * 0.94, 26, SANS, '#1a1c1e');
      }, 0.2);
      k.add(note, new THREE.PlaneGeometry(1.6, 0.2).translate(w * 0.25, 1.3, 0.03));
    },
  },

  // 9. Black and gold Deco on Oxford Street: the PERCY & MABEL flagship.
  percy: {
    spec: (b, _s, ctx) => ({ ...b, wall: 'gloss', wallColor: 0x15161a, trim: 'brass', trimColor: BRASS, top: 'none', boxes: false, bands: false, quoins: false, giant: false, win: { ...b.win, dress: 'plain', frame: 0x15161a, stone: 'gloss', stoneColor: 0x15161a, guard: false }, shop: shopOf('foodhall', ctx.sign('PERCY & MABEL', 0x15161a, 0xe8c46a, false), { paint: 0x15161a, accent: 0xe8c46a, awning: undefined }) }),
    extras: (k, w, b) => {
      const top = b.h - 0.14;
      // Gilt fins up the face, stepping at the top.
      for (let x = 0.4; x < w; x += 1.4) {
        k.box('brass', x, 4.0, 0.12, 0.12, top - 4.0, 0.24, BRASS, 0.01);
        k.box('brass', x, top, 0.12, 0.2, 0.5 + ((x * 7) % 3) * 0.3, 0.3, BRASS, 0.02);
      }
    },
  },

  // 10. The value giant at the east end: THE GREAT PILE flagship.
  pile: {
    spec: (b, s, ctx) => ({ ...b, shop: shopOf('value', ctx.sign('THE GREAT PILE', 0x1d6fb8, 0xffffff, false), { awning: undefined, door: s.main ? 0.5 : 0.15 }) }),
    extras: (k, w, b, _r, ctx) => {
      const top = b.h - 0.14 - 1.6;
      if (top - 4.7 < 3) return;
      const key = banner(ctx, 'sig:pile', w, top - 4.7, (g, W, H) => {
        g.fillStyle = '#1d6fb8';
        g.fillRect(0, 0, W, H);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        lettering(g, 'EVERYTHING.', W / 2, H * 0.38, W * 0.9, Math.round(H * 0.22), SANS, '#ffffff');
        lettering(g, 'ALSO, MORE.', W / 2, H * 0.68, W * 0.9, Math.round(H * 0.16), SANS, '#ffe24a');
      }, 0.35);
      k.sheet(key, w / 2, 4.7, 0.3, w - 0.3, top - 4.7);
      // Paper bags by the door, somebody's.
      for (let i = 0; i < 3; i++) k.box('card', w * 0.7 + i * 0.4, 0, 1.0, 0.34, 0.42, 0.18, 0x9a7a52, 0.01);
    },
  },

  // 11. The big bookshop on Charing Cross Road: the LANTERN BOOKS flagship.
  lantern: {
    spec: (b, _s, ctx) => ({ ...b, wall: 'concrete', wallColor: 0xf2f2f0, shop: shopOf('books', ctx.sign('LANTERN BOOKS', 0x111111, 0xffffff, false), { paint: 0x111111, accent: 0xffffff, awning: undefined, lights: 2 }) }),
    extras: (k, w) => {
      // Books stacked in the windows, spines out.
      const cols = [0xa8322a, 0x2a4a7a, 0xe8d8a8, 0x3a6a3a, 0x1a1a1a, 0xc87a2a];
      for (let x = 0.6; x < w - 0.6; x += 0.9)
        for (let y = 0; y < 5; y++) k.box('card', x, 0.5 + y * 0.05, -0.35, 0.22 - (y % 2) * 0.03, 0.045, 0.3, cols[(Math.round(x * 3) + y) % cols.length]!, 0.003);
    },
  },

  // 12. The Shaftesbury Avenue theatres: four invented shows.
  shows: {
    spec: (b, s, ctx) => ({ ...b, shop: shopOf('theatre', ctx.sign(SHOWS[s.n % SHOWS.length]![0], 0x111111, 0xf2e6c8, true), { goods: 'theatre', awning: undefined }) }),
    extras: (k, w, b, _r, ctx) => {
      const [title, sub, bg, ink, pic] = SHOWS[b.sig!.n % SHOWS.length]!;
      canopy(k, ctx, w, title, 0x111111, 0xf2e6c8);
      const top = b.h - 0.14 - 1.6;
      if (top - 5 < 3) return;
      const key = poster(ctx, `sig:show:${title}`, w - 1, top - 5, title, sub, bg, ink, pic);
      k.sheet(key, w / 2, 5, 0.45, w - 1.2, top - 5);
    },
  },

  // 13. The Deco theatre on Tottenham Court Road, with a pigeon on the canopy.
  domino: {
    spec: (b, _s, ctx) => ({ ...b, wall: 'portland', wallColor: 0xf4efe2, top: 'none', shop: shopOf('theatre', ctx.sign('THE DOMINO', 0x111111, 0xf2d48a, false), { goods: 'theatre', awning: undefined }) }),
    extras: (k, w, b, _r, ctx) => {
      canopy(k, ctx, w, 'THE DOMINO', 0x111111, 0xf2d48a);
      if (!b.sig!.main) return;
      // A pigeon with a guitar, larger than life, on the canopy.
      k.move(w / 2, 4.4, 1.0, () => {
        k.ball('portland', 0, 0.9, 0, 0.75, 0x8a8f96, 0.8, 18);
        k.ball('portland', 0, 1.65, 0.35, 0.35, 0x8a8f96, 1, 16);
        k.add('portland', new THREE.ConeGeometry(0.09, 0.3, 10).rotateX(Math.PI / 2).translate(0, 1.6, 0.8), 0xd8a84a);
        for (const s of [-0.3, 0.3]) k.rod('portland', [s, 0.2, 0], [s, 0, 0.1], 0.04, 0xd86a4a, 6);
        k.add('timber', new THREE.CylinderGeometry(0.35, 0.35, 0.12, 20).rotateX(Math.PI / 2).translate(0.2, 0.95, 0.65), 0xc85a2a);
        k.rod('timber', [0.2, 0.95, 0.72], [-0.7, 1.6, 0.72], 0.05, 0x3a2416);
      });
    },
  },

  // 14. Denmark Street: guitar shops.
  denmark: {
    spec: (b, s, ctx) => ({ ...b, shop: shopOf('guitars', ctx.sign(['FRET & FRET', 'THE LEFT HANDER', 'SIX STRINGS ATTACHED', 'TIN PAN', 'STRUM & DRANG'][s.n % 5]!, [0x111111, 0x6a1c1c, 0x1c2f4a, 0x2a2a2a, 0x3a2a1a][s.n % 5]!, 0xf2e6c8, s.n % 2 === 0), { awning: undefined }) }),
    extras: (k, w, _b, r) => {
      // Guitars hung in the window, over those on stands and clear of the door in the middle.
      for (let x = 0.7; x < w - 0.6; x += 0.7) if (Math.abs(x - w / 2) > 0.8) hungGuitar(k, x, 1.42 + r.next() * 0.12, -0.3, r);
    },
  },
};

for (const [id, l] of Object.entries(LOOKS)) if (l.extras) SIGNED.set(id, (k, w, b, r) => l.extras!(k, w, b, r, current!));
let current: SigContext | null = null;

/** The landmark's spec in place of what the bake says. */
export function signed(b: Building, f: SigFront, ctx: SigContext): Building {
  current = ctx;
  const look = LOOKS[f.sig!.id];
  if (!look) return b;
  const own = look.spec({ ...b, grand: undefined }, f.sig!, ctx, f);
  return { ...own, win: ofItsWall(own), sig: f.sig };
}

/** Step 375: its windows, with no bricks over them where its wall is of something else. */
function ofItsWall({ wall, win, trim, trimColor }: Building): Building['win'] {
  if ((win.dress !== 'flat' && win.dress !== 'arch') || /brick|terracotta/.test(wall)) return win;
  if (wall === 'portland') return { ...win, dress: 'key', stone: trim, stoneColor: trimColor };
  return { ...win, dress: wall === 'stuccoWhite' && win.stone !== 'timber' ? 'architrave' : 'plain' };
}

// --- The screens ---------------------------------------------------------------------------------------------------

/**
 * Step 32: a landmark's lettering and screens are made when it is first built, and each was a shader made while riding
 * past. One of each sort stands in from the start, to be drawn behind the loading screen (`src/gfx/warm.ts`).
 */
export function standIns(mats: Map<string, THREE.Material>): THREE.Group {
  face(mats, 'sig:warm:plain', 4, 4, () => {});
  face(mats, 'sig:warm:glow', 4, 4, () => {}, 1);
  screens(mats);
  // A landmark's own parts are drawn as they are, with no dissolve: a second shader of each. Hidden; the warm-up shows it.
  const still = new THREE.Group();
  still.name = 'sig:warm';
  still.visible = false;
  const own = new Map<string, THREE.Material>();
  for (const glows of [0, 1]) {
    const g = new THREE.PlaneGeometry(0.001, 0.001);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3));
    still.add(new THREE.Mesh(g, own.get(face(own, `w${glows}`, 4, 4, () => {}, glows))));
  }
  return still;
}

function screens(mats: Map<string, THREE.Material>): void {
  if (!mats.has('sig:screen')) mats.set('sig:screen', screenStuff());
}

/** Move the screens on. */
export function tickSignatures(now: number): void {
  playScreens(now / 1000);
}

// --- Pieces that are not a front: the gate and lanterns over Gerrard Street, the arch over Carnaby Street, the show
// banner on the studied theatre in Old Compton Street (#13, #14, #16). Built once with the town, shown near. ---------

/**
 * Street centre lines from the OSM extract (`data/soho-overpass.json`: Gerrard Street way 4082553, Carnaby Street way
 * 4253858), in world x, z. Neither is in the road graph (both are pedestrian), so they are written here; a re-fetch
 * should move them only by a metre or two.
 */
const GERRARD: readonly XZ[] = [[217, 287], [222, 284], [234, 277], [247, 270], [285, 246], [351, 208], [359, 204]];
const CARNABY: readonly XZ[] = [[-180, 192], [-182, 189], [-214, 143], [-220, 134], [-244, 98], [-260, 74], [-270, 59], [-285, 35], [-291, 22]];
/** The studied stretch's theatre front (slice.ts N331, first half), which is the Prince Edward's. */
const PRINCE = { a: [301.83, 66.91] as XZ, b: [321.94, 55.04] as XZ, share: 0.5, h: 17.4 };

/** The point s metres along a line, and the line's direction there. */
function along(line: readonly XZ[], s: number): { p: XZ; d: XZ } {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    if (s <= L || i + 2 === line.length) return { p: [a[0] + d[0] * Math.min(s, L), a[1] + d[1] * Math.min(s, L)], d };
    s -= L;
  }
  return { p: line[0]!, d: [1, 0] };
}
const lengthOf = (line: readonly XZ[]): number => line.slice(1).reduce((t, b, i) => t + Math.hypot(b[0] - line[i]![0], b[1] - line[i]![1]), 0);

/** How far from p, going d, the first building front is (the street's own walls). */
function reach(fronts: readonly SigFront[], p: XZ, d: XZ, max = 16): number {
  let best = max;
  for (const o of fronts) {
    const ex = o.b[0] - o.a[0];
    const ez = o.b[1] - o.a[1];
    const den = d[0] * ez - d[1] * ex;
    if (Math.abs(den) < 1e-6) continue;
    const t = ((o.a[0] - p[0]) * ez - (o.a[1] - p[1]) * ex) / den;
    const u = ((o.a[0] - p[0]) * d[1] - (o.a[1] - p[1]) * d[0]) / den;
    if (t > 0.5 && u >= -0.02 && u <= 1.02 && t < best) best = t;
  }
  return best;
}

/** A frame with x across the street from wall to wall at p (and its span), y up, z along the street. */
function across(fronts: readonly SigFront[], p: XZ, d: XZ, y: number): { frame: THREE.Matrix4; span: number } {
  const n: XZ = [-d[1], d[0]];
  const l = reach(fronts, p, [-n[0], -n[1]]);
  const r = reach(fronts, p, n);
  const a: XZ = [p[0] - n[0] * l, p[1] - n[1] * l];
  const X = new THREE.Vector3(n[0], 0, n[1]);
  const Z = new THREE.Vector3(-X.z, 0, X.x);
  return { frame: new THREE.Matrix4().makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(a[0], y, a[1]), span: l + r };
}

const RED = 0xb3201b;
const GOLD = 0xd8a84a;
const JADE = 0x2f6a52;

/** A paifang-style gate, painted and roofed, with no lettering: two red columns, beams, friezes, a tiled roof. */
function gate(k: Kit, ctx: SigContext, span: number): void {
  const x0 = 0.7;
  const x1 = span - 0.7;
  const top = 7.2;
  // The frieze: our own pattern of interlocking lozenges and clouds in jade, blue and gold.
  const frieze = face(ctx.mats, 'sig:gate:frieze', 512, 64, (g, W, H) => {
    g.fillStyle = '#1f4f7a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#d8a84a';
    g.fillRect(0, 0, W, 5);
    g.fillRect(0, H - 5, W, 5);
    for (let x = 0; x < W; x += 48) {
      g.fillStyle = '#2f6a52';
      g.beginPath();
      g.moveTo(x + 24, 10);
      g.lineTo(x + 44, H / 2);
      g.lineTo(x + 24, H - 10);
      g.lineTo(x + 4, H / 2);
      g.fill();
      g.strokeStyle = '#e8c46a';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x + 24, H / 2, 9, 0, Math.PI * 2);
      g.stroke();
    }
  }, 0.2);
  for (const x of [x0, x1]) {
    k.box('granite', x, 0, 0, 1.1, 0.7, 1.1, 0xb8b2a6, 0.03);
    k.tube('gloss', x, 0.7, 0, 0.3, 0.3, top - 0.7, RED, 20);
    k.tube('brass', x, 0.7, 0, 0.33, 0.33, 0.12, GOLD, 20);
    k.tube('brass', x, top - 1.9, 0, 0.32, 0.32, 0.1, GOLD, 20);
    // Stone lions are a real thing at real gates; ours are round guardian stones, uncarved.
    k.ball('granite', x + (x === x0 ? 0.9 : -0.9), 0.55, 0.9, 0.45, 0xc8c2b6, 1.1, 14);
  }
  // Beams and friezes, both faces.
  for (const [y, h] of [[top - 1.7, 0.35], [top - 0.9, 0.5]] as const) {
    k.box('gloss', span / 2, y, 0, x1 - x0 + 1.2, h, 0.5, RED, 0.02);
    for (const z of [0.255, -0.255]) k.add(frieze, new THREE.PlaneGeometry(x1 - x0 + 0.6, h * 0.7).rotateY(z < 0 ? Math.PI : 0).translate(span / 2, y + h / 2, z));
  }
  // Brackets under the roof, gold-tipped.
  for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 8) k.box('gloss', x, top - 0.4, 0, 0.14, 0.4, 0.8, JADE, 0.02);
  // The roof: a jade-tiled hip with upturned ends, a ridge and gold finials.
  const W = x1 - x0 + 2.4;
  const prof = new THREE.Shape([new THREE.Vector2(-1.2, 0), new THREE.Vector2(1.2, 0), new THREE.Vector2(0.35, 0.8), new THREE.Vector2(-0.35, 0.8)]);
  k.add('glazed', new THREE.ExtrudeGeometry(prof, { depth: W, bevelEnabled: false }).rotateY(Math.PI / 2).translate(span / 2 - W / 2, top, 0), 0x2a6a4a);
  k.box('gloss', span / 2, top + 0.8, 0, W - 0.4, 0.18, 0.3, RED, 0.02);
  for (const s of [-1, 1]) {
    k.rod('glazed', [span / 2 + s * (W / 2), top + 0.02, 1.15], [span / 2 + s * (W / 2 + 0.45), top + 0.5, 1.35], 0.07, 0x2a6a4a, 6);
    k.rod('glazed', [span / 2 + s * (W / 2), top + 0.02, -1.15], [span / 2 + s * (W / 2 + 0.45), top + 0.5, -1.35], 0.07, 0x2a6a4a, 6);
    k.ball('brass', span / 2 + s * (W / 2 - 0.3), top + 1.05, 0, 0.16, GOLD, 1.3, 12);
  }
  k.ball('brass', span / 2, top + 1.1, 0, 0.24, GOLD, 1, 14);
}

/** A string of red lanterns from wall to wall, sagging, at about first-floor-sill height. */
function lanterns(k: Kit, span: number, y: number, r: Rng): void {
  const sag = Math.min(0.9, span * 0.06);
  const yAt = (x: number): number => y - sag * 4 * (x / span) * (1 - x / span);
  for (let i = 0; i < 10; i++) k.rod('iron', [(i / 10) * span, yAt((i / 10) * span), 0], [((i + 1) / 10) * span, yAt(((i + 1) / 10) * span), 0], 0.008, 0x1a1a1a, 4);
  const n = Math.max(2, Math.floor(span / 1.9));
  for (let i = 1; i < n; i++) {
    const x = (i / n) * span + (r.next() - 0.5) * 0.2;
    const ly = yAt(x) - 0.42;
    k.rod('iron', [x, yAt(x), 0], [x, ly + 0.26, 0], 0.006, 0x1a1a1a, 3);
    k.ball('lamp', x, ly, 0, 0.24, 0xd8301e, 1.2, 10);
    k.tube('brass', x, ly + 0.22, 0, 0.12, 0.12, 0.06, GOLD, 10);
    k.tube('brass', x, ly - 0.3, 0, 0.12, 0.12, 0.06, GOLD, 10);
    k.tube('canvas', x, ly - 0.6, 0, 0.035, 0.01, 0.3, 0xe8b83a, 6);
  }
}

/** The welcome arch: CARNABY in lit letters on a truss hung between the walls, bunting and fairy lights either side. */
function arch(k: Kit, ctx: SigContext, span: number, r: Rng): void {
  const y = 6.4;
  const name = face(ctx.mats, 'sig:carnaby', 1024, 160, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#111317';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const letters = 'CARNABY';
    for (let i = 0; i < letters.length; i++) {
      const cx = ((i + 0.5) / letters.length) * W;
      g.fillStyle = ['#ff4f9c', '#ffe14a', '#4fd8ff', '#ff7a2a', '#8aff6a', '#c78bff', '#ffffff'][i]!;
      g.font = `bold ${Math.round(H * 0.78)}px ${SANS}`;
      g.fillText(letters[i]!, cx, H / 2 + 6);
      // Bulbs round each letter's cell.
      g.fillStyle = '#fff4d0';
      for (let b = 0; b < 6; b++) {
        g.beginPath();
        g.arc(cx - W / 16 + (b % 3) * (W / 24), b < 3 ? 10 : H - 10, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, 1);
  const w = Math.min(span - 1.6, 10);
  // Two wall plates and a truss of two tubes with diagonals.
  for (const x of [0.05, span - 0.05]) k.box('iron', x, y - 0.4, 0, 0.1, 1.6, 0.5, 0x1a1c20, 0.01);
  for (const dy of [0, 1.2]) k.rod('iron', [0.1, y + dy, 0], [span - 0.1, y + dy, 0], 0.05, 0x1a1c20, 8);
  for (let x = 0.1; x + 0.6 < span; x += 0.6) k.rod('iron', [x, y, 0], [x + 0.6, y + 1.2, 0], 0.02, 0x1a1c20, 4);
  k.box('iron', span / 2, y + 1.3, 0, w + 0.2, 1.5, 0.18, 0x111317, 0.01);
  for (const s of [1, -1]) k.add(name, new THREE.PlaneGeometry(w, w * 0.156).rotateY(s < 0 ? Math.PI : 0).translate(span / 2, y + 1.3 + 0.75, s * 0.095));
  // Bunting under the truss, then a run of warm fairy lights, both a little ahead and behind.
  const flags = [0xff4f9c, 0xffe14a, 0x4fd8ff, 0xffffff, 0x8aff6a];
  for (const z of [-2.5, 2.5]) {
    const sag = 0.5;
    const yAt = (x: number): number => y - 0.2 - sag * 4 * (x / span) * (1 - x / span);
    for (let i = 0; i < 10; i++) k.rod('iron', [(i / 10) * span, yAt((i / 10) * span), z], [((i + 1) / 10) * span, yAt(((i + 1) / 10) * span), z], 0.006, 0x222222, 3);
    for (let x = 0.4; x < span - 0.3; x += 0.42) {
      const yy = yAt(x);
      k.poly('canvas', [[x - 0.15, yy, z], [x + 0.15, yy, z], [x, yy - 0.32, z]], flags[Math.floor(r.next() * flags.length)]!);
    }
    for (let x = 0.3; x < span - 0.2; x += 0.35) k.ball('festoon', x, yAt(x) + 0.45, z, 0.03, 0xffe2a8, 1, 6);
  }
}

/** The show on the studied theatre: a banner over its upper floors. */
function princeBanner(k: Kit, ctx: SigContext, w: number, h: number): void {
  const top = h - 0.14 - 1.7;
  // Clear of the theatre's own name blade over the canopy.
  const y0 = 8.9;
  const key = poster(ctx, 'sig:prince', w - 1.6, top - y0, 'ALADDIN', 'AND THE WONDERFUL LOST PROPERTY · NOW ASKING AT THE DESK', ['#2a0f3a', '#0f3a4a'], '#f2d48a', 'lamp');
  k.sheet(key, w / 2, y0, 0.55, w - 1.8, top - y0);
  k.box('iron', w / 2, top, 0.5, w - 1.6, 0.06, 0.08, 0x111111);
  k.box('iron', w / 2, y0, 0.5, w - 1.6, 0.06, 0.08, 0x111111);
}

export interface Piece {
  id: string;
  x: number;
  z: number;
  group: THREE.Group;
  /** How far off it is still drawn, where that is not the usual. */
  see?: number;
  /** Something that moves: called with the time (s) and where the camera is while it is drawn. */
  tick?: (seconds: number, at: THREE.Vector3) => void;
}

/** Step 654: from wall to wall over Carnaby Street, where both walls are tall enough. */
export function overCarnaby(fronts: readonly SigFront[]): { a: XZ; b: XZ }[] {
  const O = GFX.overhead;
  const tall = (p: XZ): boolean => fronts.some((f) => {
    const [ex, ez] = [f.b[0] - f.a[0], f.b[1] - f.a[1]];
    const t = ((p[0] - f.a[0]) * ex + (p[1] - f.a[1]) * ez) / (ex * ex + ez * ez);
    return f.h >= O.tall && t > 0 && t < 1 && Math.hypot(f.a[0] + ex * t - p[0], f.a[1] + ez * t - p[1]) < 0.1;
  });
  const out: { a: XZ; b: XZ }[] = [];
  for (let s = O.from; s < lengthOf(CARNABY) - O.to; s += O.every) {
    const { p, d } = along(CARNABY, s);
    const { frame, span } = across(fronts, p, d, 0);
    if (span < O.span[0] || span > O.span[1]) continue;
    const [X, at] = [new THREE.Vector3().setFromMatrixColumn(frame, 0), new THREE.Vector3().setFromMatrixPosition(frame)];
    const [a, b]: [XZ, XZ] = [[at.x, at.z], [at.x + X.x * span, at.z + X.z * span]];
    if (tall(a) && tall(b)) out.push({ a, b });
  }
  return out;
}

/** The gate, lanterns, arch and banner, built once. Each is shown only when the camera is near (`showPieces`). */
export function buildPieces(fronts: readonly SigFront[], mats: Map<string, THREE.Material>, sign: SignMaker, plan?: MergePlan): Piece[] {
  const ctx: SigContext = { mats, sign };
  const out: Piece[] = [];
  const make = (id: string, at: XZ, fill: (k: Kit) => void, see?: number): void => {
    const k = new Kit();
    fill(k);
    const group = k.build(mats, plan);
    group.name = `sig_${id}`;
    out.push({ id, x: at[0], z: at[1], group, see });
  };
  // 13. The gate at the Wardour Street end of Gerrard Street, and lanterns the length of it.
  const g0 = along(GERRARD, 9);
  make('gate', g0.p, (k) => {
    const { frame, span } = across(fronts, g0.p, g0.d, 0);
    k.at(frame, () => gate(k, ctx, span));
  });
  const G = lengthOf(GERRARD);
  const r = new Rng(1313);
  for (let s0 = 16; s0 < G; s0 += 48) {
    const mid = along(GERRARD, Math.min(G, s0 + 24));
    make('lanterns', mid.p, (k) => {
      for (let s = s0; s < Math.min(G - 3, s0 + 48); s += 5.5) {
        const a = along(GERRARD, s);
        const { frame, span } = across(fronts, a.p, a.d, 0);
        if (span > 15.9) continue;
        k.at(frame, () => lanterns(k, span, 6.3 + (Math.floor(s / 5.5) % 2) * 0.5, r));
      }
    });
  }
  // 14. The arch near the Beak Street end of Carnaby Street.
  const c0 = along(CARNABY, 9);
  make('arch', c0.p, (k) => {
    const { frame, span } = across(fronts, c0.p, c0.d, 0);
    k.at(frame, () => arch(k, ctx, span, new Rng(1414)));
  });
  // Step 654: crowns, telephones and balls on wires, down the length of it; on tall walls only, and clear of the arch.
  for (const [n, { a, b }] of overCarnaby(fronts).entries())
    make(`over${n}`, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], (k) => k.move(a[0], GFX.overhead.up, a[1], () => overhead(k, Math.hypot(b[0] - a[0], b[1] - a[1]), n), -Math.atan2(b[1] - a[1], b[0] - a[0])), GFX.overhead.see);
  // 16. The banner on the Prince Edward's front.
  const { frame, length } = wallFrameOf(PRINCE.a, PRINCE.b);
  make('prince', PRINCE.a, (k) => k.at(frame, () => princeBanner(k, ctx, length * PRINCE.share, PRINCE.h)));
  return out;
}

function wallFrameOf(a: XZ, b: XZ): { frame: THREE.Matrix4; length: number } {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const X = new THREE.Vector3((b[0] - a[0]) / length, 0, (b[1] - a[1]) / length);
  const Z = new THREE.Vector3(-X.z, 0, X.x);
  return { frame: new THREE.Matrix4().makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(a[0], 0.14, a[1]), length };
}

/** Show the pieces within reach of the camera (the town's own radius, with room to spare). */
export function showPieces(pieces: readonly Piece[], at: THREE.Vector3, r: number = GFX.pieceReach): void {
  for (const p of pieces) {
    p.group.visible = Math.hypot(p.x - at.x, p.z - at.z) < (p.see ?? r);
    if (p.group.visible) p.tick?.(performance.now() / 1000, at);
  }
}

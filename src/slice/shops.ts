import { chest, couch, inks, onTop } from './parlour';
import { banquet } from './banquet';
import { coffee, laptop, reading } from './cups';
import { espresso, grinder } from './barista';
import { posy } from './meals';
import { juice, salad, wedge } from './chilled';
import * as THREE from 'three';
import { arch as mirrorArch, lacquerStep, overMirror, powderStool, vanity } from './powderRoom';
import { shoeStand } from './shoeStand';
import { CLOTHS, clothWall, cuttingTable } from './cuttingRoom';
import { ancon } from './bracket';
import { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import { ceilingOf } from './roomLamps';
import { boxOffice, stallDoors } from './boxOffice';
import { bookPile, bookTable } from './bookPile';
import { damask } from './damask';
import { dining, lookOf, wallOf } from './dining';
import { sideShelves } from './sideShelves';
import { chair, roundTable } from './napery';
import { RECORDS, VINYL, recordShop, serves } from './recordShop';
import { BENCH, bench, bunCounter } from './bunCounter';
import { roastBar } from './roastBar';
import { curtained, curtainedWing } from './velvet';
import { SCENES, showWindow } from './showWindow';
import { shutter, shutterOf } from './shutter';
import { spill } from './spill';
import { lengthsOf, PER } from './suiting';
import { type Room, barFloor, nightBar, pub } from './taproom';
import { bargains, chemist, gadgetShop, jeweller, menders } from './cabinets';
import { flowerShop, guitarShop, optician, stringPlant } from './stockists';
import { arcade } from './arcade';
import { boards, cruets, eateryOf, hotFish, jars, rangeFront, supper } from './chippy';
import { barStool, chips, piece, sauces } from './friedChicken';
import { fryers, fryHouse } from './fryHouse';
import { charcoal, doner, flatbreads, salads, starTiles } from './grillHouse';
import { counterFront, cupsAndTill, wallTiles } from './fryCounter';
import { cheese, heap, jam } from './pantry';
import { bear, giftCounter, keepsake, keepsakes } from './souvenirShelf';
import { pens, vapours } from './vapour';
import { barberShop, clothesShop, cornerShop, galleryRoom } from './trades';
import { GFX } from '../config';
import { CLOTH, bookcase } from './bookcase';
import type { Kit } from './kit';
import { doorCard } from './doorCard';
import { fareCase } from './fare';
import { palm } from './greenery';
import { pictureAt, print, printRound } from './prints';
import { sideBoxes, sideRails, sideShirts } from './sideRail';
import { roastDuck, roastPork, suit } from './windowGoods';
import { type Plate, plateDoor, plateFrame, plateLights } from './plateGlass';
import { hallWide } from './rooms';
import { behindShell, shell } from './shell';
import { emptyShop } from './vacancy';
import { toyShop } from './playthings';
import { bankHall } from './bankHall';
import { deskWide, lobbyWall, wingChair } from './hotelLobby';
import { launderette } from './launderette';
import { CAFE_PAINT, COUNTERS, cafeWall, cafeWallOf } from './cafeWall';
import { cycleShop } from './cycles';
import { skull } from './skull';
import { FOYERS, showsOf, foyerOf, shown } from './foyer';
import { fretOf, fretwork } from './fretwork';
import { BAKERIES, bakery, bakeryOf } from './bakery';
import { houseOf } from './outfitters';
import { CANTON, canton, cantonOf, steamers, teaWall, lantern } from './canton';
import { pearlParlour } from './pearls';
import { GROCER_WALL, grocerOf } from './grocer';
import { tavern, tavernOf } from './taverns';
import { SOUVENIR_WALL, souvenirs, souvenirsOf } from './tat';
import { VIEW_WALL, viewOf } from './privateView';
import { makesOf, shoe, shoeBox, trainersOnly } from './footwear';
import { packets, tin } from './packets';
import { SHELVES, caddy, coldWall, crisps } from './coldWall';
import { sacks } from './sacks';
import { stand as litStand, vapeBar } from './vapeBar';
import { bowl, hangings } from './charcuterie';
import { cakeCase, counterEnd, counterPlaces } from './cafeCounter';
import { shelfOfBakes } from './bakeryShelf';
import { barberOf } from './scissors';
import { lunchHung, lunchOf } from './sandwich';
import { till } from './till';
import { emblem, emblemOf, hungAt } from './emblems';
import { DEPARTMENTS, department, storeWall } from './departments';
import { ceiling } from './ceilings';
import { settee } from './fittings';
import { shopLamp } from './shopLamps';
import { plinth, vitrine } from './vitrine';
import { cornerSet } from './greatScreen';
import { coloured, lined, planted } from './houseColours';
import { pubPane, pubPost, pubRiser } from './pubFront';
import { signSheet } from './signSheet';
import { ware, waresOf } from './wares';
import { stripeUv } from './stripes';
import { cartons, luggage, pickAndMix, sweetSteps } from './sweetshop';
import { flacon, lipstick, palette } from './cosmetics';

export interface ShopSpec {
  /** Step 260: its name is over the next piece of it, not this one; and its door is there (step 264). */
  blank?: boolean;
  /** The colour of its board, for the pieces without the name. */
  board?: number;
  /** Step 265: from where to where along the front (m) it is seen, where the rest stands behind another house. */
  shown?: readonly [number, number];
  id: string;
  paint: number;
  accent: number;
  /** Material name of the fascia panel. */
  sign: string;
  /** Step 247: the share of that panel's width with letters on it (`signSheet`). */
  span?: number;
  /** An arcade's: the board that says which street it comes out in; without, the way in is on the next piece of its wall, and this one is windows. */
  to?: string;
  goods: 'pub' | 'sweets' | 'cakes' | 'theatre' | 'restaurant' | 'bar' | 'barber' | 'pearl' | 'deli' | 'records' | 'shelves' | 'rails' | 'bikes' | 'guitars' | 'gallery' | 'florist' | 'screens' | 'toys' | 'jewels' | 'bottles' | 'books' | 'wash' | 'glasses' | 'vape' | 'piles' | 'demo' | 'foodhall' | 'counters' | 'bank' | 'hotel' | 'shoes' | 'beauty' | 'coffee' | 'fryer' | 'lunch' | 'steamers' | 'tattoo' | 'gifts' | 'roast' | 'tailor' | 'curtain' | 'boarded' | 'arcade' | 'none';
  /** Step 489: it keeps day hours and has this shutter, whatever its kind and name say (`shutterOf`). */
  shuts?: 'solid' | 'grille';
  /** For shelves and rails: what is on them, and the room. */
  stock?: readonly number[];
  room?: number;
  door: number;
  /** Glass divided this many times. */
  lights: number;
  riser: number;
  /** Its awning: stripes of `a` and `b`, or `plain` in `a` with a tape of `b` along the hem. */
  awning?: { a: number; b: number; drop: number; plain?: true };
  tiled?: number;
  /** Step 245: under a modern block: glass and metal in place of the timber (`plateGlass.ts`). */
  modern?: Plate;
  /** Step 255: on a short wall at a corner: the shop's door is in it. */
  corner?: boolean;
  /** Step 360: how far in (m) one can see there before the next shop's room; all there is to see if not given. */
  niche?: number;
  /** The room, front to back (m), where the building is thinner than `GFX.room.depth`. */
  depth?: number;
  /** How far (m) the back wall comes in at each end, where the building does not go straight back (`roomPinch`). */
  pinch?: readonly [number, number];
  /**
   * Round a corner from another shop (`roomsMeet`), at the start / end of the front: the room begins `trim` m in from that
   * end (the corner is the other shop's), and `open` leaves out the wall between the two.
   */
  trim?: readonly [number, number];
  open?: readonly [boolean, boolean];
  /** Step 351: how far its floor, ceiling and back wall go on past an open end, to the glass round a corner whose point is cut off, and how far in from the street that begins (`pastEnd`). */
  past?: readonly [Past | null, Past | null];
  /**
   * The shop that has the corner at the start / end, where one does: the `trim` m there are built as that shop's front on
   * this street (its paint, its name, glass from end to end and no door), and this shop's own front starts after it. Not
   * where that would be under `GFX.room.wing` m of front, or leave this shop under `GFX.room.own`.
   */
  wing?: readonly [ShopSpec | null, ShopSpec | null];
  /** Step 152: the shops along this front, from end to end, where it is more than one (`parade.ts`); the rest of this is then the largest of them. */
  row?: readonly { from: number; to: number; shop: ShopSpec }[];
}

export interface Past {
  out: number;
  from: number;
}

export const FASCIA = 0.62;
export const HEAD = 3.02;
const C = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();
/** Baked shop light: bright tops, dimmer sides, darker towards the back and the floor. */
const lit = (depth: number) => (p: THREE.Vector3, n: THREE.Vector3): number => (n.y > 0.5 ? 1.08 : n.y < -0.5 ? 0.5 : n.z > 0.5 ? 0.95 : 0.74) * (1 - 0.3 * Math.min(1, Math.max(0, -p.z) / depth)) * (0.75 + 0.25 * Math.min(1, p.y / 2));

export const PW = 0.34;

/** A whole ground floor: joinery, glass, door, fascia, awning, and the shop inside. */
export function shopfront(k: Kit, w: number, s: ShopSpec, r: Rng): void {
  const before = k.people.length;
  oneShop(k, w, s, r);
  // Step 424: whoever is in a shop that shuts goes home when it does. (Each shop of a row sees to its own.)
  if (!s.row && shutterOf(s)) for (const p of k.people.slice(before)) p.day = true;
  if (['pub', 'bar', 'tattoo', 'curtain'].includes(s.goods)) for (const p of k.people.slice(before)) p.wary = true;
  // Step 467: customers by the hour (a restaurant's by its tables, a theatre's whenever); whoever serves stays.
  if (s.row || s.goods === 'restaurant' || s.goods === 'theatre') return;
  const trade = s.goods === 'pub' || s.goods === 'bar' ? 'drink' : s.goods === 'coffee' || s.goods === 'cakes' || s.goods === 'lunch' ? 'cafe' : 'shop';
  k.people.slice(before).forEach((p, i) => {
    if (p.apron || p.trade) return;
    p.trade = trade;
    p.party ??= hash01(lookOf(s.sign) % 4096, 4670 + i * 7 + Math.round(w * 10));
  });
}

function oneShop(k: Kit, w: number, s: ShopSpec, r: Rng): void {
  if (s.pinch) {
    k.narrowing(PW, w - PW, s.depth ?? GFX.room.depth, s.pinch[0], s.pinch[1], () => shopfront(k, w, { ...s, pinch: undefined }, r));
    return;
  }
  if (s.row) {
    for (const { from, to, shop } of s.row) k.move(from, 0, 0, () => shopfront(k, to - from, { ...shop, depth: s.depth }, r));
    return;
  }
  // The corner shop's front on this street first, where it has one; this shop is what is left.
  const t = [0, 1].map((e) => (s.wing?.[e] && (s.trim?.[e] ?? 0) >= GFX.room.wing ? s.trim![e]! : 0)) as [number, number];
  // What this shop is left with, whoever builds what it gives up.
  const left = w - (s.trim?.[0] ?? 0) - (s.trim?.[1] ?? 0);
  if ((t[0] > 0 || t[1] > 0) && left >= GFX.room.own) {
    // (Step 272: where this shop is that one too, it has its name already, or its other pieces have.)
    const beside = (o: ShopSpec): ShopSpec => (o.sign === s.sign ? { ...o, blank: true } : o);
    if (t[0] > 0) wing(k, t[0], beside(s.wing![0]!));
    if (t[1] > 0) k.move(w - t[1], 0, 0, () => wing(k, t[1], beside(s.wing![1]!)));
    const own: ShopSpec = { ...s, wing: undefined, shown: s.shown && [s.shown[0] - t[0], Math.min(s.shown[1] - t[0], w - t[0] - t[1])], trim: [t[0] > 0 ? 0 : (s.trim?.[0] ?? 0), t[1] > 0 ? 0 : (s.trim?.[1] ?? 0)] };
    k.move(t[0], 0, 0, () => shopfront(k, w - t[0] - t[1], own, r));
    return;
  }
  if (s.goods === 'arcade') return arcadeFront(k, w, s, r);
  joinery(k, w, s, 4);
  const pw = PW;
  // Glazing: door bay set back, the rest in lights over a stallriser.
  const x0 = pw;
  const x1 = w - pw;
  // A piece without the door is glass from end to end: its door is past the end of it, and no width.
  const dw = s.blank ? 0 : 1.05;
  const [y0, y1] = [Math.max(x0, s.shown?.[0] ?? x0), Math.min(x1, s.shown?.[1] ?? x1)];
  const [e0, e1] = y1 - y0 > dw ? [y0, y1] : [x0, x1];
  const dx = e0 + (e1 - e0) * s.door;
  const d0 = s.blank ? x1 : Math.max(e0, Math.min(e1 - dw, dx - dw / 2));
  const bays = ([[x0, d0], [d0 + dw, x1]] as const).filter(([a, b]) => b - a > 0.4);
  const total = bays.reduce((n, [a, b]) => n + b - a, 0);
  for (const [a, b] of bays) lights(k, a, b, Math.max(1, Math.round((s.lights * (b - a)) / total)), s);
  planted(k, bays, s.riser, s);
  if (!s.blank) {
    if (s.modern) plateDoor(k, d0, dw, s, s.modern);
    else timberDoor(k, d0, dw, s);
    // Step 450: on whichever side of the door there is more window.
    if (s.goods === 'restaurant') fareCase(k, d0 - x0 > x1 - d0 - dw ? d0 - 0.26 : d0 + dw + 0.26, lookOf(s.sign));
  }

  inside(k, x0, x1, d0, dw, s, r);
  spill(k, x0, x1, s);
  shutter(k, x0, x1, HEAD, s);

  if (s.awning) awning(k, pw - 0.05, w - pw + 0.05, HEAD - 0.06, s.awning.a, s.awning.b, s.awning.drop, s.awning.plain, shutterOf(s) !== null);
}

function timberDoor(k: Kit, d0: number, dw: number, s: ShopSpec): void {
  s = coloured(s);
  const c = s.paint;
  // Lobby: tiled floor, splayed returns, a panelled door with a letter plate, handle, hours and stickers.
  const dm = d0 + dw / 2;
  const back = -0.7;
  // (Level with the step, over the floor inside: step 355.)
  const [look, T] = [lookOf(s.sign), GFX.shell.lobby];
  const [turn, size] = [look % 2 ? Math.PI / 4 : 0, T.sizes[(look >>> 1) % T.sizes.length]!];
  const [cos, sin] = [Math.cos(turn) / size, Math.sin(turn) / size];
  const mat: [number, number, number][] = [[d0, 0.03, 0.04], [d0 + dw, 0.03, 0.04], [d0 + dw, 0.03, back], [d0, 0.03, back]];
  k.poly('mosaic', mat, T.tones[(look >>> 3) % T.tones.length]!, mat.map(([x, , z]) => [(x - dm) * cos - z * sin, (x - dm) * sin + z * cos] as const));
  k.box('granite', dm, 0, 0.12, dw, 0.03, 0.16, 0x77736c);
  for (const x of [d0, d0 + dw]) {
    k.box('paint', x, 0, back / 2 + 0.06, 0.07, s.riser, -back, c);
    k.box('paint', x, s.riser, back, 0.07, HEAD - s.riser, 0.07, c);
    const g = new THREE.PlaneGeometry(-back, HEAD - s.riser);
    g.rotateY(Math.PI / 2);
    g.translate(x, (HEAD + s.riser) / 2, back / 2);
    k.add('glass', g);
  }
  k.box('paint', dm, HEAD - 0.02, back / 2, dw, 0.04, -back, C(c, 0.8));
  k.move(dm, 0, back, () => {
    const fw = dw - 0.12;
    for (const x of [-1, 1]) k.box('paint', (x * (fw - 0.11)) / 2, 0.03, 0, 0.11, 2.2, 0.055, s.accent, 0.01);
    for (const [y, h] of [[0.03, 0.22], [0.86, 0.14], [2.11, 0.12]] as const) k.box('paint', 0, y, 0, fw - 0.2, h, 0.055, s.accent, 0.01);
    k.box('paint', 0, 0.25, 0, fw - 0.2, 0.62, 0.025, C(s.accent, 0.8));
    k.box('paint', 0, 0.33, 0.02, fw - 0.34, 0.46, 0.02, C(s.accent, 0.95), 0.01);
    const g = new THREE.PlaneGeometry(fw - 0.2, 1.12);
    g.translate(0, 1.56, 0);
    k.add('glass', g);
    k.box('paint', 0, 2.26, 0, dw, 0.07, 0.09, c, 0.01);
    const t = new THREE.PlaneGeometry(dw - 0.1, HEAD - 2.36);
    t.translate(0, (HEAD + 2.33) / 2, 0);
    k.add('glass', t);
    // Step 702: a Chinese shop's lattice goes on over its door.
    const fret = fretOf(s.sign, look);
    if (fret !== null) fretwork(k, fret, 0.06 - dw / 2, dw - 0.12, 2.34, HEAD - 0.02, 0.03, s.accent);
    k.box('brass', 0, 0.88, 0.04, 0.26, 0.08, 0.012, 0xc9a24a, 0.004);
    k.rod('brass', [fw / 2 - 0.06, 1.0, 0.09], [fw / 2 - 0.06, 1.4, 0.09], 0.013, 0xd6b060);
    for (const y of [1.02, 1.38]) k.rod('brass', [fw / 2 - 0.06, y, 0.02], [fw / 2 - 0.06, y, 0.09], 0.01, 0xd6b060);
    // Step 36: nobody trades from an empty shop.
    if (s.goods !== 'boarded') {
      k.fine(() => doorCard(k, 0.1, look + Math.round(d0 * 100), shutterOf(s)?.kind === 'grille'));
    }
  });
}

/** Step 166: an arcade's front: the joinery and name of a shop, and where its window would be, the way in. */
function arcadeFront(k: Kit, w: number, s: ShopSpec, r: Rng): void {
  joinery(k, w, s, 2);
  // (A corner that is another shop's is left to it.)
  const x0 = Math.max(PW, s.trim?.[0] ?? 0);
  const x1 = Math.min(w - PW, w - (s.trim?.[1] ?? 0));
  const { mouth, flank } = GFX.arcade;
  const wide = s.to ? hallWide(x1 - x0, mouth, flank) : 0;
  const a = (x0 + x1 - wide) / 2;
  const b = a + wide;
  for (const [p, q] of [[x0, a], [b, x1]] as const) {
    if (q - p < 0.1) continue;
    lights(k, p, q, Math.max(1, Math.round((q - p) / 1.1)), s);
    const n = Math.max(1, Math.round((q - p) / 1.9));
    for (let i = 0; i < n; i++) display(k, p + ((q - p) * i) / n, p + ((q - p) * (i + 1)) / n, s, r);
  }
  if (s.to) arcade(k, { a, b, height: HEAD, depth: Math.min(GFX.room.depth, s.depth ?? GFX.room.depth), paint: s.paint, accent: s.accent, to: s.to }, r);
  spill(k, x0, x1, s);
}

/** Step 360: what a door set back needs behind it at a corner, and a window with things in it, or a shallower one (m). */
const NICHE = { door: 0.95, window: 0.66, least: 0.4, clear: 0.04 } as const;

/** Step 136: a shop's window on the short wall at its corner: the same joinery, no door, and a small lit display in it. */
export function cornerWindow(k: Kit, w: number, s: ShopSpec, r: Rng): void {
  joinery(k, w, s, 1, false);
  const [x0, x1] = [PW, w - PW];
  const niche = s.niche ?? Infinity;
  if (niche < NICHE.least) return board(k, x0, x1, s);
  lights(k, x0, x1, x1 - x0 > 1.5 ? 2 : 1, s);
  display(k, x0, x1, s, r, Math.min(1, (niche - NICHE.clear) / (NICHE.window - NICHE.clear)));
}

/** What a shop has framed outside, where it has something of its own (step 408). */
const FRAMED: Partial<Record<ShopSpec['goods'], 'chalk' | 'gig' | 'cover' | 'flash' | 'old' | 'bill'>> = {
  restaurant: 'chalk', cakes: 'chalk', coffee: 'chalk', lunch: 'chalk', deli: 'chalk', pearl: 'chalk', pub: 'chalk',
  bar: 'gig', records: 'gig', guitars: 'gig', books: 'cover', tattoo: 'flash', gallery: 'old', theatre: 'bill',
};

/**
 * Step 360: boarded in, where the next shop's room comes right up to it. Step 408: in panels across, a low one and a tall one
 * to each, their fields raised, and on the middle one a frame with something of the shop's own in it, under a lamp.
 */
function board(k: Kit, x0: number, x1: number, s: ShopSpec): void {
  const [m, bw] = [(x0 + x1) / 2, x1 - x0];
  k.box('paint', m, 0, 0.0, bw, HEAD, 0.08, s.paint);
  k.box('paint', m, 0, 0.055, bw, 0.14, 0.04, C(s.paint, 0.8), 0.006);
  k.box('paint', m, 0.86, 0.06, bw, 0.07, 0.05, C(s.paint, 1.1), 0.012);
  // Always a middle one.
  const n = bw > 1.9 ? 3 : 1;
  const mid = n === 1 ? bw : Math.max(0.92, bw / 3);
  const wide = Math.min(0.62, mid - 0.3);
  for (let i = 0; i < n; i++) {
    const pw = i === n >> 1 ? mid : (bw - mid) / 2;
    const x = n === 1 || i === 1 ? m : i ? x1 - pw / 2 : x0 + pw / 2;
    for (const [y, h] of [[0.22, 0.56], [1.02, 1.84]] as const) {
      const [fw, l] = [pw - 0.14, C(s.paint, 1.35)];
      for (const a of [-1, 1]) k.box('paint', x + (a * fw) / 2, y, 0.05, 0.035, h, 0.045, l, 0.01);
      for (const yy of [y, y + h - 0.035]) k.box('paint', x, yy, 0.05, fw, 0.035, 0.045, l, 0.01);
      if (fw > 0.3) k.box('paint', x, y + 0.1, 0.05, fw - 0.2, h - 0.2, 0.04, C(s.paint, 1.12), 0.012);
    }
  }
  k.box('brass', m, 1.36, 0.085, wide, 1.0, 0.03, 0x8a6a34, 0.006);
  // A lamp on a bent arm over it.
  k.rod('brass', [m, 2.52, 0.07], [m, 2.58, 0.24], 0.011, 0x8a6a34, 6);
  k.move(m, 2.5, 0.24, () => k.add('brass', new THREE.CylinderGeometry(0.035, 0.05, wide * 0.7, 8).rotateZ(Math.PI / 2), 0x8a6a34));
  k.box('bulb', m, 2.448, 0.24, wide * 0.6, 0.012, 0.04, 0xffe2b0);
  const kind = FRAMED[s.goods];
  // (The board with a glass of beer on it is a pub's.)
  if (kind) return print(k, kind, kind === 'chalk' ? (s.goods === 'pub' ? 0 : 1) : pictureAt(lookOf(s.sign), 0), m, 1.86, 0.102, wide - 0.07, 0.93, 0, 0.8);
  // What it sells and for how much, too small to read.
  k.box('paint', m, 1.4, 0.098, wide - 0.07, 0.92, 0.008, 0xece4d2);
  k.box('paint', m, 2.16, 0.104, wide * 0.6, 0.08, 0.006, s.paint);
  k.fine(() => {
    for (let i = 0; i < 7; i++) {
      const long = (wide - 0.3) * (0.5 + 0.4 * hash01(Math.round(s.paint % 997), i));
      k.box('paint', m - (wide - 0.2) / 2 + long / 2, 1.48 + i * 0.09, 0.104, long, 0.022, 0.005, 0x4a443c);
      k.box('paint', m + (wide - 0.2) / 2 - 0.03, 1.48 + i * 0.09, 0.104, 0.06, 0.022, 0.005, 0x4a443c);
    }
  });
}

/** Step 255: the shop's door on the short wall at its corner, a light of glass each side where there is room, and what is seen through it: a lit wall of what it sells. */
export function cornerDoor(k: Kit, w: number, s: ShopSpec, r: Rng): void {
  const niche = s.niche ?? Infinity;
  if (niche < NICHE.door) return cornerWindow(k, w, s, r);
  joinery(k, w, s, 1, false);
  const [x0, x1] = [PW, w - PW];
  const dw = x1 - x0 < 1.65 ? x1 - x0 : 1.05;
  const d0 = (w - dw) / 2;
  if (d0 - x0 > 0.1) for (const [a, b] of [[x0, d0], [d0 + dw, x1]] as const) lights(k, a, b, 1, s);
  if (s.modern) plateDoor(k, d0, dw, s, s.modern);
  else timberDoor(k, d0, dw, s);
  const back = Math.max(-1.15, NICHE.clear - niche);
  const paper = s.room ?? 0xd8c8a8;
  k.box('shop', w / 2, 0, back, x1 - x0, HEAD, 0.03, C(paper, 0.85));
  for (const x of [x0, x1]) k.box('shop', x, 0, back / 2, 0.03, HEAD, -back, C(paper, 0.65));
  k.box('shop', w / 2, 0, (back - 0.72) / 2, x1 - x0, 0.02, -0.72 - back, 0x8a6f50);
  const colours = s.stock?.length ? s.stock : [s.accent, 0xb8503e, s.paint, 0x4f7a6a];
  const sold = waresOf(s.goods);
  const n = Math.max(2, Math.min(3, Math.floor((x1 - x0 - 0.1) / 0.27)));
  for (const [j, y] of [1.05, 1.55].entries()) {
    k.box('shop', w / 2, y, back + 0.13, x1 - x0 - 0.1, 0.03, 0.22, 0x7a6148);
    for (let i = 0; i < n; i++) ware(k, 'shop', sold[(i + j) % sold.length]!, x0 + 0.05 + ((x1 - x0 - 0.1) * (i + 0.5)) / n, y + 0.03, back + 0.14, 0.95, C(colours[r.int(colours.length)]!, 0.9), r, (r.next() - 0.5) * 0.4);
  }
}

/** A shallow lit window: its back, its sides, and three things on steps; `f`: the share of its usual depth it has. */
function display(k: Kit, x0: number, x1: number, s: ShopSpec, r: Rng, f = 1): void {
  const [m, bw, back] = [(x0 + x1) / 2, x1 - x0, -0.62 * f];
  const wallpaper = s.room ?? 0xd8c8a8;
  k.box('shop', m, s.riser, back, bw, HEAD - s.riser, 0.03, C(wallpaper, 0.9));
  for (const x of [x0, x1]) k.box('shop', x, s.riser, back / 2, 0.03, HEAD - s.riser, -back, C(wallpaper, 0.7));
  k.box('shop', m, s.riser, back / 2, bw, 0.03, -back, 0x8a6f50);
  // Three steps with a cloth over each, and what it sells on them (step 258), more of it on the floor in front.
  const colours = s.stock?.length ? s.stock : [s.accent, 0xb8503e, s.paint, 0x4f7a6a];
  const sold = waresOf(s.goods);
  let next = r.int(sold.length);
  const stand = (x: number, y: number, z: number, wide: number): void => {
    const n = Math.max(1, Math.floor(wide / 0.27));
    const size = Math.min(1.25, wide / n / 0.27) * f;
    for (let i = 0; i < n; i++) ware(k, 'shop', sold[next++ % sold.length]!, x + ((i + 0.5) / n - 0.5) * wide, y, z, size, C(colours[r.int(colours.length)]!, 0.9), r, (r.next() - 0.5) * 0.5);
  };
  const cloth = C(wallpaper, 0.62);
  for (let i = 0; i < 3; i++) {
    const h = [0.3, 0.62, 0.16][i]!;
    const x = m + (i - 1) * bw * 0.31;
    k.box('shop', x, s.riser + 0.03, -0.42 * f, bw * 0.28, h, 0.3 * f, cloth, 0.01, (_, n) => 0.8 + 0.3 * n.y);
    stand(x, s.riser + 0.03 + h, -0.42 * f, bw * 0.28);
  }
  // A glass shelf over them, and its brackets.
  k.box('shop', m, 1.72, -0.5 * f, bw * 0.92, 0.02, 0.2 * f, 0xdfe8e4);
  for (const e of [-0.36, 0.36]) k.box('shop', m + bw * e, 1.62, -0.52 * f, 0.015, 0.1, 0.16 * f, 0xb8924a);
  stand(m, 1.74, -0.5 * f, bw * 0.86);
}

/** Canvas on folding arms, sagging: striped with a scalloped valance, or of one colour with a straight one and tape along its hem. */
function awning(k: Kit, x0: number, x1: number, y: number, a: number, b: number, drop: number, plain = false, goesIn = false): void {
  // (Step 556: of a shop that shuts, it is of the cloth that is taken in; the box on the wall it goes into stays.)
  const by = goesIn ? 'In' : '';
  const out = 1.35;
  const n = Math.max(plain ? 4 : 6, Math.round((x1 - x0) / (plain ? 0.5 : 0.22)));
  const rows = 7;
  for (let i = 0; i < n; i++) {
    const xa = x0 + ((x1 - x0) * i) / n;
    const xb = x0 + ((x1 - x0) * (i + 1)) / n;
    const col = i % 2 || plain ? a : b;
    const next = col === a ? b : a;
    const [ua, ub] = [stripeUv(i, next), stripeUv(i + 1, next)];
    const at = (t: number): [number, number] => [0.12 + out * t, y - drop * t - Math.sin(t * Math.PI) * 0.05];
    for (let j = 0; j < rows; j++) {
      const [z0, y0] = at(j / rows);
      const [z1, y1] = at((j + 1) / rows);
      k.poly((plain ? 'canvas' : 'striped') + by, [[xa, y1, z1], [xb, y1, z1], [xb, y0, z0], [xa, y0, z0]], C(col, 0.94 + 0.06 * (j / rows)), plain ? undefined : [ua, ub, ub, ua]);
    }
    const [zf, yf] = at(1);
    if (plain) {
      k.swinging(yf, () => {
        k.poly('valance' + by, [[xa, yf - 0.17, zf + 0.018], [xb, yf - 0.17, zf + 0.018], [xb, yf, zf], [xa, yf, zf]], C(col, 0.92));
        k.poly('valance' + by, [[xa, yf - 0.2, zf + 0.02], [xb, yf - 0.2, zf + 0.02], [xb, yf - 0.17, zf + 0.018], [xa, yf - 0.17, zf + 0.018]], b);
      }, true);
      continue;
    }
    const pts: [number, number, number][] = [[xa, yf, zf], [xb, yf, zf]];
    const uvs = [stripeUv(i, next), stripeUv(i + 1, next)];
    for (let q = 6; q >= 0; q--) uvs.unshift(stripeUv(i + (6 - q) / 6, next));
    for (let q = 6; q >= 0; q--) pts.unshift([xa + ((xb - xa) * (6 - q)) / 6, yf - 0.14 - Math.sin(((6 - q) / 6) * Math.PI) * 0.07, zf + 0.02]);
    k.swingingStriped(yf, () => k.poly('stripedEdge' + by, pts, C(col, 0.9), uvs));
  }
  // Its frame is of the cloth's material, to melt away with it at the lens (step 75).
  k.rod('canvas' + by, [x0, y - drop + 0.005, 0.12 + out], [x1, y - drop + 0.005, 0.12 + out], 0.02, 0x2a2c2e);
  for (const x of [x0 + 0.25, x1 - 0.25]) {
    k.rod('canvas' + by, [x, y - 0.35, 0.1], [x + (x < (x0 + x1) / 2 ? 0.35 : -0.35), y - 0.28 - drop * 0.4, 0.75], 0.017, 0x2a2c2e);
    k.rod('canvas' + by, [x + (x < (x0 + x1) / 2 ? 0.35 : -0.35), y - 0.28 - drop * 0.4, 0.75], [x, y - drop, 0.1 + out], 0.017, 0x2a2c2e);
  }
  k.box('iron', (x0 + x1) / 2, y - 0.06, 0.1, x1 - x0 + 0.1, 0.14, 0.16, 0xd8d4c8, 0.03);
}

/** From where to where along its board a shop's name can stand (m). */
export const seenOf = (w: number, s: ShopSpec): [number, number] => [Math.max(PW, s.shown?.[0] ?? 0), Math.min(w - PW, s.shown?.[1] ?? w)];

/** Pilasters with panels, plinths and consoles; the fascia and its lettering; lamps over it. */
function joinery(k: Kit, w: number, s: ShopSpec, lamps: number, named = true): void {
  if (s.blank) named = false;
  if (s.modern) return plateFrame(k, w, s, s.modern, named);
  s = coloured(s);
  const pw = PW;
  const top = HEAD + FASCIA + 0.28;
  const c = s.paint;
  const necked = s.goods !== 'bar' && s.goods !== 'theatre';
  const shuts = shutterOf(s) !== null;
  // Pilasters with panels, plinths and consoles.
  for (const x of [pw / 2, w - pw / 2]) {
    k.box('paint', x, 0, 0.06, pw, HEAD + 0.1, 0.22, c, 0.012);
    k.box('paint', x, 0, 0.09, pw + 0.06, 0.32, 0.28, C(c, 0.85), 0.015);
    if (s.goods === 'pub') pubPost(k, x, s);
    else for (const [y0, y1] of [[0.49, 1.36], [1.59, 2.86]] as const) lined(k, x - 0.075, x + 0.075, y0, y1, 0.173, s);
    for (const [py, ph] of [[0.42, 1.0], [1.52, 1.4]] as const) {
      for (const sx of [-0.1, 0.1]) k.box('paint', x + sx, py, 0.18, 0.02, ph, 0.03, C(c, 1.12), 0.008);
      for (const sy of [py, py + ph]) k.box('paint', x, sy, 0.18, 0.22, 0.02, 0.03, C(c, 1.12), 0.008);
    }
    // Step 591: a scroll, on a neck.
    ancon(k, 'paint', x, HEAD + 0.08, -0.01, pw, top - 0.16 - HEAD - 0.08, 0.47, c);
    k.box('paint', x, top - 0.16, 0.2, pw + 0.06, 0.16, 0.46, c, 0.02);
  }
  // Fascia: raked board, frame, cornice, and its lettering.
  k.box('paint', w / 2, HEAD, 0.04, w - pw * 2, 0.08, 0.26, C(c, 0.9), 0.01);
  k.move(w / 2, HEAD + 0.08, 0.16, () => {
    k.box('paint', 0, 0, -0.05, w - pw * 2, FASCIA, 0.08, s.blank ? (s.board ?? c) : c);
    const [from, to] = seenOf(w, s);
    if (named && (!s.shown || to - from > GFX.signs.least)) signSheet(k, s.sign, (from + to - w) / 2, 0.03, -0.004, to - from - 0.06, FASCIA - 0.06, s.span, necked ? { at: w * (0.5 / lamps - 0.5), apart: w / lamps, shuts } : undefined);
    for (const yy of [0, FASCIA - 0.035]) k.box('paint', 0, yy, 0.005, w - pw * 2, 0.035, 0.04, s.accent, 0.008);
  }, 0, 0.12);
  k.moulding('paint', 0, w, HEAD + FASCIA + 0.08, 0.02, [[0, 0], [0.18, 0], [0.22, 0.05], [0.34, 0.08], [0.36, 0.16], [0.1, 0.2], [0, 0.2]], c);
  k.moulding('lead', 0, w, HEAD + FASCIA + 0.27, 0.02, [[0.36, 0], [0.37, 0.012], [0, 0.06]], 0x6f757a, false);
  // Lamps on swan necks over the board.
  if (necked)
    for (let i = 0; i < lamps; i++) {
      const x = w * ((i + 0.5) / lamps);
      const pts = [[0, 0, 0.02], [0, 0.28, 0.2], [0, 0.3, 0.52], [0, 0.16, 0.6]].map((p) => new THREE.Vector3(x + p[0]!, HEAD + FASCIA + 0.3 + p[1]!, p[2]! + 0.1));
      k.fine(() => k.add('brass', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), k.lean ? 10 : 14, 0.014, 5), 0x8a6a34));
      k.move(x, HEAD + FASCIA + 0.4, 0.72, () => {
        k.tube('brass', 0, -0.04, 0, 0.11, 0.03, 0.13, 0x1c1c1c, 18, true);
        k.ball(shuts ? 'lampDay' : 'lamp', 0, -0.01, 0, 0.05, 0xffe6b0);
      }, 0, 0.5);
    }

}

/** One run of glass from a to b in n lights, over its stallriser. */
function lights(k: Kit, a: number, b: number, n: number, s: ShopSpec): void {
  if (s.modern) return plateLights(k, a, b, s.modern);
  s = coloured(s);
  const c = s.paint;
  const gz = 0.06;
  const m = (a + b) / 2;
  const bw = b - a;
  if (s.tiled !== undefined) k.box('glazed', m, 0, 0.02, bw, s.riser, 0.2, s.tiled);
  if (s.goods === 'pub') pubRiser(k, a, b, n, s.riser, s);
  else if (s.tiled === undefined) {
    k.box('paint', m, 0, 0.02, bw, s.riser, 0.16, c);
    for (let i = 0; i < n; i++) {
      const px = a + (bw * (i + 0.5)) / n;
      const fw = bw / n - 0.18;
      k.box('paint', px, 0.2, 0.1, fw, s.riser - 0.3, 0.02, C(c, 0.86), 0.006);
      lined(k, px - fw / 2 + 0.05, px + fw / 2 - 0.05, 0.24, s.riser - 0.15, 0.112, s);
      for (const yy of [0.18, s.riser - 0.11]) k.box('paint', px, yy, 0.11, fw + 0.04, 0.025, 0.035, C(c, 1.15), 0.008);
      for (const sx of [-1, 1]) k.box('paint', px + (sx * fw) / 2, 0.18, 0.11, 0.025, s.riser - 0.27, 0.035, C(c, 1.15), 0.008);
    }
  }
  k.box('granite', m, 0, 0.06, bw, 0.12, 0.26, 0x5d5a57);
  k.moulding('paint', a, b, s.riser, 0.02, [[0, 0], [0.14, 0], [0.18, 0.025], [0.17, 0.055], [0.02, 0.085]], C(c, 1.05));
  const gy = s.riser + 0.07;
  const tr = HEAD - 0.62;
  const fret = fretOf(s.sign, lookOf(s.sign));
  for (let i = 0; i <= n; i++) {
    const px = a + (bw * i) / n;
    k.box('paint', px, gy, gz, i === 0 || i === n ? 0.08 : 0.05, HEAD - gy, 0.1, c, 0.012);
    if (i < n) {
      // Little arched heads in the spandrels over the transom.
      k.box('paint', px + bw / n / 2, tr, gz, bw / n, 0.06, 0.1, c, 0.01);
      if (fret !== null) fretwork(k, fret, px, bw / n, tr + 0.06, HEAD, gz + 0.03, s.accent);
      else for (let q = 1; q < 3; q++) k.box('paint', px + (bw / n) * (q / 3), tr + 0.06, gz, 0.025, HEAD - tr - 0.06, 0.05, c);
      // Step 672.
      if (s.goods === 'pub') for (let q = 0; q < 3; q++) pubPane(k, px + (bw / n) * (q / 3) + 0.026, px + (bw / n) * ((q + 1) / 3) - 0.026, tr + 0.065, HEAD - 0.01, gz - 0.012, i * 3 + q, s);
      const g = new THREE.PlaneGeometry(bw / n, tr - gy);
      g.translate(px + bw / n / 2, (tr + gy) / 2, gz);
      k.add('glass', g);
      const t = new THREE.PlaneGeometry(bw / n, HEAD - tr);
      t.translate(px + bw / n / 2, (tr + HEAD) / 2, gz);
      k.add('glass', t);
    }
  }
  }

/** The corner shop's front on the street round its corner: its joinery and name, glass from end to end, no door. Its room is behind already. */
function wing(k: Kit, w: number, s: ShopSpec): void {
  // Its name again where there is board enough for it to be read.
  joinery(k, w, s, Math.max(1, Math.round(w / GFX.room.lamp)), w >= GFX.room.named);
  lights(k, PW, w - PW, Math.max(1, Math.round(s.lights * ((w - PW * 2) / GFX.room.usual))), s);
  shutter(k, PW, w - PW, HEAD, s);
  if (s.goods === 'curtain') curtainedWing(k, PW, w - PW, lit(GFX.room.depth), lookOf(s.sign));
}

/** What a shop of display `d` (and type) has behind its glass. */
export function goodsFor(d: string, type: string): ShopSpec['goods'] {
  if (d === 'bikes') return 'bikes';
  if (d === 'guitars') return 'guitars';
  if (d === 'art') return type === 'tattoo' ? 'tattoo' : 'gallery';
  if (d === 'plants') return 'florist';
  if (d === 'screens') return 'screens';
  if (d === 'toys' && type === 'gifts') return 'gifts';
  if (d === 'toys' || d === 'jewels' || d === 'bottles') return d;
  if (d === 'books' || d === 'wash' || d === 'glasses' || d === 'vape' || d === 'piles' || d === 'demo' || d === 'boarded') return d;
  if (d === 'bar') return type === 'pub' ? 'pub' : 'bar';
  if (d === 'tables') return 'restaurant';
  // Step 90: until then all of these were cake shops.
  if (d === 'counter') return type === 'cafe' ? 'coffee' : 'fryer';
  if (d === 'chiller') return 'lunch';
  if (d === 'coffee' || d === 'steamers' || d === 'cakes') return d;
  if (d === 'sweets') return 'sweets';
  if (d === 'records') return 'records';
  if (d === 'barber') return 'barber';
  if (d === 'ducks') return 'roast';
  if (d === 'curtain') return 'curtain';
  if (type === 'tailor') return 'tailor';
  if (d === 'hall') return 'foodhall';
  if (d === 'grand') return 'counters';
  if (d === 'lobby') return type === 'bank' ? 'bank' : 'hotel';
  if (d === 'foyer') return 'theatre';
  if (d === 'shoes' || d === 'trainers' || d === 'onetrainer') return 'shoes';
  if (d === 'mirrors') return 'beauty';
  if (d === 'mannequins' || d === 'glassbox') return 'rails';
  return 'shelves';
}

/** The shop itself: floor, walls, lights, and what it sells. */
function inside(k: Kit, g0: number, g1: number, d0: number, dw: number, s: ShopSpec, r: Rng): void {
  // From end to end of the glass, less a corner that is another shop's.
  const x0 = Math.max(g0, s.trim?.[0] ?? 0);
  const x1 = Math.min(g1, g1 + g0 - (s.trim?.[1] ?? 0));
  if (x1 - x0 < 1) return;
  // The shop that keeps a corner has its floor, ceiling and back wall to the very end: the other's glass closes it there.
  const f0 = s.open?.[0] && !s.trim?.[0] ? 0 : x0;
  const f1 = s.open?.[1] && !s.trim?.[1] ? g1 + g0 : x1;
  const depth = Math.min(GFX.room.depth, s.depth ?? GFX.room.depth);
  const past = [0, 1].map((e) => (s.open?.[e] && !s.trim?.[e] ? (s.past?.[e] ?? null) : null)) as [Past | null, Past | null];
  const w = x1 - x0;
  const m = (x0 + x1) / 2;
  const L = lit(depth);
  const box = (x: number, y: number, z: number, bw: number, h: number, d: number, color: number, round = 0): void => {
    // A counter sized from the room's width has no size in a room too narrow for it.
    if (bw > 0 && h > 0 && d > 0) k.box('shop', x, y, z, bw, h, d, color, round, L);
  };
  // (A tattooist's walls are lighter than its own dark paint: the flash on them is what is to be seen.)
  // (Step 428: a theatre's colours are its own.)
  const foyer = s.goods === 'theatre' ? FOYERS[foyerOf(lookOf(s.id === 'lantern' ? 'sg:LANTERN THEATRE' : s.sign))]! : undefined;
  const eatery = s.goods === 'fryer' ? eateryOf(lookOf(s.sign)) : undefined;
  const tone = (eatery ? eatery.wall : foyer ? foyer.wall : emblemOf(lookOf(s.sign))?.wall ? emblemOf(lookOf(s.sign))!.wall : s.goods === 'tattoo' ? 0xa07c88 : s.goods === 'restaurant' ? wallOf(lookOf(s.sign)) : s.goods === 'coffee' ? CAFE_PAINT[cafeWallOf(lookOf(s.sign))] : s.goods === 'cakes' ? BAKERIES[bakeryOf(lookOf(s.sign))]!.wall : s.goods === 'rails' ? (houseOf(lookOf(s.sign))?.wall ?? s.room) : s.goods === 'roast' ? CANTON[cantonOf(lookOf(s.sign))]!.wall : s.goods === 'shelves' && grocerOf(lookOf(s.sign)) ? GROCER_WALL[grocerOf(lookOf(s.sign))!] : s.goods === 'gifts' && souvenirsOf(lookOf(s.sign)) ? SOUVENIR_WALL[souvenirsOf(lookOf(s.sign))!] : s.goods === 'gallery' && viewOf(lookOf(s.sign)) ? VIEW_WALL[viewOf(lookOf(s.sign))!] : s.goods === 'barber' ? (barberOf(lookOf(s.sign))?.wall ?? s.room) : s.goods === 'lunch' ? (lunchOf(lookOf(s.sign))?.wall ?? s.room) : s.goods === 'counters' ? (storeWall(lookOf(s.sign)) ?? s.room) : s.goods === 'pub' ? (tavernOf(lookOf(s.sign))?.wall ?? s.room) : s.room) ?? { shelves: 0xd8d0c0, rails: 0xe6e0d4, none: 0x3a3632, pub: 0x7a4a2a, sweets: 0xffc9e0, cakes: 0xf2e2c8, theatre: 0x7a1c22, restaurant: 0xd8c4a0, bar: 0x2a1a30, barber: 0xe6e8e6, pearl: 0xf7d6e2, deli: 0xe9dcc0, records: 0xd9c9a4, bikes: 0xcfc9bd, guitars: 0x6a4a34, gallery: 0xf4f2ee, florist: 0xdfe6d8, screens: 0xeef0f2, toys: 0xf6e6b0, jewels: 0x2c2430, bottles: 0xeef2f0, books: 0xe8dcc0, wash: 0xdfe8ec, glasses: 0xf4f4f0, vape: 0x18141f, piles: 0xf2e2a8, demo: 0xf4f2ec, foodhall: 0xe6dcc2, counters: 0xefe4d0, bank: 0xc4ccd2, hotel: 0xb08a50, shoes: 0xe2d6c2, beauty: 0xe8d2b4, coffee: 0xc0986a, fryer: 0xe9e4d6, lunch: 0xd6dccc, steamers: 0xd8a868, tattoo: 0x4a2a3a, gifts: 0xe0d8c4, roast: 0xa8622e, tailor: 0x8a6a48, curtain: 0x7a2030, boarded: 0x403c36, arcade: 0xe9dcc0 }[s.goods];
  const floor = eatery?.floor ?? foyer?.floor ?? { shelves: 0x8a7a64, rails: 0xb8ab94, none: 0x2a2622, pub: 0x4a2f1c, sweets: 0xf0e6ea, cakes: 0xa8835a, theatre: 0x5a1218, restaurant: 0x6f4d30, bar: 0x1c1620, barber: 0x2a2a2a, pearl: 0xe9dfe2, deli: 0x9a8a70, records: 0x5f432b, bikes: 0x5a5d60, guitars: 0x3a2a20, gallery: 0xb9b2a6, florist: 0x7d8478, screens: 0xc9ccd0, toys: 0xc8a05a, jewels: 0x1c1820, bottles: 0xb8c0bc, books: 0x6a4a30, wash: 0x9aa4a8, glasses: 0xcfc8b8, vape: 0x101014, piles: 0xb8a070, demo: 0xd8d0c0, foodhall: 0x8e9484, counters: 0xc9bca4, bank: 0x3c4a58, hotel: 0x5a2f28, shoes: 0x8a6c4c, beauty: 0xb8a48c, coffee: 0x7a5a3c, fryer: 0xa8382c, lunch: 0xb0b4a8, steamers: 0x6a3a26, tattoo: 0x4a3840, gifts: 0x9a8a72, roast: 0x6a3a26, tailor: 0x4a3020, curtain: 0x2a1218, boarded: 0x2e2a26, arcade: 0x8a7a64 }[s.goods];
  // Where the lobby is, the shop starts behind the door.
  const zf = -0.02;
  k.poly('shop', [[f0, 0.02, zf], [f1, 0.02, zf], [f1, 0.02, -depth], [f0, 0.02, -depth]], floor);
  k.poly('shop', [[f0, 0, -depth], [f1, 0, -depth], [f1, 3.2, -depth], [f0, 3.2, -depth]], C(tone, 0.78));
  // Step 583: the shop round the corner looks at the back of it, and at whatever stood flush with it.
  behindShell(k, [f0, f1], depth, [0, 1].map((e) => !!s.open?.[e] && !s.trim?.[e]) as [boolean, boolean], C(tone, 0.72), floor, lookOf(s.sign), fretOf(s.sign, 0) !== null);
  if (!s.open?.[0]) k.poly('shop', [[x0, 0, zf], [x0, 0, -depth], [x0, 3.2, -depth], [x0, 3.2, zf]], C(tone, 0.66));
  if (!s.open?.[1]) k.poly('shop', [[x1, 0, -depth], [x1, 0, zf], [x1, 3.2, zf], [x1, 3.2, -depth]], C(tone, 0.7));
  k.poly('shop', [[f0, 3.1, -depth], [f1, 3.1, -depth], [f1, 3.1, zf], [f0, 3.1, zf]], C(tone, 0.9));
  past.forEach((p, e) => {
    if (!p) return;
    const [a, b] = e ? [f1, f1 + p.out] : [f0, f0 - p.out];
    const flat = (y: number, up: boolean, color: number): void => {
      const l: [number, number, number][] = [[a, y, zf], [b, y, -p.from], [b, y, -depth], [a, y, -depth]];
      k.poly('shop', up === (e === 1) ? l : l.reverse(), color);
    };
    flat(0.02, true, floor);
    flat(3.1, false, C(tone, 0.9));
    const [l, r] = [Math.min(a, b), Math.max(a, b)];
    k.poly('shop', [[l, 0, -depth], [r, 0, -depth], [r, 3.2, -depth], [l, 3.2, -depth]], C(tone, 0.78));
  });
  shell(k, { x0, x1, f0, f1, past, depth, open: [!!s.open?.[0], !!s.open?.[1]] }, s.goods, tone, floor, lookOf(s.sign), L, coloured(s).paint);
  ceiling(k, { x0, x1, depth, open: [!!s.open?.[0], !!s.open?.[1]] }, s.goods, tone, lookOf(s.sign));
  sideShelves(k, { x0, x1, depth, open: [!!s.open?.[0], !!s.open?.[1]] }, s, lookOf(s.sign), L);
  // A room shallower than its furniture keeps what fits.
  const fill = (): void => {
  // Step 666: some trades have a ceiling of their own.
  if (s.goods === 'pearl') { /* Its necklace is its lamp. */ } else if (ceilingOf(k, s.goods, lookOf(s.sign), { x0, x1, depth, open: [!!s.open?.[0], !!s.open?.[1]] }, tone, L)) { /* Hung. */ } else if (s.goods === 'sweets' || s.goods === 'barber') {
    for (let i = 0; i < 3; i++) k.box('bulb', m + (i - 1) * w * 0.3, 3.04, -depth / 2, 0.12, 0.05, depth * 0.8, 0xffffff);
  } else
    for (let i = 0; i < 6; i++) {
      const lx = x0 + w * ((i % 3) + 0.5) / 3;
      const lz = -0.9 - Math.floor(i / 3) * 1.6;
      // (Step 647: some trades have lamps of their own.)
      if (shopLamp(k, s.goods, lx, 3.1, lz, i, lookOf(s.sign))) continue;
      k.rod('shop', [lx, 3.1, lz], [lx, 2.55, lz], 0.008, 0x111111, 6);
      // (An empty shop's are off.)
      k.ball(s.goods === 'boarded' ? 'shop' : 'bulb', lx, 2.48, lz, 0.075, s.goods === 'boarded' ? 0x8a8578 : 0xffd9a0);
      k.tube('shop', lx, 2.5, lz, 0.17, 0.05, 0.14, 0x22272a, 18, true);
    }
  const clear = (x: number, half: number): boolean => x + half < d0 - 0.05 || x - half > d0 + dw + 0.05;
  const shelf = (x: number, y: number, z: number, sw: number, d: number, col: number, put: (px: number, py: number, pz: number) => void, step: number): void => {
    box(x, y, z, sw, 0.03, d, col);
    for (let px = x - sw / 2 + step / 2; px < x + sw / 2; px += step) put(px, y + 0.03, z);
  };
  /** Along the window, clear of the door. */
  const along = (step: number, put: (x: number) => void, half = step / 2): void => {
    for (let x = x0 + step * 0.6; x < x1 - step * 0.4; x += step) if (clear(x, half)) put(x);
  };
  const pick = (cols: readonly number[]): number => cols[r.int(cols.length)]!;
  const person = (x: number, z: number, shirt: number, apron = 0, sit = false, yaw = (r.next() - 0.5) * 0.9, has?: 'cup'): void => k.somebody(x, 0.02, z, yaw, shirt, apron, sit, has);

  const GOLD = 0xd6b060;
  /** Two rings of small lamps on a rod. */
  const chandelier = (x: number, z: number): void => {
    k.rod('shop', [x, 3.1, z], [x, 2.75, z], 0.012, GOLD, 6);
    for (const [R, y, n] of [[0.36, 2.55, 10], [0.2, 2.74, 6]] as const) {
      k.add('shop', new THREE.TorusGeometry(R, 0.014, 6, 24).rotateX(Math.PI / 2).translate(x, y, z), GOLD);
      for (let i = 0; i < n; i++) k.ball('bulb', x + Math.cos((i * 2 * Math.PI) / n) * R, y + 0.04, z + Math.sin((i * 2 * Math.PI) / n) * R, 0.026, 0xfff0d0, 1.5, 6);
    }
  };
  /** Posts and a rope that sags between them, along x. */
  const ropes = (from: number, to: number, z: number, rope: number): void => {
    const n = Math.max(1, Math.round((to - from) / 1.3));
    for (let i = 0; i <= n; i++) {
      const x = from + ((to - from) * i) / n;
      k.tube('shop', x, 0, z, 0.14, 0.14, 0.03, GOLD, 14);
      k.tube('shop', x, 0.03, z, 0.025, 0.025, 0.92, GOLD, 8);
      k.ball('shop', x, 0.98, z, 0.045, GOLD, 1, 8);
      if (i === n) break;
      const d = (to - from) / n;
      for (let q = 0; q < 6; q++) {
        const sag = (t: number): number => 0.86 - 0.22 * (1 - (2 * t - 1) ** 2);
        k.rod('shop', [x + (d * q) / 6, sag(q / 6), z], [x + (d * (q + 1)) / 6, sag((q + 1) / 6), z], 0.02, rope, 5);
      }
    }
  };

  /** Boards over a counter (step 401: each a dish and four lines, from the sheet in `prints.ts`). */
  const menu = (y: number, z: number, n: number, of: 'slate' | 'dishes' | 'bowls', mid = m, wide = w - 0.6): void => {
    const bw = Math.min(1.1, wide / n);
    for (let i = 0; i < n; i++) {
      const x = mid + (i - (n - 1) / 2) * bw;
      box(x, y, z, bw - 0.03, 0.56, 0.05, 0x1c1c1e);
      print(k, of, pictureAt(lookOf(s.sign), i), x, y + 0.28, z + 0.029, bw - 0.08, 0.52);
    }
  };
  /** A round table with two chairs, along x. */
  const cafeTable = (x: number, z: number, top: number, seat: number): void => roundTable(k, L, x, z, top, seat, (lookOf(s.sign) >>> 9) % 4);
  const cup = (x: number, y: number, z: number): void => coffee(k, L, x, y, z, Math.floor(hash01(Math.round(x * 100), 597) * 97), hash01(Math.round(x * 100), 598) * 2 - 1);
  /** A high seat on one leg. */
  const stool = (x: number, z: number, col: number, h = 0.68): void => {
    k.tube('shop', x, 0, z, 0.17, 0.17, 0.02, 0x9a9ea0, 14);
    k.tube('shop', x, 0.02, z, 0.025, 0.025, h - 0.05, 0x9a9ea0, 8);
    k.tube('shop', x, h - 0.05, z, 0.17, 0.17, 0.06, col, 16);
  };

  const room: Room = { x0, x1, d0, d1: d0 + dw, depth, shade: L, look: lookOf(s.sign), open: [!!s.open?.[0], !!s.open?.[1]] };
  emblem(k, room);
  switch (s.goods) {
    case 'roast': {
      // GFX-MAP, step 91: ducks and pork on hooks along the glass, a chopping block, a red wall with gilt on it, round tables.
      // (Step 431: by its name dumplings, teapots, or these with more lanterns than it needs.)
      const house = cantonOf(room.look);
      canton(k, room, house);
      if (CANTON[house]!.name === 'lanterns') {
        const LACQUER = [0x9a3c14, 0xa8481a, 0x8a3010];
        const HANG = 2.28;
        k.rod('shop', [x0 + 0.15, HANG, -0.34], [x1 - 0.15, HANG, -0.34], 0.016, 0xc4c8ca, 8);
        let n = 0;
        along(0.27, (x) => {
          const c = LACQUER[n % 3]!;
          if (n++ % 4 === 3) roastPork(k, x, HANG, -0.34, n);
          else roastDuck(k, x, HANG, -0.34, c, n);
        }, 0.12);
        // Step 687: the counter. (The dice as they fell for the cubes there were.)
        let first = true;
        along(0.6, () => {
          for (let i = 0; i < 8 && !first; i++) r.next();
          first = false;
        });
        roastBar(k, room);
        // A gilt ring and a knot on the back wall, lanterns either side.
        k.add('shop', new THREE.TorusGeometry(0.42, 0.03, 8, 32).translate(m, 1.95, -depth + 0.06), GOLD);
        for (const a of [0, 1]) k.add('shop', new THREE.TorusGeometry(0.19, 0.018, 6, 4).rotateZ((a * Math.PI) / 4).translate(m, 1.95, -depth + 0.06), GOLD);
        for (const a of w > 3.4 ? [-1, 1] : []) {
          const x = m + a * Math.min(1.4, w / 2 - 0.5);
          k.rod('shop', [x, 3.1, -depth + 0.7], [x, 2.6, -depth + 0.7], 0.006, 0x2a1a12, 5);
          k.ball('bulb', x, 2.4, -depth + 0.7, 0.2, 0xe0402a, 0.8, 14);
          for (const y of [2.23, 2.55]) k.tube('shop', x, y, -depth + 0.7, 0.09, 0.09, 0.025, GOLD, 12);
        }
      }
      for (let i = 0, c = Math.max(1, Math.floor((w - 0.8) / 2.1)); i < c; i++) {
        const x = m + (i - (c - 1) / 2) * 2.1;
        const z = -2.35;
        banquet(k, L, x, z, i + (room.look % 4));
        for (const a of [-1, 1]) {
          k.move(x + a * 0.82, 0, z, () => chair(k, L, 1, 0x7a1c18, 0x3a1a12), (-a * Math.PI) / 2);
          if (r.next() < 0.6) person(x + a * 0.82, z, pick([0x2f4f6a, 0xe9e2d0, 0x8a3a2f, 0x3a3f46]), 0, true, (-a * Math.PI) / 2);
        }
      }
      if (CANTON[house]!.name === 'lanterns') person(Math.min(x1 - 0.5, m + 0.9), -1.1, 0xf4f0e6, 0xf4f0e6);
      break;
    }
    case 'tailor': {
      // Step 91: suits half made on their stands, cloth by the bolt, a cutting table with the shears on it, a long glass.
      const CLOTH = [0x23262e, 0x4a4038, 0x2f3a52, 0x5a5a60, 0x6a4a34, 0x2a3f36, 0x8a8478];
      let stand = 0;
      along(1.15, (x) => {
        const c = pick(CLOTH);
        suit(k, x, -0.5, c, pick([0x7a2430, 0x2f4a66, 0x8a6a2a]), stand++ % 3 === 1);
      }, 0.3);
      // Step 588.
      let place = lookOf(s.sign) % 7;
      // Step 657.
      clothWall(k, L, m - (w - 0.36) / 2, m + (w - 0.36) / 2, -depth);
      for (const y of [0.25, 0.68, 1.11, 1.54, 1.97, 2.4]) {
        shelf(m, y, -depth + 0.24, w - 0.4, 0.4, 0x5a3a22, (px, py, pz) => {
          const c = pick(CLOTHS);
          lengthsOf(k, L, place++, px, py, pz + 0.02, pick(CLOTHS), C(c, 0.86));
        }, PER);
        place += 2;
      }
      const tw = Math.min(2.2, w - 1.2);
      cuttingTable(k, L, m, -2.35, tw, CLOTHS[lookOf(s.sign) % CLOTHS.length]!, lookOf(s.sign));
      k.move(m + tw * 0.2, 0.955, -2.45, () => {
        for (const a of [-1, 1]) {
          k.rod('shop', [a * 0.012, 0, 0], [-a * 0.03, 0, -0.2], 0.008, 0xc4c8ca, 5);
          k.add('shop', new THREE.TorusGeometry(0.03, 0.008, 5, 10).rotateX(Math.PI / 2).translate(a * 0.035, 0, 0.05), 0x16161a);
        }
      }, 0.7);
      if (w > 3.4) {
        k.move(x1 - 0.55, 0.04, -1.55, () => {
          box(0, 0, 0, 0.62, 1.86, 0.05, 0x3a2416, 0.01);
          print(k, 'long', pictureAt(lookOf(s.sign), 0), 0, 0.93, 0.028, 0.52, 1.76, 0, 0.9);
        }, -0.8);
      }
      // Step 625: what is made and waiting, along both walls.
      sideRails(k, room, CLOTH, 0x5a3a22, [0.8, 1.1], 0.09, w > 3.4 ? 1 : -1);
      person(m + 0.5, -depth + 0.95, 0x23262e, 0x23262e);
      person(m - 0.7, -1.5, pick([0xe9e2d0, 0x2f4f6a, 0x5a3c26]), 0, false, 0.4);
      break;
    }
    case 'curtain': {
      // Step 91: velvet drawn right across, a pink sign that says nothing, and lamps. What is behind is its own affair. (Step 692: `velvet.ts`.)
      curtained(k, room);
      // A heart in two tubes of light, hung on a chain.
      let hung = false;
      along(1.6, (x) => {
        if (hung) return;
        hung = true;
        for (const [q, c] of [[1, 0xff3a8a], [0.72, 0xffb0d0]] as const) {
          const at = (n: number): [number, number, number] => {
            const a = (n / 20) * Math.PI * 2;
            return [x + 0.0165 * q * 16 * Math.sin(a) ** 3, 1.72 + 0.0165 * q * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), -0.36];
          };
          for (let n = 0; n < 20; n++) k.rod('bulb', at(n), at(n + 1), 0.011, c, 5);
        }
        for (const a of [-0.13, 0.13]) k.rod('shop', [x + a, 1.93, -0.36], [x + a, 2.95, -0.36], 0.004, 0x9a9ea0, 4);
      }, 0.35);
      // (The die that said which way he looked, whom nobody could see.)
      r.next();
      break;
    }
    case 'coffee': {
      // GFX-MAP, step 90: tables in the window; the machine, the grinders and a dome of buns on the counter; beans behind.
      const cw = w - 1.2;
      // (Step 577: in a shallow room it stands against the back wall, with nobody behind it; in the shallowest nobody sits.)
      const tight = depth < 2.65;
      const at = (d: number): number => -depth + d - (tight ? 0.63 : 0);
      // Step 426: by its name, what is behind it, and the counter to go with that.
      const wall = cafeWallOf(room.look);
      const [front, boards, top] = COUNTERS[wall]!;
      const [f0, f1] = cafeWall(k, room, wall);
      box(m, 0, at(1.25), cw, 1.02, 0.6, front, 0.02);
      box(m, 1.02, at(1.25), cw + 0.08, 0.045, 0.68, top, 0.01);
      const mx = m - Math.min(0.9, cw / 2 - 0.5);
      // (Step 704: a case of cakes before it, wherever that leaves room for those at the tables.)
      const caseW = cw > 2.8 ? 1.26 : 0.66;
      const caseX = cw > 1.5 && at(1.56) + 0.36 < -1.2 ? Math.max(m - cw / 2 + 0.05, mx - 0.47) + caseW / 2 : undefined;
      for (let x = m - cw / 2 + 0.12; x < m + cw / 2; x += 0.24) if (caseX === undefined || Math.abs(x - caseX) > caseW / 2 - 0.08) box(x, 0.06, at(1.555), 0.2, 0.9, 0.012, boards, 0.004);
      if (caseX !== undefined) cakeCase(k, L, caseX, at(1.55), caseW, front, top, room.look % 97);
      if (wall === 3) sacks(k, m, cw, at(1.565), room.look % 3);
      // (Step 580: a grey box with two sticks, before.)
      espresso(k, mx, 1.065, at(1.2), room.look);
      for (const q of cw > 2.4 ? [0.62, 0.86] : []) grinder(k, mx + q, 1.065, at(1.2), room.look);
      // (Step 577: two heaps of lumps, before. Step 703: as many as there is room for beside what one pays at.)
      const on = counterPlaces(m, cw);
      for (const [i, what] of (['croissants', 'cake'] as const).entries()) if (on.bakes[i]) shelfOfBakes(k, L, what, m + 0.75 + i * 0.52, 1.065, at(1.36), room.look % 5);
      counterEnd(k, L, m, cw, 1.065, at(1.25), room.look);
      menu(2.12, -depth + 0.12, f1 - f0 > 2.5 ? 3 : f1 - f0 > 1.5 ? 2 : 1, 'slate', (f0 + f1) / 2, f1 - f0 + 0.1);
      for (const y of [1.2, 1.62])
        shelf((f0 + f1) / 2, y, -depth + 0.18, f1 - f0, 0.26, front, (px, py, pz) => {
          // (Step 575: bags that say what is in them, two or three of a kind together.)
          const jog = r.int(4);
          packets(k, L, Math.floor(px / 0.55) * 3 + (y > 1.4 ? 5 : 0) + 80, px - 0.07 + (jog - 1.5) * 0.004, py, pz, 0.14, 0.225 + (jog % 2) * 0.012, 0.09, 1, 0.14, 'bean');
        }, 0.2);
      const bench = r.next() < 0.5;
      if (depth < 2.1) along(1.1, (x) => stringPlant(k, x, 2.24, -0.4, 0.71), 0.15);
      else if (bench) {
        // (Step 91) The other plan: a bench along the glass, somebody's laptop, a plant on a string.
        along(0.72, (x) => {
          box(x, 0.86, -0.34, 0.72, 0.045, 0.4, 0x8a5a34);
          stool(x, -0.82, 0x3a2a1e, 0.54);
          cup(x - 0.2, 0.905, -0.34);
          const q = r.next();
          if (q < 0.45) laptop(k, L, x + 0.1, 0.905, -0.36, Math.floor(q * 40));
          else if (q < 0.7) reading(k, L, x + 0.1, 0.905, -0.34, Math.floor(q * 97));
          if (q < 0.55) person(x, -0.82, pick([0x2f4f6a, 0xe9e2d0, 0x8a3a2f, 0x556a4a, 0x22262a]), 0, true, 0, 'cup');
        });
        along(1.1, (x) => {
          stringPlant(k, x, 2.24, -0.4, 0.71);
        }, 0.15);
      } else
      along(1.75, (x) => {
        cafeTable(x, -0.78, 0xe8e2d4, 0x7a4f30);
        cup(x - 0.14, 0.75, -0.72);
        cup(x + 0.13, 0.75, -0.86);
        posy(k, L, x, 0.75, -0.78, room.look % 7);
        if (r.next() < 0.75) person(x + 0.56, -0.78, pick([0x2f4f6a, 0xe9e2d0, 0x8a3a2f, 0x556a4a]), 0, true, -Math.PI / 2, 'cup');
        if (r.next() < 0.35) person(x - 0.56, -0.78, pick([0x3a3f46, 0xd6c9a8, 0x7a2430]), 0, true, Math.PI / 2, 'cup');
      }, 0.85);
      if (!tight) person(mx + 0.3, -depth + 0.7, 0x22262a, 0x5a3c28);
      if (depth > 1.75) person(m + 0.5, tight ? at(1.95) : -2.15, pick([0x2f4f6a, 0x8a3a2f, 0xd6c9a8]), 0, false, Math.PI + 0.2);
      break;
    }
    case 'fryer': {
      // Step 90: lit boards, a steel counter with the hot cabinet on it, the fryers behind, stools along the window.
      const STEEL = 0xb8bcbe;
      // (Step 680: a fish shop has a range, and fish in it.)
      const RED = eatery?.tile ?? 0xc8382c;
      const front = eatery ? 0xe8e2d0 : RED;
      const grill = eatery?.kind === 'grill';
      // (Step 577: no room for the fryers in a shallow one: the counter against the wall.)
      const tight = depth < 2.75;
      const at = (d: number): number => -depth + d - (tight ? 1.08 : 0);
      // Step 628.
      if (grill) k.move(0, 0, -depth + 0.02, () => starTiles(k, x0 + 0.02, x1 - 0.02, 0.98, 2.1, 0.94));
      else wallTiles(k, L, x0 + 0.02, x1 - 0.02, 0.98, 2.1, -depth + 0.02, RED);
      box(m, 0, at(1.5), w - 0.9, 1.0, 0.6, front, 0.02);
      if (grill) k.move(0, 0, at(1.803), () => starTiles(k, m - w / 2 + 0.47, m + w / 2 - 0.47, 0.14, 0.94, 0.88));
      else if (eatery) rangeFront(k, L, m - w / 2 + 0.47, m + w / 2 - 0.47, 0.02, 0.98, at(1.803));
      else counterFront(k, L, m - w / 2 + 0.47, m + w / 2 - 0.47, 0.02, 0.98, at(1.803), RED);
      box(m, 1.0, at(1.5), w - 0.8, 0.045, 0.7, STEEL, 0.01);
      const hw = Math.min(1.7, w - 1.6);
      // (Step 681: salad, where a fryer has its hot cabinet.)
      if (grill && tight) doner(k, L, m, 1.045, at(1.42), 1);
      else if (grill) salads(k, L, m, 1.045, at(1.5), hw, room.look % 7);
      else {
        box(m, 1.05, at(1.5), hw, 0.05, 0.5, STEEL);
        box(m, 1.52, at(1.5), hw, 0.05, 0.5, STEEL);
        k.box('bulb', m, 1.505, at(1.5), hw - 0.1, 0.014, 0.3, 0xffc070);
        for (const a of [-1, 1]) box(m + a * (hw / 2 - 0.015), 1.1, at(1.5), 0.03, 0.42, 0.5, STEEL);
        for (const [y, z] of [[1.1, 1.6], [1.29, 1.42]] as const) {
          box(m, y, at(z), hw - 0.08, 0.015, 0.26, 0x8a8e90);
          if (!eatery) for (let x = m - hw / 2 + 0.12; x < m + hw / 2 - 0.08; x += 0.115) {
            // Step 608: two deep, whichever comes to hand.
            for (const d of [-0.06, 0.055]) piece(k, L, x, y + 0.015, at(z) + d, r.int(300));
          }
        }
        if (eatery) hotFish(k, L, m, hw - 0.08, 1.115, at(1.6), 1.305, at(1.42), room.look % 97);
      }
      for (const q of w > 4 ? [-1, 1] : []) {
        const x = m + q * (hw / 2 + 0.35);
        if (eatery && q < 0) (grill ? flatbreads : jars)(k, L, x, 1.045, at(1.5));
        else cupsAndTill(k, L, x, 1.045, at(1.5), q + 3);
      }
      // Step 670.
      fryHouse(k, L, { x0, x1, depth, open: room.open!, look: room.look }, tone, eatery);
      const fire = Math.min(1.25, w * 0.29);
      if (grill && !tight) {
        charcoal(k, L, x1 - 0.35 - fire / 2, -depth, fire);
        const spits = w > 4.6 ? 3 : 2;
        box(x0 + 0.3 + spits * 0.27, 0, -depth + 0.32, spits * 0.54, 1.0, 0.6, STEEL);
        for (let i = 0; i < spits; i++) doner(k, L, x0 + 0.3 + (i + 0.5) * 0.54, 1.0, -depth + 0.3, i + room.look % 11);
      } else if (!tight) fryers(k, L, m - (w > 4 ? 0 : 0.36), -depth, w > 4 ? 3 : 2);
      const [bz, many] = [-depth + (tight ? 0.12 : 0.62), w > 5 ? 4 : w > 3.4 ? 3 : 2];
      if (grill && !tight) {
        const wide = w - fire - 0.75;
        boards(k, eatery!, x0 + 0.2 + wide / 2, 2.12, bz, Math.max(2, many - 1), Math.min(1.1, wide / Math.max(2, many - 1)));
      } else if (eatery) boards(k, eatery, m, 2.12, bz, many, Math.min(1.1, (w - 0.6) / many));
      else menu(2.12, bz, many, 'dishes');
      // The shelf along the glass, and what is left on it.
      along(0.62, (x) => {
        box(x, 1.0, -0.3, 0.62, 0.04, 0.36, 0xf2ead6);
        if (depth > 1.8) barStool(k, L, x, -0.72, RED);
        (eatery && !grill ? cruets : sauces)(k, L, x - 0.14, 1.04, -0.24);
        if (r.next() < 0.6) (eatery && !grill ? supper : chips)(k, L, x + 0.1, 1.04, -0.3, r.int(300));
      });
      if (!tight) person(m - 0.5, -depth + 0.95, eatery ? 0xf0f0ea : 0xc8382c, eatery?.tile ?? 0x22262a);
      if (depth > 1.8) person(m + 0.7, tight ? at(2.2) : -2.0, pick([0x3a3f46, 0x2f4f6a, 0xd6c9a8]), 0, false, Math.PI);
      if (w > 4.5 && depth > 3.9) person(m - 0.5, -1.7, pick([0x22262a, 0x556a4a]), 0, false, Math.PI - 0.3);
      break;
    }
    case 'lunch': {
      // Step 90: an open fridge the width of the back wall, a bench along the glass, a till.
      box(m, 0, -depth + 0.42, w - 0.3, 0.3, 0.8, 0xe8ebe6, 0.01);
      box(m, 2.28, -depth + 0.42, w - 0.3, 0.26, 0.8, 0x3a5248, 0.01);
      k.box('bulb', m, 2.262, -depth + 0.66, w - 0.5, 0.014, 0.12, 0xffffff);
      for (const a of [-1, 1]) box(m + a * (w / 2 - 0.17), 0.3, -depth + 0.42, 0.04, 1.98, 0.8, 0xe8ebe6);
      box(m, 0.3, -depth + 0.06, w - 0.36, 1.98, 0.02, 0xf4f6f4);
      const FILL = [0xb5482f, 0x6a9a3a, 0xe8b43a, 0xe98a8a, 0x8a5a30];
      for (let q = 0; q < 5; q++) {
        const { y, z: out } = SHELVES[q]!;
        const z = -depth + out;
        const run = (x: number): void => {
          const c = pick(FILL);
          // (Step 581: lumps of cheese colour and coloured pegs, before.)
          const i = Math.round(x * 40) + q * 7;
          if (q < 3) wedge(k, x, y + 0.022, z + 0.13, c, i);
          else if (q === 3) salad(k, x, y + 0.022, z + 0.1, c, i);
          else juice(k, x, y + 0.022, z + 0.12, c, i);
        };
        box(m, y, z, w - 0.4, 0.022, 0.5, 0xd8dcd8);
        for (let x = x0 + 0.35; x < x1 - 0.3; x += SHELVES[q]!.step) run(x);
      }
      // Step 709: its edges, tickets and lights.
      coldWall(k, room);
      along(0.7, (x) => {
        box(x, 0.86, -0.32, 0.7, 0.045, 0.38, 0xc8a878);
        stool(x, -0.78, 0xb4beb6, 0.54);
        if (r.next() < 0.45) person(x, -0.78, pick([0x2f4f6a, 0x3a3f46, 0xe9e2d0, 0x7a2430]), 0, true, 0);
        else {
          k.tube('shop', x - 0.15, 0.905, -0.26, 0.03, 0.04, 0.11, 0xf2f4f0, 12);
          k.tube('shop', x - 0.15, 1.015, -0.26, 0.042, 0.042, 0.012, 0x3a5248, 12);
          box(x + 0.12, 0.905, -0.32, 0.2, 0.012, 0.26, pick([0xf2efe6, 0xe8d9c0]));
        }
      });
      lunchHung(k, room);
      const tx = x1 - Math.min(1.1, w * 0.3);
      box(tx, 0, -depth + 1.75, 0.9, 0.98, 0.5, 0xb4beb6, 0.02);
      box(tx, 0.98, -depth + 1.75, 0.96, 0.04, 0.56, 0xc8a878);
      for (let i = 0; i < 4; i++) box(tx - 0.33 + i * 0.22, 0.08, -depth + 2.0, 0.19, 0.82, 0.012, 0xccd6cf);
      till(k, L, tx - 0.12, 1.02, -depth + 1.75, 5);
      caddy(k, tx + 0.33, 1.02, -depth + 1.72);
      if (depth > 3.35) crisps(k, tx, -depth + 2.008, 0.62, room.look % 5);
      person(tx, -depth + 1.2, 0x3a5248, 0xcfe0d2);
      person(m - 0.7, -depth + 1.35, pick([0x2f4f6a, 0x8a3a2f, 0x22262a]), 0, false, Math.PI);
      break;
    }
    case 'steamers': {
      // Step 90: bamboo steamers stacked in the window, buns on the top one, paper lanterns, tea on the shelves.
      // (Step 694: `bunCounter.ts`: the bench they stand on, and the counter.)
      bench(k, room);
      along(0.52, (x) => steamers(k, L, x, BENCH.top + 0.004, -0.48, 2 + r.int(4), r.int(9)));
      along(0.95, (x) => lantern(k, x, 2.52, -0.95, 0.2, 0xe0402a, true));
      bunCounter(k, room, m + 0.6);
      teaWall(k, room);
      menu(2.42, -depth + 0.14, w > 4 ? 3 : 2, 'bowls');
      person(m + 0.6, -depth + 0.75, 0xf2efe6, 0x5c1420);
      person(m - 0.7, -1.9, pick([0x2f4f6a, 0x3a3f46, 0xd6c9a8]), 0, false, Math.PI + 0.2);
      break;
    }
    case 'tattoo': {
      // Step 90: flash on every wall, a couch under a lamp, inks, a ring of pink light.
      let sheet = pictureAt(lookOf(s.sign), 0);
      const flash = (x: number, y: number, yaw: number, z: number): void =>
        k.move(x, y, z, () => {
          box(0, -0.2, 0, 0.31, 0.4, 0.02, 0x16161a);
          print(k, 'flash', sheet++, 0, 0, 0.012, 0.27, 0.36, 0, 0.95);
        }, yaw);
      for (let q = 0; q < 3; q++) for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.37) if (q === 0 || Math.abs(x - m) > 0.62) flash(x, 1.35 + q * 0.47, 0, -depth + 0.03);
      for (let q = 0; q < 2; q++)
        for (let z = -0.86; z > -depth + 0.5; z -= 0.42) {
          if (!s.open?.[0]) flash(x0 + 0.03, 1.5 + q * 0.5, Math.PI / 2, z);
          if (!s.open?.[1]) flash(x1 - 0.03, 1.5 + q * 0.5, -Math.PI / 2, z);
        }
      k.add('bulb', new THREE.TorusGeometry(0.4, 0.018, 6, 40).translate(m, 2.1, -depth + 0.08), 0xff3a7a);
      // (Step 408: a rose in it, of bent tube: the bud, its petals, a stalk and two leaves.)
      const bent = (color: number, ...at: readonly (readonly [number, number])[]): void => k.add('bulb', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map(([a, b]) => new THREE.Vector3(m + a, 2.1 + b, -depth + 0.08))), at.length * 4, 0.011, 5), color);
      bent(0xff4a5a, ...Array.from({ length: 12 }, (_, q) => [Math.cos(q * 0.95) * (0.015 + q * 0.0085), 0.1 + Math.sin(q * 0.95) * (0.015 + q * 0.0085)] as const));
      bent(0xff4a5a, [-0.125, 0.17], [-0.16, 0.06], [-0.09, -0.03], [0, -0.055], [0.09, -0.03], [0.16, 0.06], [0.125, 0.17]);
      bent(0x5affa0, [0, -0.06], [0.015, -0.16], [-0.01, -0.3]);
      for (const a of [-1, 1]) bent(0x5affa0, [0.005, -0.2 - a * 0.02], [a * 0.07, -0.13], [a * 0.16, -0.12], [a * 0.1, -0.19], [0.005, -0.2 - a * 0.02]);
      // The couch, its back up, a head-rest and a paper cover.
      const cx = m - Math.min(0.9, w * 0.2);
      couch(k, L, cx, -1.7);
      stool(cx + 0.35, -2.35, 0x8a1c2a, 0.52);
      k.rod('shop', [cx + 0.95, 0, -2.1], [cx + 0.95, 1.75, -2.1], 0.016, 0x22262a, 8);
      k.rod('shop', [cx + 0.95, 1.75, -2.1], [cx + 0.35, 1.95, -1.85], 0.012, 0x22262a, 8);
      k.tube('shop', cx + 0.33, 1.84, -1.84, 0.14, 0.05, 0.1, 0x22262a, 16);
      k.tube('bulb', cx + 0.33, 1.835, -1.84, 0.12, 0.12, 0.008, 0xfff4e0, 16);
      // A trolley of inks, and more along the back.
      box(cx + 0.95, 0.72, -1.55, 0.44, 0.02, 0.32, 0xb8bcbe);
      box(cx + 0.95, 0.35, -1.55, 0.44, 0.02, 0.32, 0xb8bcbe);
      for (const [lx, lz] of [[-0.2, -0.14], [0.2, 0.14], [-0.2, 0.14], [0.2, -0.14]] as const) k.rod('shop', [cx + 0.95 + lx, 0, -1.55 + lz], [cx + 0.95 + lx, 0.74, -1.55 + lz], 0.01, 0x9a9ea0, 5);
      for (const [a, b] of [[0, 4], [0.13, 4]] as const) inks(k, L, cx + 0.8, 0.74, -1.62 + a, b, a ? 3 : 0);
      const [c0, c1, cz, top] = [x0 + 0.3, x1 - 0.3, -depth + 0.25, 0.89];
      chest(k, L, c0, c1, cz, [0x8a1c22, 0x2a4a52, 0x3a3a40][lookOf(s.sign) % 3]!);
      for (let x = c0 + 0.08, i = lookOf(s.sign) % 3; x < c1 - 0.3; x += 0.6, i++) {
        if (i % 2) onTop(k, L, (i >> 1) % 3, x + 0.22, top, cz);
        else inks(k, L, x, top, cz + 0.04, 6, i);
      }
      along(1.3, (x) => {
        box(x, 0, -0.36, 0.5, 0.52, 0.36, 0x1a1218, 0.01);
        // A skull with a rose, naturally.
        skull(k, x - 0.06, 0.52, -0.36);
        for (let i = 0; i < 6; i++) k.ball('shop', x + 0.13 + Math.cos(i) * 0.03, 0.6 + (i % 3) * 0.02, -0.3 + Math.sin(i) * 0.03, 0.036, 0xb51f30, 0.8, 7);
      }, 0.3);
      person(cx + 0.35, -2.35, 0x1a1a1e, 0x2a2a30, true, 0);
      person(x1 - 0.8, -1.35, pick([0x3a3f46, 0x7a2430, 0x2f4f6a]));
      break;
    }
    case 'gifts': {
      // Step 90: everything with a crown on it: bears in bearskins, mugs, snow globes, tea towels on a line, umbrellas.
      const TAT = [0xc02a22, 0x23408a, 0xf4f2ea, 0xd8a83a];
      const crowned = !souvenirsOf(room.look);
      if (!crowned) souvenirs(k, room);
      else for (const [z, y] of [[-0.3, 0.42], [-0.68, 0.72]] as const) {
        let i = 0;
        const put = (x: number): void => {
          const n = i++;
          if (z > -0.5) (n % 3 === 0 ? bear(k, L, x, y, z, 1) : keepsake(k, L, n % 3 === 1 ? 'globe' : 'mug', x, y, z, n, 1.15));
          else if (n % 2 === 0) bear(k, L, x, y, z, 1.35);
          else keepsake(k, L, 'mug', x, y, z, n >> 1, 1.25);
        };
        along(0.5, (x) => {
          box(x, 0, z, 0.5, y, 0.38, z > -0.5 ? 0x23408a : 0xb02a24);
          put(x - 0.125);
          put(x + 0.125);
        });
      }
      // Tea towels pegged on a line, and caps of bunting over them.
      if (crowned) k.rod('shop', [x0 + 0.1, 2.42, -1.05], [x1 - 0.1, 2.42, -1.05], 0.006, 0xe8e2d0, 5);
      for (let x = x0 + 0.45, i = 0; crowned && x < x1 - 0.3; x += 0.56, i++) {
        print(k, 'towel', pictureAt(lookOf(s.sign), i), x, 2.13, -1.04, 0.46, 0.56);
        for (const q of [-0.2, 0.2]) box(x + q, 2.39, -1.04, 0.016, 0.07, 0.02, 0xc8a878);
      }
      for (const y of [0.35, 0.8, 1.25, 1.7, 2.15]) {
        box(m, y, -depth + 0.22, w - 0.4, 0.03, 0.32, 0xe8e2d0);
        // Step 618: mugs, tins, plates, buses, snow globes, sentries, two or three of each together.
        keepsakes(k, L, x0 + 0.24, x1 - 0.24, y + 0.03, -depth + 0.22, r.int(1000));
      }
      if (w > 3.4) {
        k.tube('shop', x0 + 0.6, 0, -1.7, 0.16, 0.18, 0.5, 0x2a2e30, 14, true);
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          const [ux, uz] = [x0 + 0.6 + Math.cos(a) * 0.09, -1.7 + Math.sin(a) * 0.09];
          k.tube('shop', ux, 0.12, uz, 0.02, 0.045, 0.6, TAT[i % 3]!, 8);
          k.rod('shop', [ux, 0.72, uz], [ux, 0.88, uz], 0.01, 0x2a1a12, 5);
        }
      }
      box(m + 0.6, 0, -depth + 1.25, Math.min(1.5, w - 1.6), 0.95, 0.5, 0xb02a24, 0.02);
      box(m + 0.6, 0.95, -depth + 1.25, Math.min(1.56, w - 1.5), 0.04, 0.56, 0xe8e2d0);
      if (w > 2.2) till(k, L, m + 0.95, 0.99, -depth + 1.25, 6);
      if (w > 2.2) k.fine(() => giftCounter(k, L, m + 0.6, Math.min(1.48, w - 1.62), 0, 0.95, -depth + 1.502));
      person(m + 0.6, -depth + 0.72, 0x23408a, 0x23408a);
      person(m - 0.9, -1.75, pick([0xd6c9a8, 0x2f4f6a, 0x556a4a]));
      if (w > 5) person(m - 1.7, -1.9, pick([0x8a3a2f, 0xe9e2d0]));
      break;
    }
    case 'sweets': {
      const HOT = [0xff2f7a, 0xffd21f, 0x28c9ff, 0x6ee043, 0xff7a1f, 0xb04fff, 0xffffff];
      // Tubs to the ceiling on three sides, pick-and-mix in the window, suitcases because why not.
      // (Step 569: with pictures on the cartons, and in each tub one kind of thing.)
      cartons(k, room, r);
      let tub = room.look;
      along(0.42, (x) => {
        for (const [z, y] of [[-0.285, 0.62], [-0.655, 0.95]] as const) pickAndMix(k, x, y, z, tub++ % 4, r);
      });
      sweetSteps(k, room);
      // (None before what the shop hangs up: step 460.)
      const own = hungAt(room);
      along(0.5, (x) => {
        const color = pick(HOT);
        if (own.at.some((at) => Math.abs(at - x) < own.half + 0.2)) return;
        luggage(k, x, 1.95, -0.2, color);
      });
      person(m + 0.5, -2.2, 0xff2f7a, 0xff2f7a);
      // (No throw of the dice: the hand-built street's shops share them.)
      if (depth > 3 && w > 3.4) person(m - 0.75, -2.35, 0x2f4f6a, 0, false, -0.5);
      break;
    }
    // Step 104. (Dice of their own, as the restaurants.)
    case 'pub':
      pub(k, room);
      tavern(k, room);
      break;
    case 'cakes':
      bakery(k, room);
      break;
    case 'deli': {
      // Step 717: cheeses with a wedge gone, olives, hams and salamis; the upper row stands on something. (As many throws of the dice as before.)
      const [RINDS, TOPS, REDS] = [[0xe9c24a, 0xd9a13a, 0xb5482f, 0xf2e6c0], [0xf2d06a, 0xe9e2c8, 0x8a4a2a], [0x9a3a2a, 0x7a2a22, 0xb8574a]] as const;
      along(0.46, (x) => {
        box(x, 0.0, -0.45, 0.46, 0.75, 0.7, 0xd8c49c);
        box(x, 0.75, -0.62, 0.46, 0.22, 0.36, 0xc8b288);
        for (const [z, y] of [[-0.27, 0.75], [-0.62, 0.97]] as const) {
          const [a, b] = [RINDS.indexOf(pick(RINDS) as never), TOPS.indexOf(pick(TOPS) as never)];
          cheese(k, L, a, x - 0.06, y, z, 0.135);
          if (b) bowl(k, x + 0.155, y, z + 0.07, 0.072, a + b * 2);
          else cheese(k, L, a + 2, x + 0.16, y, z + 0.03, 0.07);
        }
      });
      const red: number[] = [];
      for (let i = 0; i < 11; i++) red.push(i % 3 ? REDS.indexOf(pick(REDS) as never) : 0);
      hangings(k, x0, x1, -0.35, red);
      for (let y = 1.1, row = 0; y < 2.6; y += 0.4, row++) shelf(m, y, -depth + 0.2, w - 0.6, 0.26, 0x8a6238, (px, py, pz) => {
        const n = [0xc9a24a, 0x6a8a3a, 0xa3331f, 0xe9dcc0].indexOf(pick([0xc9a24a, 0x6a8a3a, 0xa3331f, 0xe9dcc0]));
        if (row % 2) tin(k, n + row, px, py, pz, 0.055, 0.17);
        else jam(k, L, px, py, pz, n + row);
      }, 0.22);
      box(m, 0, -2.3, w - 1.4, 1.05, 0.6, 0x5f4630, 0.02);
      counterFront(k, L, m - w / 2 + 0.72, m + w / 2 - 0.72, 0.03, 1.02, -1.997, 0x5f4630);
      till(k, L, m + 0.7, 1.05, -2.3, 4);
      cheese(k, L, 4, m - 0.6, 1.05, -2.28, 0.2);
      cheese(k, L, 1, m - 1.1, 1.05, -2.28, 0.17);
      person(m, -3.1, 0xf2efe6, 0x3f5a4a);
      person(x0 + 1, -1.6, 0x40566a);
      break;
    }
    case 'theatre': {
      // GFX-MAP, step 88: a foyer: the box office, the doors to the stalls either side of it, bills in gilt frames, a chandelier.
      let bill = pictureAt(lookOf(s.sign), Math.round(w * 3));
      damask(k, room, tone);
      boxOffice(k, room);
      const wide = Math.min(2.4, w - 1);
      box(m, 2.29, -depth + 0.14, wide + 0.08, 0.48, 0.05, GOLD, 0.01);
      print(k, 'times', 0, m, 2.53, -depth + 0.169, wide, 0.4);
      for (let x = m - 1; x <= m + 1.01 && w > 3; x += 0.2) k.ball('bulb', x, 2.8, -depth + 0.16, 0.03, 0xffd9a0, 1, 6);
      for (const a of w > 5 ? [-1, 1] : []) {
        const x = m + a * Math.min(2.1, w / 2 - 0.9);
        stallDoors(k, room, x, foyer!);
      }
      for (const [x, a] of ([[x0 + 0.03, 1], [x1 - 0.03, -1]] as const).filter((_, e) => !s.open?.[e]))
        for (let z = -0.75; z > -depth + 0.6; z -= 1.05) {
          // (Step 399: what is on, as it is printed outside.)
          box(x, 0.8, z, 0.04, 1.72, 0.79, GOLD);
          print(k, 'bill', bill++, x + a * 0.023, 1.66, z, 0.69, 1.62, (a * Math.PI) / 2);
        }
      // The carpet up to the box office, between ropes.
      box(m, 0.02, -depth / 2 + 0.135, Math.min(1.6, w - 1), 0.012, depth - 1.83, foyer?.cloth ?? 0xa8232c);
      const show = shown(k, room, showsOf(room.look)[r.int(4)]!, foyer?.cloth ?? 0xa8232c);
      if (w > 3.4) for (const a of [-1, 1]) ropes(m + a * 0.95 - (a < 0 ? Math.min(1.3, w / 2 - 1.4) : 0), m + a * 0.95 + (a > 0 ? Math.min(1.3, w / 2 - 1.4) : 0), -1.4, foyer?.cloth ?? 0x8a1c22);
      if (w > 4) chandelier(m, -1.5);
      if (w > 6) for (const x of [x0 + 0.5, x1 - 0.5]) if (show === undefined || Math.abs(x - show) > 1.1) palm(k, x, -0.55);
      person(m, -depth + 0.4, 0x8a1c22, 0x8a1c22);
      for (let i = 0; i < 4; i++) person(x0 + 1.2 + i * 1.5, -2 - r.next(), pick([0x2f4f6a, 0xd6c9a8, 0x8a3a2f, 0x3a3f46]));
      break;
    }
    case 'bank':
      bankHall(k, room);
      break;
    case 'hotel': {
      // GFX-MAP, step 88: armchairs and a lamp in the window, the desk, keys in their pigeonholes, somebody's luggage.
      // Step 727: what stands on the wall each side of the desk, and chairs with wings (`hotelLobby.ts`).
      const dw = deskWide(w);
      lobbyWall(k, room, tone);
      // (Step 577: in a shallow room, against the pigeonholes; no armchairs in the shallowest.)
      const at = (d: number): number => -depth + d - (depth < 2.7 ? 0.62 : 0);
      box(m, 0, at(1.1), dw, 1.08, 0.5, 0x5a3420, 0.02);
      box(m, 1.08, at(1.1), dw + 0.1, 0.05, 0.62, 0x2a1a12, 0.01);
      box(m, 0.1, at(1.355), dw - 0.2, 0.05, 0.012, GOLD);
      box(m, 0.95, at(1.355), dw - 0.2, 0.05, 0.012, GOLD);
      k.ball('shop', m + dw * 0.3, 1.16, at(1.15), 0.05, GOLD, 0.8, 10);
      // Pigeonholes, a key in most.
      box(m, 1.15, -depth + 0.1, dw, 1.35, 0.16, 0x4a2a1a);
      const cols = Math.max(2, Math.floor(dw / 0.24));
      for (let i = 0; i < cols; i++)
        for (let q = 0; q < 5; q++) {
          const x = m - dw / 2 + (dw * (i + 0.5)) / cols;
          box(x, 1.2 + q * 0.255, -depth + 0.185, dw / cols - 0.035, 0.21, 0.01, 0x1c100a);
          if (r.next() < 0.7) box(x, 1.24 + q * 0.255, -depth + 0.2, 0.03, 0.11, 0.02, r.next() < 0.8 ? GOLD : 0xf2efe6);
        }
      if (depth > 1.75) along(1.9, (x) => {
        const c = pick([0x7a2430, 0x2c4a3c, 0x23405a]);
        for (const a of [-1, 1]) wingChair(k, x + a * 0.56, -0.75, c, -a * 1.15);
        k.tube('shop', x, 0, -0.75, 0.16, 0.04, 0.04, 0x2a1a12, 14);
        k.tube('shop', x, 0.04, -0.75, 0.025, 0.025, 0.46, 0x2a1a12, 8);
        k.tube('shop', x, 0.5, -0.75, 0.24, 0.24, 0.03, 0x5a3420, 20);
        k.tube('shop', x, 0.53, -0.75, 0.07, 0.03, 0.2, GOLD, 12);
        k.tube('bulb', x, 0.74, -0.75, 0.16, 0.1, 0.2, 0xffe2b0, 16);
      }, 0.9);
      if (w > 4.4) {
        // A porter's trolley: a brass hoop over three cases.
        const x = x0 + 0.85;
        box(x, 0.14, -2.1, 0.95, 0.05, 0.52, 0x7a2430);
        for (const q of [-0.44, 0.44]) k.rod('shop', [x + q, 0.16, -2.1], [x + q, 1.5, -2.1], 0.02, GOLD, 8);
        k.rod('shop', [x - 0.44, 1.5, -2.1], [x + 0.44, 1.5, -2.1], 0.02, GOLD, 8);
        for (const [lx, lz] of [[-0.4, -0.2], [0.4, 0.2], [-0.4, 0.2], [0.4, -0.2]] as const) k.ball('shop', x + lx, 0.07, -2.1 + lz, 0.07, 0x22262a, 1, 8);
        for (const [y, cw, h, c] of [[0.19, 0.74, 0.3, 0x8a5a30], [0.5, 0.62, 0.26, 0x2c3f5a], [0.77, 0.46, 0.2, 0xb5482f]] as const) {
          box(x, y, -2.1, cw, h, 0.4, c, 0.03);
          box(x, y + h * 0.5, -1.892, 0.12, 0.03, 0.02, 0x2a1a12);
          for (const q of [-0.3, 0.3]) box(x + q * cw, y, -2.1, 0.035, h + 0.006, 0.408, C(c, 0.7));
        }
        palm(k, x0 + 0.4, -1.35);
      }
      if (w > 3) chandelier(m, -1.9);
      if (depth >= 2.7) person(m - 0.3, -depth + 0.6, 0x2a2420, 0x7a2430);
      if (depth > 2.2) person(m + 0.8, depth < 2.7 ? at(1.95) : depth < 3.5 ? -1.4 : -2.2, pick([0x2f4f6a, 0xd6c9a8, 0x8a3a2f]));
      break;
    }
    case 'shoes': {
      // GFX-MAP, step 88: pairs on stands in the window, one of each on lit shelves, boxes to the ceiling, a bench to try them.
      // (A shop known for one shoe still has others.)
      const hues = [...(s.stock ?? []), ...(s.stock ?? []), 0x5a3018, 0x1c1c1e, 0xe8e0d0, 0x8a2f2a];
      // Step 562: five makes, by the shop's name.
      const makes = makesOf(s.sign);
      const pair = (i: number, x: number, y: number, z: number, c: number, yaw: number): void => shoe(k, makes[i % makes.length]!, x, y, z, c, yaw);
      let up = 0;
      along(0.56, (x) => {
        const h = [0.35, 0.62, 0.48][up++ % 3]!;
        // Step 659.
        shoeStand(k, x, -0.42, h, lookOf(s.sign), up);
        const c = pick(hues);
        pair(up, x - 0.08, h, -0.42, c, 0.35);
        pair(up, x + 0.08, h, -0.4, c, 0.5);
      }, 0.24);
      const sw = w - 0.4;
      for (let y = 0.05; y < 1.05; y += 0.17) {
        for (let x = m - sw / 2 + 0.18; x < m + sw / 2 - 0.1; x += 0.36) shoeBox(k, x, y, -depth + 0.2, pick([0xd8c4a0, 0xf2efe6, 0x8a5a3c, 0xc9b088]), pick(hues));
        k.afar(() => box(m, y, -depth + 0.2, sw, 0.15, 0.2, [0xd8c4a0, 0xc9b088, 0xe4dcc8][Math.round(y / 0.17) % 3]!));
      }
      for (const y of [1.25, 1.65, 2.05, 2.45]) {
        shelf(m, y, -depth + 0.18, sw, 0.3, 0xf2ece0, (px, py, pz) => pair(Math.round(px / 0.3) + Math.round(y / 0.4), px, py, pz, pick(hues), 0.75), 0.3);
        k.box('bulb', m, y - 0.02, -depth + 0.31, sw - 0.1, 0.014, 0.014, 0xfff0d0);
      }
      // Step 625.
      if (depth >= 2.4) (trainersOnly(lookOf(s.sign)) ? sideShirts : sideBoxes)(k, room, hues);
      const bw = Math.min(1.8, w - 1.4);
      if (depth >= 2.4 && bw > 0.6) settee(k, L, m, -1.9, bw, [0x9a3a32, 0x3a6078, 0x5a7048, 0xa06a34][lookOf(s.sign) % 4]!, lookOf(s.sign));
      pair(1, m + 0.4, 0.02, -1.5, pick(hues), 0.2);
      person(m - 0.35, -1.9, pick([0x2f4f6a, 0xd6c9a8, 0x3a3f46]), 0, true, 0);
      person(m + 0.9, -2.4, 0x22262a, 0x22262a);
      break;
    }
    case 'beauty': {
      // GFX-MAP, step 88: round lit mirrors along the back, stools, lipsticks and bottles in ranks.
      const TINT = [0xc8324a, 0xe87a8a, 0x8a2f5a, 0xd89a7a, 0xe8c878, 0x2a262a];
      const PAPER = [0xe8b8b4, 0x9cc4bc, 0xc4b0dc, 0xe6cfa6];
      const n = Math.max(1, Math.floor((w - 0.4) / 1.15));
      box(m, 0.82, -depth + 0.3, w - 0.3, 0.06, 0.5, 0xf4ece4, 0.01);
      for (let i = 0; i < n; i++) {
        const x = m - (w - 0.4) / 2 + ((w - 0.4) * (i + 0.5)) / n;
        // Step 658: its arch, lamp, shelf and dressing table.
        const each = (w - 0.4) / n;
        mirrorArch(k, x, -depth, each, PAPER[lookOf(s.sign) % PAPER.length]!);
        overMirror(k, x, -depth, each, (px, py, pz, q) => flacon(k, i * 3 + q + 21, px, py, pz, TINT[(i + q * 2) % TINT.length]!, q === 1 ? 0.25 : 0.19));
        vanity(k, L, x, -depth, each - 0.04, lookOf(s.sign) + i);
        // (Step 563: a disc, as a lean tube has eleven sides.)
        k.add('bulb', new THREE.CircleGeometry(0.42, 30).translate(x, 1.66, -depth + 0.09), 0xfff0dc);
        printRound(k, 'glass', i, x, 1.66, -depth + 0.094, 0.36);
        for (let q = -3; q <= 3; q++) {
          const h = 0.06 + r.next() * 0.12;
          // (Step 573: bottles, and lipsticks, one can tell apart.)
          if (q % 2) lipstick(k, x + q * 0.11, 0.88, -depth + 0.24, pick(TINT));
          else flacon(k, i + q + 8, x + q * 0.11, 0.88, -depth + 0.24, pick(TINT), h + 0.05);
        }
        powderStool(k, x, -depth + 0.95);
        if (i % 2 === 0) person(x, -depth + 0.95, pick([0xe9e2d0, 0x8a3a2f, 0x2f4f6a]), 0, true, Math.PI);
      }
      along(0.7, (x) => {
        // Steps of glossy boxes with a rank on each.
        for (const [y, z, d] of [[0, -0.35, 0.3], [0, -0.65, 0.3]] as const) {
          const h = y + (z < -0.5 ? 0.72 : 0.46);
          lacquerStep(k, L, x, z, 0.6, h, d, PAPER[(lookOf(s.sign) + 1) % PAPER.length]!);
          for (let q = -2; q <= 2; q++) {
            const c = pick(TINT);
            if ((q + 2) % 2) {
              lipstick(k, x + q * 0.11, h, z + 0.02, c);
            } else if (q === 0 && z > -0.5) palette(k, x, h, z + 0.05, TINT);
            else flacon(k, Math.round(x * 3) + q + 60, x + q * 0.11, h, z, c, 0.17);
          }
        }
      }, 0.32);
      person(m + 0.4, -1.5, 0x1a181c, 0x1a181c);
      break;
    }
    case 'foodhall': {
      // GFX-MAP, step 85: fruit in heaps along the glass, cheeses on a marble counter, a wall of tea, hampers either side.
      // Step 609: fruit, cheese and jam one can tell apart; tins and packets as a grocer has them.
      along(0.64, (x) => {
        box(x, 0, -0.5, 0.6, 0.56, 0.62, 0x6f5638, 0.01);
        heap(k, L, r.int(6), x, 0.56, -0.47, 0.54, 0.4);
        box(x, 0.4, -0.184, 0.2, 0.12, 0.008, 0x1c2022);
        k.fine(() => { for (const [u, y, l] of [[-0.02, 0.485, 0.11], [0.03, 0.445, 0.05], [-0.045, 0.445, 0.04]] as const) box(x + u, y, -0.179, l, 0.013, 0.001, 0xf0ece0); });
      }, 0.3);
      for (let y = 0.5, row = lookOf(s.sign) % 3; y < 2.7; y += 0.36, row++) {
        let n = r.int(90);
        const kind = row % 3;
        shelf(m, y, -depth + 0.2, w - 0.6, 0.26, 0x5a6450, (px, py, pz) => {
          n++;
          if (kind === 0) for (const e of [-1, 1]) jam(k, L, px + e * 0.066, py, pz + 0.02, Math.floor(n / 2));
          else if (kind === 1) for (const e of [-1, 1]) tin(k, Math.floor(n / 2) * 5, px + e * 0.063, py, pz + 0.02, 0.055, 0.15);
          else packets(k, L, n * 7, px - 0.09, py, pz, 0.18, 0.22 + (n % 3) * 0.025, 0.12, 1, 0.18);
        }, kind === 2 ? 0.21 : 0.27);
      }
      const cw = w - 1.8;
      box(m, 0, -2.25, cw, 0.92, 0.62, 0x4a5c44, 0.02);
      box(m, 0.92, -2.25, cw + 0.08, 0.05, 0.7, 0xf2efe8, 0.01);
      for (let x = m - cw / 2 + 0.25; x < m + cw / 2 - 0.15; x += 0.42) {
        cheese(k, L, r.int(5), x, 0.97, -2.25, 0.14 + r.next() * 0.045);
      }
      for (const [x, a] of [[x0 + 0.36, 1], [x1 - 0.36, -1]] as const)
        for (const [z, n] of [[-1.25, 3], [-1.85, 2]] as const)
          for (let i = 0; i < n; i++) {
            box(x, i * 0.36, z, 0.52, 0.3, 0.42, 0xb48a52, 0.03);
            box(x, i * 0.36 + 0.29, z, 0.55, 0.05, 0.45, 0x9a7340, 0.02);
            box(x + a * 0.265, i * 0.36 + 0.14, z, 0.01, 0.1, 0.07, 0x4a2f1c);
          }
      person(m + 0.4, -depth + 0.75, 0xf4f0e4, 0x3f5a4a);
      person(m - 0.9, -1.55, pick([0x2f4f6a, 0x8a3a2f, 0xd6c9a8]));
      break;
    }
    case 'counters': {
      // GFX-MAP, step 85: the ground floor of a department store: scent on lit counters, handbags and hat boxes in the window.
      const SCENT = [0xf0c8a0, 0xe8a0a8, 0xb8d0c0, 0xf2dc90, 0xc0b0d8];
      const BOXES = [0x2c4a3c, 0xf0e6d0, 0xc87a80, 0x23304a, 0xd6b060];
      let turn = 0;
      // Step 413: one window in five like that; the rest have a scene in them.
      const scene = depth >= 1.6 ? r.int(SCENES + 1) : SCENES;
      if (scene < SCENES) showWindow(k, room, scene, r);
      else along(0.95, (x) => {
        const h = turn % 2 ? 0.5 : 0.78;
        plinth(k, L, x, -0.45, 0.5, 0.42, h, 0xf4ede0);
        box(x, h, -0.45, 0.56, 0.03, 0.48, GOLD);
        if (turn++ % 2) {
          // Hat boxes, tied.
          for (const [i, R] of [0.21, 0.18, 0.14].entries()) {
            const c = pick(BOXES);
            const y = h + 0.03 + i * 0.2;
            k.tube('shop', x, y, -0.45, R, R, 0.15, c, 20);
            k.tube('shop', x, y + 0.14, -0.45, R + 0.012, R + 0.012, 0.045, C(c, 0.8), 20);
            box(x, y, -0.45 + R + 0.002, 0.03, 0.19, 0.012, GOLD);
          }
        } else {
          // A handbag, its flap, clasp and handle.
          const c = pick([0x7a2430, 0x2c2a2c, 0xb5763a, 0x2c4a3c]);
          box(x, h + 0.03, -0.45, 0.34, 0.24, 0.13, c, 0.03);
          box(x, h + 0.14, -0.379, 0.33, 0.13, 0.015, C(c, 0.8), 0.01);
          box(x, h + 0.13, -0.366, 0.04, 0.03, 0.012, GOLD);
          k.add('shop', new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI).translate(x, h + 0.27, -0.45), C(c, 0.8));
        }
      }, 0.32);
      for (const z of depth > 3.2 ? [-1.75, -2.75] : [-1.75]) {
        const cw = w - 1.6;
        // Step 643: with a lit case in its front, where it is seen.
        if (z > -2) vitrine(k, L, m - cw / 2, m + cw / 2, z, room.look ^ Math.round(w * 977));
        else box(m, 0, z, cw, 0.78, 0.5, 0xf4ede0);
        if (cw > 0.2) k.box('bulb', m, 0.79, z, cw - 0.06, 0.03, 0.46, 0xfff0d0);
        box(m, 0.83, z, cw + 0.04, 0.03, 0.54, GOLD);
        for (let x = m - cw / 2 + 0.14; x < m + cw / 2 - 0.08; x += 0.17) {
          const h = 0.08 + r.next() * 0.1;
          // (Step 573. Three of a kind together, as they are sold.)
          // (Step 643: fewer on the one behind, half hidden by the first.)
          const [at, c] = [z + (r.next() - 0.5) * 0.24, pick(SCENT)];
          if (z > -2 || Math.round((x - m) / 0.17) % 2) flacon(k, Math.floor((x - x0) / 0.51) + (z < -2 ? 2 : 0), x, 0.86, at, c, h + 0.045);
        }
      }
      // Columns with gilt heads, and gift boxes to the ceiling behind.
      for (const x of w > 4.5 ? [x0 + 0.42, x1 - 0.42] : []) {
        k.tube('shop', x, 0, -2.25, 0.2, 0.2, 0.14, 0xd8ccb4, 20);
        k.tube('shop', x, 0.14, -2.25, 0.15, 0.135, 2.6, 0xf4ede0, 20);
        k.tube('shop', x, 2.74, -2.25, 0.15, 0.25, 0.2, GOLD, 20);
      }
      department(k, room, r.int(DEPARTMENTS.length), r);
      // One light worth looking at.
      if (w > 3) chandelier(m, -1.7);
      person(m + 0.6, -2.25, 0x1c1c20, 0x1c1c20);
      person(m - 0.8, -1.25, pick([0x2f4f6a, 0x8a3a2f, 0xd6c9a8]));
      break;
    }
    case 'restaurant': {
      // Step 103. (Its own dice, by its name and size: the hand-built street's shops share one stream.)
      dining(k, room, new Rng(room.look ^ Math.round(w * 977)));
      break;
    }
    case 'bar':
      nightBar(k, room);
      barFloor(k, room);
      break;
    case 'barber':
      barberShop(k, room);
      break;
    case 'pearl':
      pearlParlour(k, room);
      person(m + 0.4, -2.8, 0xf29ab8, 0xffffff);
      person(x0 + 0.8, -1.3, 0x3a3f46);
      break;
    // Step 105. (Dice of their own, as the restaurants.)
    case 'shelves':
      cornerShop(k, room);
      break;
    case 'rails':
      clothesShop(k, room, s.stock?.length ? s.stock : [0x8a3a2f, 0x2f4a66, 0xc2a04e, 0x3f5a3a]);
      break;
    case 'bikes':
      cycleShop(k, room);
      break;
    case 'guitars':
      guitarShop(k, room);
      break;
    case 'gallery':
      galleryRoom(k, room);
      break;
    case 'florist':
      flowerShop(k, room);
      break;
    case 'screens':
      menders(k, room, s.stock ?? []);
      break;
    case 'toys':
      toyShop(k, room);
      break;
    case 'jewels':
      jeweller(k, room);
      break;
    case 'bottles':
      chemist(k, room);
      break;
    case 'books': {
      // GFX-MAP, step 33: dark shelves of spines to the ceiling, tables of piled books in the window, a ladder.
      // (Step 553: real ones.)
      bookcase(k, room);
      bookTable(k, room);
      let title = pictureAt(lookOf(s.sign), 0);
      along(1.5, (x) => {
        box(x, 0, -0.55, 1.15, 0.72, 0.6, 0x5a3c26, 0.01);
        // Step 404: the new ones stand up at the front, a little back on their heels.
        for (let i = 0; i < 5; i++) k.move(x - 0.45 + i * 0.225, 0.72, -0.31, () => {
          box(0, 0, -0.014, 0.176, 0.26, 0.022, 0xf0e8d8);
          print(k, 'cover', (title += 5), 0, 0.13, 0, 0.176, 0.26);
        }, 0, -0.2);
        // Step 686: piles of them, two of the five with their heads to the street. (The dice as they fell for the blocks there were.)
        for (let i = 0; i < 5; i++) {
          const n = 1 + r.int(4);
          for (let j = 0; j < n; j++) { r.next(); r.next(); pick(CLOTH); }
          const turned = i % 2 === 1;
          bookPile(k, L, x + [-0.44, -0.225, 0, 0.225, 0.44][i]!, 0.72, -0.56, n + 2 + (i % 2), turned, Math.round(x * 40) + i * 3 + (room.look % 89));
        }
      }, 0.75);
      k.fine(() => {
        for (const e of [-0.2, 0.2]) k.rod('shop', [x0 + 1.1 + e, 0.02, -depth + 0.9], [x0 + 1.1 + e, 2.6, -depth + 0.34], 0.018, 0x8a6a44);
        for (let i = 1; i < 7; i++) k.rod('shop', [x0 + 0.9, i * 0.36, -depth + 0.9 - i * 0.078], [x0 + 1.3, i * 0.36, -depth + 0.9 - i * 0.078], 0.014, 0x8a6a44);
      });
      person(m + 0.8, -depth + 1.0, 0x5a3c26, 0x5a3c26);
      break;
    }
    case 'wash':
      launderette(k, room);
      break;
    case 'glasses':
      optician(k, room);
      break;
    case 'vape': {
      // A dark room lit by its own stock: glowing cases of small bright boxes, a counter with a lit edge.
      const neon = [0x3affc8, 0xff3ad0, 0x7a5cff, 0xfff03a, 0x3ac8ff];
      for (let y = 0.5; y < 2.5; y += 0.5) {
        k.box('bulb', m, y - 0.02, -depth + 0.14, w - 0.5, 0.015, 0.2, pick(neon));
        box(m, y, -depth + 0.16, w - 0.5, 0.03, 0.2, 0x202028);
        // Step 613: pens, bottles and boxes, a shelf of each.
        vapours(k, L, Math.round(y * 2) + lookOf(s.sign), x0 + 0.28, x1 - 0.28, y + 0.03, -depth + 0.16, r.int(1000));
      }
      // Step 716.
      vapeBar(k, L, m, -depth + 1.0, Math.min(4, w - 1.4), neon[1]!, neon[0]!);
      along(1.1, (x) => {
        litStand(k, x, -0.4, pick(neon));
        pens(k, L, x, 0.901, -0.4, r.int(8));
      }, 0.55);
      person(m + 0.4, -depth + 0.55, 0x18181a, 0x18181a);
      break;
    }
    case 'piles':
      bargains(k, room);
      break;
    case 'demo':
      gadgetShop(k, room);
      break;
    case 'boarded':
      emptyShop(k, room);
      break;
    case 'none':
      box(m, 0, -depth / 2, w * 0.6, 0.02, 1, 0x2a2622);
      break;
    case 'records': {
      // (Step 691: `recordShop.ts`; the dice as they fell for the three rows of bins there were.)
      const cols: number[] = [];
      for (let row = 0; row < 3; row++) along(0.72, () => {
        for (let i = 0; i < RECORDS.held; i++) cols.push(pick(VINYL));
      });
      recordShop(k, room, lookOf(s.sign), cols);
      person(m, serves(room) ?? -1.4, 0x22262a, 0x22262a);
      person(x0 + 0.9, -1.2, 0x6a4a2f);
      break;
    }
  }  cornerSet(k, room, s.goods);
  };
  // Step 40: nor does anything go through a side wall, however narrow the shop (a shop that keeps a corner is open to its end).
  k.within(depth < GFX.room.depth ? -depth : -Infinity, depth < GFX.room.depth ? 0 : Infinity, fill, f0, f1);
}

/** A sign that stands out from the wall on a bracket. */
export function hanging(k: Kit, x: number, y: number, face: string, w: number, h: number, shape: 'box' | 'board' | 'round' = 'board', lampColor = 0): void {
  k.rod('iron', [x, y + h + 0.12, 0], [x, y + h + 0.12, w + 0.35], 0.018, 0x17181a);
  k.rod('iron', [x, y + h + 0.5, 0], [x, y + h + 0.12, w * 0.8], 0.012, 0x17181a);
  for (let i = 0; i < 2; i++) k.add('iron', new THREE.TorusGeometry(0.09, 0.01, 6, 18).rotateY(Math.PI / 2).translate(x, y + h + 0.24, 0.16 + i * 0.22), 0x17181a);
  k.move(x, y, 0.22 + w / 2, () => {
    for (const z of [-w * 0.35, w * 0.35]) k.rod('iron', [0, h, z], [0, h + 0.12, z], 0.008, 0x17181a, 6);
    const t = shape === 'box' ? 0.16 : 0.05;
    if (shape === 'round') {
      k.add('paint', new THREE.CylinderGeometry(w / 2, w / 2, 0.06, 40).rotateZ(Math.PI / 2).translate(0, h / 2, 0), 0x17181a);
      for (const s of [-1, 1]) k.add(face, new THREE.CircleGeometry(w / 2 - 0.02, 40).rotateY((s * Math.PI) / 2).translate(s * 0.032, h / 2, 0));
    } else {
      k.box('paint', 0, 0, 0, t, h, w, 0x17181a, 0.012);
      for (const s of [-1, 1]) k.add(face, new THREE.PlaneGeometry(w - 0.04, h - 0.04).rotateY((s * Math.PI) / 2).translate(s * (t / 2 + 0.002), h / 2, 0));
    }
    if (lampColor) for (const s of [-1, 1]) k.box('lamp', s * 0.1, h + 0.02, 0, 0.05, 0.03, w * 0.6, lampColor);
  });
}

/** A flag on a raked pole, hanging in folds. */
export function flag(k: Kit, x: number, y: number, face: string, w = 1.5, h = 0.95): void {
  const a = 0.72;
  const tip: [number, number, number] = [x, y + Math.sin(a) * 2, Math.cos(a) * 2];
  k.rod('iron', [x, y, 0], tip, 0.022, 0xe9e4d6, 12);
  k.ball('brass', tip[0], tip[1], tip[2], 0.05, 0xd6b060);
  k.box('iron', x, y - 0.1, 0.02, 0.12, 0.2, 0.06, 0x17181a, 0.02);
  const n = 26;
  const rows = 14;
  const at = (i: number, j: number): [number, number, number] => {
    const u = i / n;
    const v = j / rows;
    const along = 1.95 - v * h * 1.15;
    const sag = u * u * 0.25;
    const fold = Math.sin(u * 13 + v * 2) * 0.09 * u + Math.sin(u * 5 + v * 4) * 0.06 * u;
    // Hangs from the pole, across the street and down.
    return [x + fold, y + Math.sin(a) * along - u * w * 0.82 - sag * 0.3, Math.cos(a) * along + u * w * 0.12];
  };
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < rows; j++)
      for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        pos.push(...at(i + p, j + q));
        uv.push((i + p) / n, 1 - (j + q) / rows);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  k.add(face, g);
}

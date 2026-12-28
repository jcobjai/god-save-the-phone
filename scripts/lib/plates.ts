/**
 * Optional stills for shopfronts (SHOPFRONTS_IP.md section 6): art/shopfronts/<slug>/window.png is the room behind that kind of
 * shop's window, fascia.png that name's board. No file, no change: the painted one is used. Every plate must be generated or painted:
 * no photographs of real streets, no real names or logos.
 */
import { existsSync, readFileSync } from 'node:fs';
import type { ShopTypeId } from '../../src/map/shops';
import { decodePng } from './png';

type C = readonly [number, number, number];
type Px = (x: number, y: number, c: C, glow: number) => void;

/** Folder to (kind, name on the board). Kinds with two heroes take their window from the first that has one. */
export const PLATE_SLOTS: Readonly<Record<string, { type: ShopTypeId; name: string }>> = {
  'hart-and-crown': { type: 'department', name: 'HART & CROWN' }, 'percy-and-mabel': { type: 'foodhall', name: 'PERCY & MABEL' }, 'the-great-pile': { type: 'value', name: 'THE GREAT PILE' },
  'plain-cloth': { type: 'basics', name: 'PLAIN CLOTH' }, 'fleet-sport': { type: 'sport', name: 'FLEET SPORT' }, clearroom: { type: 'tech', name: 'CLEARROOM' },
  'pixel-and-plug': { type: 'phones', name: 'PIXEL & PLUG' }, 'tin-soldier': { type: 'toys', name: 'TIN SOLDIER' }, 'crown-chemist': { type: 'chemist', name: 'CROWN CHEMIST' },
  'lantern-books': { type: 'books', name: 'LANTERN BOOKS' }, 'hall-and-filter': { type: 'coffee', name: 'HALL & FILTER' }, 'desk-lunch': { type: 'lunch', name: 'DESK LUNCH' },
  'wun-ton-palace': { type: 'chinese', name: 'WUN TON PALACE' }, 'flour-moon': { type: 'moon', name: 'FLOUR MOON' }, 'blue-door-records': { type: 'records', name: 'BLUE DOOR RECORDS' },
  'kingly-cut': { type: 'boutique', name: 'KINGLY CUT' }, 'soho-sole': { type: 'boutique', name: 'SOHO SOLE' }, 'lantern-beauty': { type: 'beauty', name: 'LANTERN BEAUTY' },
  'bright-and-sons': { type: 'jeweller', name: 'BRIGHT & SONS' }, 'the-crooked-crown': { type: 'pub', name: 'THE CROOKED CROWN' }, 'the-curtain': { type: 'adult', name: 'THE CURTAIN' },
  'cloud-and-crown': { type: 'vape', name: 'CLOUD & CROWN' }, 'sugar-splinters': { type: 'sweets', name: 'SUGAR SPLINTERS' }, 'cracked-glass-and-co': { type: 'repair', name: 'CRACKED GLASS & CO.' },
  'oxley-market': { type: 'corner', name: 'OXLEY MARKET' }, 'first-fairly': { type: 'bank', name: 'FIRST FAIRLY' },
};
export const PLATE_DIR = 'art/shopfronts';
export const PLATE_KINDS = ['fascia', 'window', 'awning', 'interior'] as const;

/** Half a painter's unit: one stored texel. */
const STEP = 0.5;
/** Grade: the palette's muted, slightly warm daylight, so a still sits with the painted tiles. */
const SATURATION = 0.72;
const CONTRAST = 0.82;
const LEVEL = 92;
const GLOW = 0.6;

export function gradePixel(c: C): C {
  const lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  return c.map((v, k) => Math.max(0, Math.min(255, (lum + (v - lum) * SATURATION - 128) * CONTRAST + LEVEL + (k === 0 ? 5 : k === 2 ? -5 : 0)))) as unknown as C;
}

/** Cropped to w:h from the middle, box-filtered and graded. */
function stamp(file: string, w: number, h: number, px: Px): boolean {
  if (!existsSync(file)) return false;
  const { width, height, rgb } = decodePng(readFileSync(file));
  const scale = Math.min(width / w, height / h);
  const ox = (width - w * scale) / 2;
  const oy = (height - h * scale) / 2;
  for (let y = 0; y < h; y += STEP)
    for (let x = 0; x < w; x += STEP) {
      const sum = [0, 0, 0];
      let n = 0;
      const [y0, x0] = [Math.floor(oy + y * scale), Math.floor(ox + x * scale)];
      for (let sy = y0; sy < Math.max(y0 + 1, oy + (y + STEP) * scale) && sy < height; sy++)
        for (let sx = x0; sx < Math.max(x0 + 1, ox + (x + STEP) * scale) && sx < width; sx++, n++) for (let k = 0; k < 3; k++) sum[k]! += rgb[(sy * width + sx) * 3 + k]!;
      px(x, y, gradePixel([sum[0]! / n, sum[1]! / n, sum[2]! / n]), GLOW);
    }
  return true;
}

/** Paint a kind's window if somebody has supplied one. */
export function shopPlate(id: ShopTypeId, px: Px, dir = PLATE_DIR): boolean {
  return Object.keys(PLATE_SLOTS).some((slug) => PLATE_SLOTS[slug]!.type === id && stamp(`${dir}/${slug}/window.png`, 128, 64, px));
}

/** Paint a name's board if somebody has supplied one. */
export function boardPlate(name: string, px: Px, dir = PLATE_DIR): boolean {
  return Object.keys(PLATE_SLOTS).some((slug) => PLATE_SLOTS[slug]!.name === name && stamp(`${dir}/${slug}/fascia.png`, 128, 32, px));
}

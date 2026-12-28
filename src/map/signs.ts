/**
 * GFX-MAP, step 247: how each invented name is lettered, and in what colours. Leo, 22 December: the signs were nearly all in one
 * typeface; look at the real streets and take their kinds of letters and their colours, never a name. So: photographs of Old
 * Compton Street, Neal Street, Berwick Street, Carnaby Street and Chinatown (Wikimedia Commons), for what stands next to what:
 * gilt romans on dark green, a round script on navy, wide-set small capitals on black, fat lower case on white, slab letters,
 * condensed ones, lit ones. No pairing here is any one real shop's. Step 266: the letters are outlines (`lettering.ts`), the same on
 * every machine: after a change of a name, its face or a face's casing, track, font, weight or heaviness, run `npm run letter-signs`. The picture from far off (`scripts/lib/atlas.ts`) and the rebuilt front near by both read this, so that nothing
 * changes colour as it comes near.
 */
export type Casing = 'caps' | 'title' | 'lower';
/**
 * `font`: the open-licence typeface (SIL OFL, ATTRIBUTION.md) the outlines are made from, and `weight` how heavy: neither the game nor
 * the repository has the file. `size`: the most, on a board 128 high; `track`: space put between letters, in ems; `feet`: it has
 * serifs; `heavy`: how much is put on all round (ems), where the typeface is too thin to read from the road. The names of the faces are those of the kinds of letter they were first picked as.
 */
export interface Face {
  font: string;
  weight: number;
  casing: Casing;
  size: number;
  track: number;
  feet: boolean;
  heavy: number;
}
const face = (font: string, weight: number, casing: Casing, size: number, track: number, feet: 0 | 1, heavy = 0): Face => ({ font, weight, casing, size, track, feet: feet === 1, heavy });

export const FACES = {
  gill: face('Cabin[wdth,wght].ttf', 700, 'caps', 92, 0.02, 0),
  gillLight: face('Cabin[wdth,wght].ttf', 400, 'caps', 66, 0.22, 0),
  futura: face('Jost[wght].ttf', 700, 'caps', 91, 0.04, 0),
  futuraLow: face('Jost[wght].ttf', 500, 'lower', 97, 0, 0),
  avenir: face('NunitoSans[YTLC,opsz,wdth,wght].ttf', 800, 'lower', 92, -0.02, 0),
  avenirThin: face('NunitoSans[YTLC,opsz,wdth,wght].ttf', 500, 'caps', 54, 0.42, 0),
  helv: face('Arimo[wght].ttf', 700, 'title', 88, -0.03, 0),
  helvCaps: face('Arimo[wght].ttf', 700, 'caps', 80, 0, 0),
  narrow: face('BarlowCondensed-ExtraBold.ttf', 800, 'caps', 108, 0.03, 0),
  din: face('BebasNeue-Regular.ttf', 400, 'caps', 112, 0.05, 0),
  impact: face('Anton-Regular.ttf', 400, 'caps', 93, 0.03, 0),
  black: face('ArchivoBlack-Regular.ttf', 400, 'title', 80, -0.03, 0),
  round: face('Fredoka[wdth,wght].ttf', 700, 'title', 98, 0, 0),
  roundLow: face('Fredoka[wdth,wght].ttf', 600, 'lower', 106, 0, 0),
  optima: face('Marcellus-Regular.ttf', 400, 'title', 92, 0.02, 0, 0.018),
  seravek: face('AlegreyaSans-Medium.ttf', 500, 'caps', 72, 0.14, 0, 0.012),
  inline: face('FascinateInline-Regular.ttf', 400, 'caps', 92, 0.04, 0),
  copper: face('Cinzel[wght].ttf', 700, 'caps', 64, 0.05, 1, 0.01),
  didot: face('PlayfairDisplay[wght].ttf', 700, 'caps', 88, 0.05, 1),
  didotLow: face('OldStandard-Regular.ttf', 400, 'title', 96, 0, 1),
  bodoni: face('BodoniModa[opsz,wght].ttf', 700, 'caps', 88, 0.02, 1, 0.006),
  caslon: face('LibreCaslonText[wght].ttf', 400, 'title', 88, 0.01, 1),
  basker: face('LibreBaskerville[wght].ttf', 700, 'caps', 77, 0.06, 1, 0.008),
  baskerIt: face('LibreBaskerville-Italic[wght].ttf', 600, 'title', 84, 0, 1),
  hoefler: face('Vollkorn[wght].ttf', 900, 'title', 94, 0, 1),
  cochin: face('SortsMillGoudy-Regular.ttf', 400, 'caps', 81, 0.1, 1, 0.018),
  palat: face('Alegreya[wght].ttf', 700, 'caps', 84, 0.04, 1),
  georgiaIt: face('Gelasio-Italic[wght].ttf', 700, 'title', 88, 0, 1),
  rock: face('Rokkitt[wght].ttf', 700, 'caps', 106, 0.02, 1),
  claren: face('Besley[wght].ttf', 800, 'caps', 76, 0, 1),
  typew: face('Cutive-Regular.ttf', 400, 'title', 77, 0, 1, 0.024),
  iowan: face('Lora[wght].ttf', 700, 'caps', 82, 0.1, 1),
  snell: face('PinyonScript-Regular.ttf', 400, 'title', 123, 0, 0, 0.013),
  brush: face('KaushanScript-Regular.ttf', 400, 'title', 95, 0, 0),
  painter: face('Damion-Regular.ttf', 400, 'title', 118, 0.01, 0),
  savoye: face('Allura-Regular.ttf', 400, 'title', 107, 0.01, 0, 0.006),
  marker: face('CaveatBrush-Regular.ttf', 400, 'caps', 120, 0.02, 0),
  note: face('PatrickHand-Regular.ttf', 400, 'lower', 114, 0, 0),
  chalk: face('FrederickatheGreat-Regular.ttf', 400, 'title', 76, 0, 0, 0.014),
  luminari: face('Almendra-Bold.ttf', 700, 'title', 118, 0.02, 1),
  mono: face('JetBrainsMono[wght].ttf', 700, 'lower', 78, -0.04, 0),
} as const satisfies Record<string, Face>;
export type FaceId = keyof typeof FACES;

/** What the painter did with the letters: a dark shade behind, a block of colour (`under`) behind, gold leaf, a thin line round the board, or lit from within. */
export type Finish = 'plain' | 'shade' | 'block' | 'gilt' | 'rule' | 'lit';
export interface Sign {
  face: FaceId;
  board: number;
  ink: number;
  finish: Finish;
  under?: number;
}
const s = (face: FaceId, board: number, ink: number, finish: Finish = 'plain', under?: number): Sign => (under === undefined ? { face, board, ink, finish } : { face, board, ink, finish, under });

export const SIGNS: Readonly<Record<string, Sign>> = {
  // restaurant
  'THE GILDED FORK': s('cochin', 0x231a16, 0xe4bd62, 'gilt'),
  'SAFFRON STAIRS': s('didotLow', 0xa8560e, 0xfff1d2),
  'OLIVE & EMBER': s('seravek', 0x3d4630, 0xf0e6c8),
  'SMALL PLATES': s('avenirThin', 0xf1ece0, 0x1d1c1a),
  'THE LATE TABLE': s('baskerIt', 0x17233c, 0xf2e9d4),
  'LA SCALETTA': s('snell', 0x7e1c20, 0xfff4dc, 'shade'),
  // chinese
  'WUN TON PALACE': s('claren', 0xa81e18, 0xffd24a, 'shade'),
  'JADE TEAPOT': s('optima', 0x12503f, 0xf4e3b0, 'rule'),
  'LUCKY LANTERN': s('painter', 0x1c1512, 0xff5a34, 'lit'),
  // pub
  'THE CROOKED CROWN': s('bodoni', 0x10281f, 0xe2b84a, 'gilt'),
  'THE SLEEPY DUKE': s('hoefler', 0x1c2342, 0xe9c566, 'gilt'),
  'THE THREE PIGEONS': s('copper', 0x3a1216, 0xe8c878, 'gilt'),
  'THE WET WHISTLE': s('luminari', 0x0f3238, 0xf0dcae, 'shade'),
  'THE FORMER PUB': s('iowan', 0x15130f, 0xdcb45c),
  'THE DRY DOCK': s('rock', 0x1c3d58, 0xf4efdf, 'block', 0x0c1c2a),
  // cafe
  'GRIND & BEAR IT': s('typew', 0x2b2420, 0xf3e3c0),
  'THE DAILY CRUMB': s('georgiaIt', 0xefe3c8, 0x7a2a1c, 'rule'),
  'FLAT OUT': s('futura', 0xf2c22e, 0x1a1a1a),
  'LAPTOPS TOLERATED': s('roundLow', 0x1f5a50, 0xfff3da),
  'SLOW DRIP': s('gillLight', 0x2a3036, 0xe8e4da),
  // clothes
  'THE SAME JUMPER': s('gillLight', 0x1d2025, 0xeee8da),
  THREADBARE: s('typew', 0xe8e0cf, 0x2a2622),
  'COAT CHECK': s('narrow', 0xb8392c, 0xfff4e6),
  'MODERN TAILS': s('didot', 0xf3f0e8, 0x151517),
  'HEM & HAW': s('savoye', 0xf0c8c4, 0x5a1c30),
  BLOK: s('black', 0xf5f5f2, 0x111113),
  // shoes
  'SOLE TRADER': s('claren', 0x54231f, 0xf1e3c8, 'shade'),
  'HEEL & TOE': s('bodoni', 0xefe6d6, 0xa3222a),
  'STEP LIVELY': s('brush', 0x1b6a78, 0xfff7e4, 'shade'),
  // books
  'LANTERN BOOKS': s('caslon', 0x1d3a2e, 0xe8d9a6, 'rule'),
  'FOXED PAGES': s('palat', 0xb04a24, 0xfbeed2),
  'THE LAST CHAPTER': s('typew', 0xefe7d2, 0x2a211a, 'rule'),
  'PAPER & INK': s('basker', 0x1f2f57, 0xf2ead6),
  // records
  'BLUE DOOR RECORDS': s('futura', 0x17407e, 0xffd04a),
  'WARDOUR WAVES': s('inline', 0xf0782a, 0x24150e),
  'B-SIDE': s('helvCaps', 0xece7dc, 0xc62a22),
  'REEL HOUSE': s('marker', 0x171719, 0xf2efe6),
  // guitars
  'SIX STRINGS': s('claren', 0x1a1512, 0xe8a23a, 'shade'),
  'FRET & FURY': s('impact', 0x7a1717, 0xffe6b0, 'block', 0x2a0808),
  'THE AMP ROOM': s('inline', 0x15161a, 0xf4efe4, 'lit'),
  // barber
  'SHARP PRACTICE': s('rock', 0xf0ece0, 0xa8221e, 'rule'),
  'SHORT BACK': s('painter', 0x1c3a63, 0xfbf4e2, 'shade'),
  'FADE AWAY': s('din', 0x17181a, 0xf3f1ea),
  // chicken
  'CLUCK YEAH': s('black', 0xe8a61c, 0x7a1410),
  'FRY SOCIETY': s('impact', 0x1d1d1f, 0xffcf3a, 'lit'),
  'THE HOT BOX': s('round', 0xb3231a, 0xfff2c8, 'block', 0x5a0c08),
  // gifts
  'CROWN & TAT': s('copper', 0x23408a, 0xffffff, 'shade'),
  'MADE ELSEWHERE': s('baskerIt', 0x0f6b63, 0xfff6de),
  'BY NO APPOINTMENT': s('didot', 0x5a1420, 0xe9cf8a, 'gilt'),
  // jeweller
  'BRIGHT & SONS': s('didot', 0x16211f, 0xe9cf8a, 'gilt'),
  'THE APOLOGY': s('savoye', 0x2a1a38, 0xe6d6a6),
  'GILT & CO.': s('basker', 0xe9e2d2, 0x7a5a1a, 'rule'),
  // gallery
  'BLANK WALL GALLERY': s('helv', 0xf2f0ea, 0x26262a),
  'MONEY, FRAMED': s('didotLow', 0x2c2e32, 0xf0ede4),
  'FRAME OF MIND': s('avenirThin', 0xd9d4c8, 0x2a2a2c),
  // florist
  'STEM SELL': s('note', 0x3a5a44, 0xf9ebee),
  BLOOMSDAY: s('snell', 0xf3d9de, 0x3c5a3a),
  'PETAL PUSHER': s('cochin', 0x6a2848, 0xf8dfe6),
  // tailor
  TAILOR: s('basker', 0x14201c, 0xcfae62, 'gilt'),
  'INSEAM & SON': s('copper', 0x2a2d3c, 0xe6dcc6, 'rule'),
  'CUT & DRIED': s('typew', 0xe6dfcf, 0x2c2a30),
  // bakery
  'CRUMB OF COMFORT': s('brush', 0xd8a7a0, 0x4a2420),
  'FLOUR POWER': s('roundLow', 0xf5e9cf, 0xb3471f),
  'THE PROVING ROOM': s('gill', 0x39505e, 0xf7ecd6),
  // corner
  'MILK, FOUR POUNDS': s('helvCaps', 0x1f7a3e, 0xffffff),
  'OXLEY MARKET': s('narrow', 0xf3c623, 0x1b3a6a),
  'LATE & LATER': s('round', 0x22265e, 0xff9a3c, 'lit'),
  // phones
  ORCHID: s('futuraLow', 0xf4f4f2, 0x6a2f8a),
  'PIXEL & PLUG': s('mono', 0x14181c, 0x5fe0b4, 'lit'),
  RECHARGE: s('narrow', 0xe4451f, 0xffffff),
  'PREVIOUSLY YOURS': s('helv', 0x1a4fa0, 0xffffff),
  // optician
  'EYE SEE': s('avenir', 0x1f5a6a, 0xffffff),
  CLEARLY: s('gillLight', 0xeef2f0, 0x1d4a5c),
  'SECOND LOOK': s('optima', 0x7a3326, 0xf8ead6),
  // tattoo
  'INK & REGRET': s('luminari', 0x151517, 0xe6e0d2),
  'SPELL IT FIRST': s('savoye', 0x5a1220, 0xf6e2c8),
  'SKIN DEEP': s('chalk', 0x1d1d20, 0xf04a68, 'lit'),
  // toys
  'TIN SOLDIER': s('claren', 0x9a1f22, 0xf2c850, 'block', 0x40080a),
  'WIND UP': s('round', 0x1f7fa8, 0xfff0b0),
  'BEAR FACED': s('marker', 0xe9b43a, 0x4a2412),
  // bank
  'FIRST FAIRLY': s('palat', 0x1c2f4a, 0xe8edf2),
  'NOW ONLY AN APP': s('caslon', 0x5a2230, 0xf0e4cc),
  'YOUR MONEY, OURS': s('futura', 0xe9ede8, 0x18594a),
  // bar
  'THE LOW DOOR': s('avenirThin', 0x18141c, 0xf0c890, 'lit'),
  'NO SIGN OUTSIDE': s('brush', 0x141a34, 0xa9d4ff, 'lit'),
  'AFTER DARK': s('inline', 0x1a1024, 0xff5aa0, 'lit'),
  // hotel
  'HOTEL GRANVILLE': s('iowan', 0x241d18, 0xe8cf98, 'gilt'),
  'THE WARDOUR ARMS': s('hoefler', 0x4a1620, 0xecd49a, 'gilt'),
  'BREAKFAST EXTRA': s('seravek', 0x1e3340, 0xece6d6),
  // chemist
  'CROWN CHEMIST': s('basker', 0x1f4a38, 0xf2ead6, 'rule'),
  'BITTER PILL': s('avenir', 0xf1f4ee, 0x1c7a4a),
  'MOSTLY SHAMPOO': s('cochin', 0x4c6a78, 0xfbf5e6),
  // department
  'HART & CROWN': s('didot', 0x1f3a2c, 0xf0e6c8, 'gilt'),
  'THE COUNTERS': s('optima', 0x1a1b20, 0xe6d2a4),
  // foodhall
  'PERCY & MABEL': s('caslon', 0xe6dcc2, 0x35502f, 'rule'),
  'THE SENSIBLE FLOOR': s('gill', 0x24453c, 0xf0e6cc),
  // value
  'THE GREAT PILE': s('impact', 0x1d58a4, 0xfff6d8, 'block', 0x0a2448),
  'LASTS A WASH': s('black', 0xe2581c, 0xfff4e0),
  HEAP: s('roundLow', 0xf0c234, 0x3a2112),
  // basics
  'PLAIN CLOTH': s('helv', 0xeceae4, 0x161618),
  OATMEAL: s('futuraLow', 0xd9cdb4, 0x3a332a),
  // sport
  'FLEET SPORT': s('din', 0x17191d, 0xff7a5c),
  'MAINLY FOR SOFAS': s('narrow', 0x0f5ea8, 0xffffff),
  'PERSONAL BEST': s('black', 0xece9e2, 0xc2281f),
  // tech
  CLEARROOM: s('avenirThin', 0x6a665d, 0xfffdf6),
  'CIRCUIT CIRCUS': s('inline', 0x1d2a6a, 0xffd84a),
  "LAST YEAR'S MODEL": s('mono', 0xe9ebe8, 0x1a1d22),
  // lunch
  'DESK LUNCH': s('futuraLow', 0xcfe0d2, 0x2c463b),
  CRUSTLESS: s('round', 0xf2e6c6, 0x2f5b4a),
  'TRIANGLES ONLY': s('note', 0xe36a3c, 0x2a120a),
  // coffee
  'HALL & FILTER': s('seravek', 0x4a2f1f, 0xf2e4c8),
  'SIX POUNDS FORTY': s('avenir', 0xe7dccb, 0x3b2a1e),
  'CIRCUS TEA': s('painter', 0x17584f, 0xf7e9c4, 'shade'),
  // moon
  'FLOUR MOON': s('painter', 0x5c1420, 0xf0c860, 'shade'),
  'THE SEVENTH BUN': s('roundLow', 0xf6efe0, 0xb3261e),
  // boutique
  'KINGLY CUT': s('snell', 0x5a2f86, 0xffe9b8),
  'SOHO SOLE': s('inline', 0xe0602c, 0x24120a),
  'TOO LOUD': s('impact', 0xf04a86, 0x1a0a14),
  // beauty
  'LANTERN BEAUTY': s('didotLow', 0x131215, 0xe8c878),
  'ROUGE TRADER': s('savoye', 0xb81f38, 0xffece2),
  'YOU LOOKED FINE': s('futura', 0xefd9d6, 0x7a1f3c),
  // adult
  'THE CURTAIN': s('snell', 0x3c0f1c, 0xe8c07a),
  'THE BACK ROOM': s('din', 0x17070d, 0xff5a8a, 'lit'),
  // theatre
  // (Step 462: each in the colour of its foyer, `src/slice/foyer.ts`.)
  'LANTERN THEATRE': s('claren', 0x182649, 0xf4d891, 'shade'),
  'CROWN PICTURE HOUSE': s('caslon', 0x641219, 0xffdf8a, 'shade'),
  'THE LAST ACT': s('iowan', 0x16382d, 0xffdf8a, 'gilt'),
  'BEHIND A PILLAR': s('bodoni', 0xf0e4c4, 0x4c1c42, 'rule'),
  // vacant
  'TO LET': s('helvCaps', 0x1b4a8a, 0xffffff),
  'STILL CLOSING DOWN': s('impact', 0xf2cf28, 0xb41a14),
  'MORE CANDY SOON': s('gill', 0xd8d4ca, 0x33302b),
  // venues
  'SUGAR SPLINTERS': s('painter', 0xd1487e, 0xfff6ea, 'block', 0x6a1c42),
  'SWEETS, ALLEGEDLY': s('round', 0xfde3ee, 0xb01e63),
  'MOSTLY VAPES': s('brush', 0x3aa0a8, 0x24101c),
  'NO PRICES SHOWN': s('claren', 0xe98a1e, 0x3a120c),
  'CLOUD & CROWN': s('futuraLow', 0x101312, 0xa8e03a, 'lit'),
  'FOG & FABLE': s('luminari', 0x2a3a46, 0xd6f0f4),
  'NOT A CANDY SHOP': s('avenir', 0x4b2a86, 0xc8ffb0, 'lit'),
  'VAPOUR TRAILS LTD.': s('din', 0x0f1a2c, 0x54d8ff, 'lit'),
  'BATTER & BANTER': s('claren', 0x1f4a78, 0xf4ead0, 'shade'),
  'MANGAL & MATE': s('copper', 0x7a1f1b, 0xf3cf6a, 'shade'),
  'THE LONG BREW': s('typew', 0x2f2a22, 0xe9dcc0),
  'CUPPA & CO': s('gill', 0xb9d3c4, 0x40201c),
  'CRACKED GLASS & CO.': s('mono', 0x2b2f36, 0xd9e2ea),
  'TWO WHEELS GOOD': s('marker', 0x20463a, 0xf2d24a),
  'NO RECEIPT CYCLES': s('rock', 0xe6dcc6, 0x1d3f6a, 'rule'),
  'CIRCUS SHINE': s('brush', 0x1d6f8f, 0xfdfdf5, 'shade'),
  'LANTERN ARCADE': s('didot', 0x3a2416, 0xe6c172, 'gilt'),
  'CROWN PASSAGE': s('basker', 0x1b2c48, 0xe6c172, 'gilt'),
  'MARKET ROW': s('cochin', 0x26402e, 0xecd9a4, 'gilt'),
  'THE SNICKET': s('caslon', 0x4a1c22, 0xecd0a0),
  'THE LINEN HALL': s('palat', 0x3c3a34, 0xefe4c8),
  'CLOCK ARCADE': s('iowan', 0x241c14, 0xe6c172, 'gilt'),
  'DRAPERS ROW': s('bodoni', 0x3a2140, 0xe8cb90, 'gilt'),
  'THE CUT': s('copper', 0x23282c, 0xe2c88e),
  'ANGRY STEAKHOUSE': s('rock', 0x2a1111, 0xff9a5a, 'block', 0x0a0404),
  "SOMEBODY ELSE'S COAT": s('bodoni', 0x141416, 0xf0ece0),
};

const hash = (text: string): number => [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 17);
const FEET = (Object.keys(FACES) as FaceId[]).filter((f) => FACES[f].feet);
const PLAIN = (Object.keys(FACES) as FaceId[]).filter((f) => !FACES[f].feet && FACES[f].casing === 'caps');
/** The sign of `name`; one nobody chose for keeps the colours it is given and takes letters by its own name, with serifs or without. */
export function signOf(name: string, board: number, ink: number, serif: boolean): Sign {
  const own = SIGNS[name];
  if (own) return own;
  const from = serif ? FEET : PLAIN;
  return s(from[hash(name) % from.length]!, board, ink, serif ? 'shade' : 'plain');
}
/** The name as it is painted. */
export function wording(name: string, casing: Casing): string {
  if (casing === 'caps') return name;
  const low = name.toLowerCase();
  return casing === 'lower' ? low : low.replace(/(^|[\s-])([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase()).replace(/ (Of|An?) /g, (small) => small.toLowerCase());
}

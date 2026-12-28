/**
 * Kinds of shop and how their fronts look. Kinds come from the map's own tags where a building has one, and otherwise from the
 * character of the street. Every name is invented; nothing copies a real shop's branding or trade dress.
 */
export type Display =
  | 'mannequins' | 'shelves' | 'books' | 'records' | 'guitars' | 'tables' | 'bar' | 'counter' | 'cakes' | 'bottles' | 'jewels' | 'art' | 'plants' | 'barber' | 'screens' | 'toys' | 'lobby' | 'plain' | 'boarded' | 'sweets' | 'vape' | 'bikes' | 'wash' | 'ducks' | 'shoes' | 'glasses'
  | 'grand' | 'hall' | 'piles' | 'glassbox' | 'trainers' | 'demo' | 'chiller' | 'coffee' | 'steamers' | 'onetrainer' | 'mirrors' | 'curtain' | 'foyer';

export interface ShopType {
  names: readonly string[];
  /** Fascia board and lettering; the joinery; the room behind. */
  board: number;
  ink: number;
  frame: number;
  room: number;
  display: Display;
  /** Height of the solid part under the window (m), and where the door goes. */
  riser: number;
  door: 'left' | 'middle' | 'right';
  /** Share with an awning. */
  awning?: number;
  /** Lettering with serifs. */
  serif?: boolean;
  /** Things on show: [width, height, colour] boxes (m). */
  goods?: readonly (readonly [number, number, number])[];
  /** Goods hang or stand this far off the display floor. */
  lift?: number;
}

export const SHOP_TYPES = {
  restaurant: { names: ['THE GILDED FORK', 'SAFFRON STAIRS', 'OLIVE & EMBER', 'SMALL PLATES', 'THE LATE TABLE', 'LA SCALETTA'], board: 0x2a1d18, ink: 0xe9d6a8, frame: 0x3a241c, room: 0x8a5a34, display: 'tables', riser: 0.55, door: 'middle', awning: 0.55 },
  chinese: { names: ['WUN TON PALACE', 'JADE TEAPOT', 'LUCKY LANTERN'], board: 0x8a1c18, ink: 0xf3cf5a, frame: 0x6f1a16, room: 0xa8622e, display: 'ducks', riser: 0.6, door: 'right', goods: [[0.16, 0.4, 0x8a4418], [0.16, 0.36, 0x9c521e], [0.16, 0.42, 0x7c3a14]], lift: 1.1 },
  pub: { names: ['THE CROOKED CROWN', 'THE SLEEPY DUKE', 'THE THREE PIGEONS', 'THE WET WHISTLE', 'THE FORMER PUB', 'THE DRY DOCK'], board: 0x10281f, ink: 0xe2c060, frame: 0x163a2c, room: 0x7a4f24, display: 'bar', riser: 0.95, door: 'middle' },
  cafe: { names: ['GRIND & BEAR IT', 'THE DAILY CRUMB', 'FLAT OUT', 'LAPTOPS TOLERATED', 'SLOW DRIP'], board: 0x26231e, ink: 0xe6dcc2, frame: 0x2f3a36, room: 0x9a7a50, display: 'counter', riser: 0.45, door: 'left', awning: 0.5, goods: [[0.3, 0.14, 0xb5803c], [0.24, 0.2, 0xe4d6b4], [0.3, 0.12, 0x7a4a22]], lift: 0.35 },
  clothes: { names: ['THE SAME JUMPER', 'THREADBARE', 'COAT CHECK', 'MODERN TAILS', 'HEM & HAW', 'BLOK'], board: 0xe9e5da, ink: 0x1b1b1d, frame: 0x1f2022, room: 0xb8aa92, display: 'mannequins', riser: 0.1, door: 'middle', goods: [[0.36, 0.72, 0x3a4658], [0.36, 0.72, 0x8a3f3a], [0.36, 0.72, 0xc0aa7a]], lift: 0.75 },
  shoes: { names: ['SOLE TRADER', 'HEEL & TOE', 'STEP LIVELY'], board: 0x54231f, ink: 0xf1e3c8, frame: 0x3c1a18, room: 0xa88a66, display: 'shoes', riser: 0.4, door: 'left', goods: [[0.28, 0.12, 0x5a2f1c], [0.28, 0.14, 0x1c1c1e], [0.28, 0.12, 0xb03a2e]], lift: 0.3 },
  books: { names: ['LANTERN BOOKS', 'FOXED PAGES', 'THE LAST CHAPTER', 'PAPER & INK'], serif: true, board: 0x1d3a2e, ink: 0xe8d9a6, frame: 0x1a3328, room: 0x8a6a3e, display: 'books', riser: 0.5, door: 'right', awning: 0.35, goods: [[0.34, 0.3, 0x7a2f26], [0.3, 0.42, 0x2f4a66], [0.36, 0.24, 0xc2a04e]] },
  records: { names: ['BLUE DOOR RECORDS', 'WARDOUR WAVES', 'B-SIDE', 'REEL HOUSE'], board: 0x1c2c58, ink: 0xf2c84a, frame: 0x2f66b0, room: 0x6a5078, display: 'records', riser: 0.4, door: 'left', goods: [[0.34, 0.34, 0xd06a3a], [0.34, 0.34, 0x3a9aa0], [0.34, 0.34, 0xe0c44a]], lift: 0.25 },
  guitars: { names: ['SIX STRINGS', 'FRET & FURY', 'THE AMP ROOM'], board: 0x1a1512, ink: 0xe8a23a, frame: 0x241a14, room: 0x8a4a26, display: 'guitars', riser: 0.3, door: 'right' },
  barber: { names: ['SHARP PRACTICE', 'SHORT BACK', 'FADE AWAY'], board: 0xf0ece0, ink: 0xa8221e, frame: 0x22406a, room: 0xc6c0b0, display: 'barber', riser: 0.6, door: 'right' },
  chicken: { names: ['CLUCK YEAH', 'FRY SOCIETY', 'THE HOT BOX'], board: 0xc8281e, ink: 0xfff2c8, frame: 0xd0372a, room: 0xd9c48a, display: 'counter', riser: 0.7, door: 'left' },
  gifts: { names: ['CROWN & TAT', 'MADE ELSEWHERE', 'BY NO APPOINTMENT'], board: 0x23408a, ink: 0xffffff, frame: 0xb02a24, room: 0xd0c8b4, display: 'toys', riser: 0.2, door: 'middle', awning: 0.6, goods: [[0.2, 0.34, 0xc02a22], [0.3, 0.24, 0x2a4a9a], [0.22, 0.3, 0xe8e2d0]], lift: 0.1 },
  jeweller: { names: ['BRIGHT & SONS', 'THE APOLOGY', 'GILT & CO.'], serif: true, board: 0x1c2022, ink: 0xe9cf8a, frame: 0x14201c, room: 0x3a4a5a, display: 'jewels', riser: 0.85, door: 'middle', goods: [[0.18, 0.2, 0xe8e0d0], [0.16, 0.24, 0xe8e0d0], [0.18, 0.18, 0xe8e0d0]], lift: 0.1 },
  gallery: { names: ['BLANK WALL GALLERY', 'MONEY, FRAMED', 'FRAME OF MIND'], board: 0xf2f0ea, ink: 0x26262a, frame: 0xe4e1d8, room: 0xe8e4da, display: 'art', riser: 0.15, door: 'left' },
  florist: { names: ['STEM SELL', 'BLOOMSDAY', 'PETAL PUSHER'], board: 0x3a5a44, ink: 0xf6e6ea, frame: 0x2c4a38, room: 0x8a9a6a, display: 'plants', riser: 0.3, door: 'right', awning: 0.6, goods: [[0.4, 0.46, 0x4f7a3a], [0.36, 0.4, 0xc85a7a], [0.36, 0.5, 0x6a8a3a]], lift: 0.05 },
  tailor: { names: ['TAILOR', 'INSEAM & SON', 'CUT & DRIED'], board: 0x14201c, ink: 0xcfae62, frame: 0x1c2a24, room: 0x6a5236, display: 'mannequins', riser: 0.5, door: 'left', goods: [[0.4, 0.8, 0x23262e], [0.4, 0.8, 0x4a4038]], lift: 0.5 },
  bakery: { names: ['CRUMB OF COMFORT', 'FLOUR POWER', 'THE PROVING ROOM'], board: 0xd8a7a0, ink: 0x4a2420, frame: 0xc98f86, room: 0xd8b07a, display: 'cakes', riser: 0.5, door: 'right', awning: 0.6, goods: [[0.3, 0.2, 0xf0d8dc], [0.36, 0.14, 0xb8803c], [0.26, 0.28, 0xfaf2e2]], lift: 0.25 },
  corner: { names: ['MILK, FOUR POUNDS', 'OXLEY MARKET', 'LATE & LATER'], board: 0x2a6a3a, ink: 0xffffff, frame: 0x33363a, room: 0xc8c8b8, display: 'shelves', riser: 0.35, door: 'middle', awning: 0.3, goods: [[0.5, 0.36, 0xd8902a], [0.5, 0.3, 0x8ab03a], [0.46, 0.34, 0xc2382c]] },
  phones: { names: ['ORCHID', 'PIXEL & PLUG', 'PREVIOUSLY YOURS', 'RECHARGE'], board: 0xf4f4f2, ink: 0x6a2f8a, frame: 0xdcdcda, room: 0xe8ecf0, display: 'screens', riser: 0.1, door: 'middle', goods: [[0.5, 0.7, 0x1c1c22], [0.4, 0.5, 0x2a2a34]], lift: 0.2 },
  optician: { names: ['EYE SEE', 'CLEARLY', 'SECOND LOOK'], board: 0x1f5a6a, ink: 0xffffff, frame: 0x2a4a54, room: 0xd8e0e0, display: 'glasses', riser: 0.4, door: 'left' },
  tattoo: { names: ['INK & REGRET', 'SPELL IT FIRST', 'SKIN DEEP'], board: 0x151517, ink: 0xe03a5a, frame: 0x1a1a1c, room: 0x4a2a3a, display: 'art', riser: 0.6, door: 'right' },
  toys: { names: ['TIN SOLDIER', 'WIND UP', 'BEAR FACED'], board: 0x9a1f22, ink: 0xf2c850, frame: 0xb8892e, room: 0xd8b060, display: 'toys', riser: 0.3, door: 'middle', goods: [[0.36, 0.5, 0x9a6a3a], [0.26, 0.4, 0x2a5a9a], [0.3, 0.3, 0xe0b02a]], lift: 0.1 },
  bank: { names: ['FIRST FAIRLY', 'NOW ONLY AN APP', 'YOUR MONEY, OURS'], serif: true, board: 0x1c2f4a, ink: 0xe8edf2, frame: 0x8a8478, room: 0xb0b8c0, display: 'lobby', riser: 0.8, door: 'middle' },
  bar: { names: ['THE LOW DOOR', 'NO SIGN OUTSIDE', 'AFTER DARK'], board: 0x1a1024, ink: 0xff5aa0, frame: 0x201428, room: 0x5a2a5a, display: 'bar', riser: 0.7, door: 'right' },
  hotel: { names: ['HOTEL GRANVILLE', 'THE WARDOUR ARMS', 'BREAKFAST EXTRA'], board: 0x2a2420, ink: 0xe8cf98, frame: 0x3a2c20, room: 0xb08a50, display: 'lobby', riser: 0.5, door: 'middle', awning: 0.4 },
  chemist: { names: ['CROWN CHEMIST', 'BITTER PILL', 'MOSTLY SHAMPOO'], board: 0x1f4a38, ink: 0xf2ead6, frame: 0x1c3f30, room: 0xdce4dc, display: 'bottles', riser: 0.5, door: 'left', goods: [[0.2, 0.36, 0x3a8a6a], [0.24, 0.3, 0xe8e2d0], [0.18, 0.4, 0x8a3a5a]], lift: 0.2 },
  // --- the hero set's own kinds: each with a look of its own and no real shop's colours, lettering or layout ---
  department: { names: ['HART & CROWN', 'THE COUNTERS'], board: 0x1f3a2c, ink: 0xf0e6c8, frame: 0x6a5c42, room: 0xc8a878, display: 'grand', riser: 0.35, door: 'middle', awning: 0.75, serif: true, goods: [[0.4, 0.95, 0x6a2f44], [0.5, 0.4, 0xd8b878], [0.4, 0.95, 0x2f4a66]], lift: 0.2 },
  foodhall: { names: ['PERCY & MABEL', 'THE SENSIBLE FLOOR'], board: 0xe6dcc2, ink: 0x4a5c44, frame: 0x6f7a62, room: 0xd8c8a4, display: 'hall', riser: 0.3, door: 'left', awning: 0.4, goods: [[0.4, 0.26, 0x8a6a5a], [0.34, 0.3, 0xb0a078], [0.4, 0.2, 0x6a7a8a]], lift: 0.3 },
  value: { names: ['THE GREAT PILE', 'HEAP', 'LASTS A WASH'], board: 0xd89a1f, ink: 0x3a2112, frame: 0x7a4a1c, room: 0xd8c8a0, display: 'piles', riser: 0.08, door: 'middle', goods: [[0.6, 0.5, 0xc04a3a], [0.6, 0.7, 0x3a6a5a], [0.6, 0.36, 0xd0b04a]] },
  basics: { names: ['PLAIN CLOTH', 'OATMEAL'], board: 0xeceae4, ink: 0x161618, frame: 0x1c1d1f, room: 0xdcd8ce, display: 'glassbox', riser: 0.05, door: 'middle', goods: [[0.36, 0.8, 0x8a8f86], [0.36, 0.8, 0x2c2e32], [0.36, 0.8, 0xc2b08c]], lift: 0.7 },
  sport: { names: ['FLEET SPORT', 'MAINLY FOR SOFAS', 'PERSONAL BEST'], board: 0x17191d, ink: 0xff7a5c, frame: 0x202328, room: 0x4c5258, display: 'trainers', riser: 0.1, door: 'right', goods: [[0.3, 0.18, 0xff7a5c], [0.3, 0.16, 0x3a9a8a], [0.3, 0.18, 0xe8e4d8]], lift: 0.5 },
  tech: { names: ['CLEARROOM', 'CIRCUIT CIRCUS', "LAST YEAR'S MODEL"], board: 0x8f897b, ink: 0xfbf8f0, frame: 0xb8b0a0, room: 0xd0b890, display: 'demo', riser: 0.06, door: 'middle', goods: [[0.16, 0.3, 0x16181c], [0.44, 0.3, 0x202830], [0.16, 0.3, 0x16181c]], lift: 0.75 },
  lunch: { names: ['DESK LUNCH', 'CRUSTLESS', 'TRIANGLES ONLY'], board: 0xcfe0d2, ink: 0x3a5248, frame: 0xb4beb6, room: 0xd6dccc, display: 'chiller', riser: 0.3, door: 'left', awning: 0.4, goods: [[0.3, 0.14, 0xe4d2a0], [0.26, 0.12, 0xb08a5a], [0.26, 0.2, 0x7aa04a]], lift: 0.3 },
  coffee: { names: ['HALL & FILTER', 'SIX POUNDS FORTY', 'CIRCUS TEA'], board: 0x4a2f1f, ink: 0xf2e4c8, frame: 0x5a3c28, room: 0xc0986a, display: 'coffee', riser: 0.4, door: 'right', awning: 0.35, goods: [[0.14, 0.2, 0xf2e4c8], [0.14, 0.2, 0x7a5a3c], [0.3, 0.14, 0xb5803c]], lift: 0.35 },
  moon: { names: ['FLOUR MOON', 'THE SEVENTH BUN'], board: 0x5c1420, ink: 0xf0c860, frame: 0x7a2a22, room: 0xd8a868, display: 'steamers', riser: 0.5, door: 'right', awning: 0.4, goods: [[0.36, 0.16, 0xc89a58], [0.36, 0.24, 0xc89a58], [0.2, 0.2, 0xd8b040]], lift: 0.25 },
  boutique: { names: ['KINGLY CUT', 'SOHO SOLE', 'TOO LOUD'], board: 0xe0602c, ink: 0xfff2d2, frame: 0x4a3a8a, room: 0xe0c85a, display: 'onetrainer', riser: 0.2, door: 'right', awning: 0.3, goods: [[0.34, 0.2, 0x3ab0a0]], lift: 0.8 },
  beauty: { names: ['LANTERN BEAUTY', 'ROUGE TRADER', 'YOU LOOKED FINE'], board: 0x131215, ink: 0xe8c878, frame: 0x1a181c, room: 0xe8d2b4, display: 'mirrors', riser: 0.3, door: 'right', awning: 0.2, goods: [[0.12, 0.26, 0xe8c878], [0.14, 0.2, 0x2a262a], [0.1, 0.32, 0xd8b04a]], lift: 0.45 },
  adult: { names: ['THE CURTAIN', 'THE BACK ROOM'], board: 0x3c0f1c, ink: 0xd8b46a, frame: 0x2a0f16, room: 0x7a2030, display: 'curtain', riser: 0.5, door: 'left' },
  theatre: { names: ['THE LAST ACT', 'BEHIND A PILLAR'], board: 0x5a1420, ink: 0xffdf8a, frame: 0x3a1a14, room: 0x9a3a2e, display: 'foyer', riser: 0.4, door: 'middle' },
  vacant: { names: ['TO LET', 'STILL CLOSING DOWN', 'MORE CANDY SOON'], board: 0x8a8478, ink: 0x3a3630, frame: 0x6a665e, room: 0x5a5650, display: 'boarded', riser: 0.4, door: 'right' },
  // --- the game's own businesses (names in venues.ts) ---
  sweets: { names: [], board: 0xd98fae, ink: 0xfff6ea, frame: 0xe8b7c8, room: 0xf0c8a8, display: 'sweets', riser: 0.4, door: 'right', awning: 1, goods: [[0.22, 0.34, 0xe0486a], [0.22, 0.4, 0xf2c14a], [0.22, 0.32, 0x62b6a8]], lift: 0.2 },
  vape: { names: [], board: 0x101312, ink: 0xa8e03a, frame: 0x17191a, room: 0x2a4a1c, display: 'vape', riser: 0.3, door: 'left' },
  takeaway: { names: [], board: 0x7a1f1b, ink: 0xf3cf6a, frame: 0x8a2a22, room: 0xd0a050, display: 'counter', riser: 0.7, door: 'right' },
  repair: { names: [], board: 0x2b2f36, ink: 0xd9e2ea, frame: 0x33383d, room: 0x8a9098, display: 'screens', riser: 0.5, door: 'right' },
  bikes: { names: [], board: 0x20463a, ink: 0xf2d24a, frame: 0x24302c, room: 0x9a9080, display: 'bikes', riser: 0.15, door: 'left' },
  wash: { names: [], board: 0x1d6f8f, ink: 0xfdfdf5, frame: 0x2a7f9a, room: 0x9ad0e0, display: 'wash', riser: 0.1, door: 'right' },
} as const satisfies Record<string, ShopType>;

export type ShopTypeId = keyof typeof SHOP_TYPES;
export const SHOP_TYPE_IDS = Object.keys(SHOP_TYPES) as ShopTypeId[];
export const shopType = (id: ShopTypeId): ShopType => SHOP_TYPES[id];

/** Fascia rows, four to a tile, one per name. A wide shop says its name once: the rest of its board is the row's plain end, stretched. */
export const BOARDS_PER_TILE = 4;
export const PLAIN_U = 0.008;
export const SHOP_ROWS: readonly { type: ShopTypeId; name: string }[] = SHOP_TYPE_IDS.flatMap((type) => shopType(type).names.map((name) => ({ type, name })));
export const SHOP_BOARD_TILES = Math.ceil(SHOP_ROWS.length / BOARDS_PER_TILE);
/** Tile and row of a name. */
export function boardOf(type: ShopTypeId, name: number): { tile: string; row: number } {
  const i = SHOP_ROWS.findIndex((b) => b.type === type) + name;
  return { tile: `board_${Math.floor(i / BOARDS_PER_TILE)}`, row: i % BOARDS_PER_TILE };
}

/** Kind of shop a mapped tag stands for. Only the kind is used, never the name. */
const TAGGED: Record<string, ShopTypeId> = {
  clothes: 'clothes', fabric: 'tailor', tailor: 'tailor', shoes: 'shoes', bag: 'shoes', books: 'books', stationery: 'books', music: 'records', musical_instrument: 'guitars', hairdresser: 'barber', beauty: 'beauty',
  mobile_phone: 'phones', electronics: 'tech', computer: 'tech', photo: 'phones', gift: 'gifts', party: 'gifts', variety_store: 'gifts', houseware: 'gifts', jewelry: 'jeweller', art: 'gallery', frame: 'gallery', auction: 'gallery', florist: 'florist',
  patisserie: 'bakery', pastry: 'bakery', convenience: 'corner', newsagent: 'corner', kiosk: 'corner', alcohol: 'corner', health_food: 'corner', tobacco: 'corner', confectionery: 'bakery', optician: 'optician', tattoo: 'tattoo', toys: 'toys', lighting: 'gallery', outdoor: 'sport', sports: 'sport', department_store: 'department', cosmetics: 'beauty', perfumery: 'beauty',
  charity: 'gifts', vacant: 'vacant', erotic: 'vacant', ticket: 'gifts', trade: 'vacant',
  restaurant: 'restaurant', pub: 'pub', bar: 'bar', nightclub: 'bar', cafe: 'cafe', fast_food: 'chicken', ice_cream: 'bakery', bank: 'bank', bureau_de_change: 'bank', pharmacy: 'chemist', theatre: 'theatre', cinema: 'theatre', hotel: 'hotel',
};
export function taggedType(tags: Record<string, string | undefined>): ShopTypeId | null {
  return TAGGED[tags.shop ?? ''] ?? TAGGED[tags.amenity ?? ''] ?? (tags.tourism === 'hotel' ? 'hotel' : null);
}

type Mix = readonly (readonly [ShopTypeId, number])[];
/** What each street is like. */
const STREETS: Record<string, Mix> = {
  'Oxford Street': [['clothes', 4], ['department', 3], ['value', 3], ['basics', 2], ['sport', 3], ['tech', 2], ['shoes', 2], ['phones', 2], ['gifts', 4], ['beauty', 2], ['cafe', 2], ['optician', 1], ['chemist', 2], ['foodhall', 2], ['lunch', 1], ['coffee', 1], ['jeweller', 1], ['toys', 1], ['bank', 1], ['vacant', 1]],
  'Regent Street': [['clothes', 4], ['department', 2], ['foodhall', 1], ['coffee', 1], ['basics', 2], ['jeweller', 4], ['shoes', 2], ['toys', 2], ['tech', 2], ['beauty', 2], ['tailor', 2], ['bank', 1]],
  'Carnaby Street': [['clothes', 5], ['shoes', 4], ['sport', 2], ['beauty', 2], ['records', 1], ['basics', 1], ['boutique', 5], ['cafe', 2], ['gifts', 1]],
  'Kingly Street': [['pub', 2], ['boutique', 4], ['restaurant', 3], ['bar', 2], ['clothes', 2]],
  'Denmark Street': [['guitars', 9], ['records', 2], ['bar', 1]],
  'Charing Cross Road': [['books', 7], ['cafe', 2], ['guitars', 1], ['gifts', 2], ['pub', 1], ['chicken', 1]],
  'Berwick Street': [['records', 5], ['tailor', 3], ['cafe', 3], ['bakery', 2], ['restaurant', 2], ['barber', 1]],
  'Wardour Street': [['restaurant', 5], ['cafe', 3], ['chinese', 2], ['bar', 2], ['pub', 1], ['barber', 1], ['adult', 1], ['coffee', 1]],
  'Gerrard Street': [['chinese', 9], ['moon', 3], ['corner', 1]],
  'Lisle Street': [['chinese', 9], ['pub', 1]],
  'Gerrard Place': [['chinese', 8], ['corner', 1]],
  'Macclesfield Street': [['chinese', 6], ['moon', 2], ['pub', 2]],
  'Old Compton Street': [['bar', 4], ['cafe', 4], ['restaurant', 3], ['bakery', 2], ['barber', 1], ['corner', 1]],
  'Brewer Street': [['restaurant', 4], ['corner', 2], ['bar', 2], ['gallery', 1], ['barber', 2], ['tattoo', 1], ['adult', 3]],
  'Shaftesbury Avenue': [['restaurant', 5], ['gifts', 3], ['chinese', 1], ['chicken', 2], ['cafe', 2], ['hotel', 1], ['theatre', 4]],
  'Tottenham Court Road': [['phones', 4], ['tech', 3], ['sport', 1], ['lunch', 2], ['coffee', 2], ['cafe', 1], ['chicken', 2], ['gifts', 1], ['bank', 1]],
  'Great Marlborough Street': [['clothes', 4], ['restaurant', 3], ['gallery', 1], ['pub', 1]],
  'Dean Street': [['restaurant', 6], ['bar', 2], ['pub', 2], ['cafe', 2]],
  'Frith Street': [['restaurant', 6], ['cafe', 3], ['bar', 2], ['records', 1]],
  'Greek Street': [['restaurant', 5], ['pub', 2], ['bakery', 2], ['bar', 2]],
};
const ELSEWHERE: Mix = [['restaurant', 4], ['cafe', 4], ['pub', 2], ['corner', 2], ['barber', 2], ['gallery', 2], ['tailor', 1], ['florist', 1], ['bakery', 2], ['tattoo', 1], ['optician', 1], ['vacant', 1], ['chemist', 1], ['clothes', 2], ['lunch', 2], ['coffee', 2], ['adult', 1]];
export function streetType(street: string, roll: number): ShopTypeId {
  const mix = STREETS[street] ?? ELSEWHERE;
  let left = roll * mix.reduce((n, m) => n + m[1], 0);
  for (const [t, w] of mix) {
    left -= w;
    if (left < 0) return t;
  }
  return mix[0]![0];
}
/** The hero set: the invented names the West End should be remembered by, and where they come up most. */
export const HEROES: readonly { name: string; type: ShopTypeId; streets?: readonly string[] }[] = [
  { name: 'HART & CROWN', type: 'department' }, { name: 'PERCY & MABEL', type: 'foodhall' },
  { name: 'THE GREAT PILE', type: 'value' }, { name: 'PLAIN CLOTH', type: 'basics' }, { name: 'FLEET SPORT', type: 'sport' },
  { name: 'CLEARROOM', type: 'tech' }, { name: 'PIXEL & PLUG', type: 'phones' }, { name: 'TIN SOLDIER', type: 'toys' },
  { name: 'CROWN CHEMIST', type: 'chemist' }, { name: 'LANTERN BOOKS', type: 'books' }, { name: 'HALL & FILTER', type: 'coffee' },
  { name: 'DESK LUNCH', type: 'lunch' }, { name: 'WUN TON PALACE', type: 'chinese' }, { name: 'FLOUR MOON', type: 'moon' },
  { name: 'BLUE DOOR RECORDS', type: 'records' }, { name: 'KINGLY CUT', type: 'boutique', streets: ['Kingly Street'] }, { name: 'SOHO SOLE', type: 'boutique', streets: ['Carnaby Street'] },
  { name: 'LANTERN BEAUTY', type: 'beauty' }, { name: 'BRIGHT & SONS', type: 'jeweller' }, { name: 'THE CROOKED CROWN', type: 'pub' }, { name: 'THE CURTAIN', type: 'adult' },
  { name: 'OXLEY MARKET', type: 'corner' }, { name: 'FIRST FAIRLY', type: 'bank' },
  // SUGAR SPLINTERS, CLOUD & CROWN and CRACKED GLASS & CO. are the game's own shops: venues.ts.
];
/** Which of a type's names a front wears: the hero name about half the time, where it belongs. */
export function shopName(type: ShopTypeId, street: string, heroRoll: number, other: number): number {
  const names = shopType(type).names;
  const hero = HEROES.find((h) => h.type === type && (!h.streets || h.streets.includes(street)));
  return hero && heroRoll < 0.5 ? names.indexOf(hero.name) : other % names.length;
}
export const STREET_NAMES = Object.keys(STREETS);

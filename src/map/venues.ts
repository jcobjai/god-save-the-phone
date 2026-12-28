import type { ShopTypeId } from './shops';

/** The invented businesses the game can use, and which tiles their fronts wear. All names are made up. */
export type VenueKind = 'candy' | 'vape' | 'chippy' | 'kebab' | 'cafe' | 'repair' | 'bikes' | 'wash' | 'arcade' | 'steak' | 'fashion';

export const VENUE_NAMES: Record<VenueKind, readonly string[]> = {
  candy: ['SUGAR SPLINTERS', 'SWEETS, ALLEGEDLY', 'MOSTLY VAPES', 'NO PRICES SHOWN'],
  vape: ['CLOUD & CROWN', 'FOG & FABLE', 'NOT A CANDY SHOP', 'VAPOUR TRAILS LTD.'],
  chippy: ['BATTER & BANTER'],
  kebab: ['MANGAL & MATE'],
  cafe: ['THE LONG BREW', 'CUPPA & CO'],
  repair: ['CRACKED GLASS & CO.'],
  bikes: ['TWO WHEELS GOOD', 'NO RECEIPT CYCLES'],
  wash: ['CIRCUS SHINE'],
  arcade: ['LANTERN ARCADE', 'CROWN PASSAGE', 'MARKET ROW', 'THE SNICKET', 'THE LINEN HALL', 'CLOCK ARCADE', 'DRAPERS ROW', 'THE CUT'],
  // Leo's names (GP-FOOD, GP-CLOTHES); on the PRD release list. Appended so the rows before them keep their places.
  steak: ['ANGRY STEAKHOUSE'],
  fashion: ["SOMEBODY ELSE'S COAT"],
};

/** Fascia rows, four to a tile (`venue_0` ...), in VENUE_NAMES order. */
export const VENUE_ROWS: readonly { name: string; kind: VenueKind }[] = (Object.keys(VENUE_NAMES) as VenueKind[]).flatMap((kind) => VENUE_NAMES[kind].map((name) => ({ name, kind })));
export const VENUES_PER_TILE = 4;
export const VENUE_TILE_COUNT = Math.ceil(VENUE_ROWS.length / VENUES_PER_TILE);

/** Which kind of front each business wears; arcades have a painted one of their own. */
const FRONT: Record<VenueKind, ShopTypeId | null> = { candy: 'sweets', vape: 'vape', chippy: 'takeaway', kebab: 'takeaway', cafe: 'cafe', repair: 'repair', bikes: 'bikes', wash: 'wash', arcade: null, steak: 'restaurant', fashion: 'value' };

/** Is this the name of an arcade, a way through a block? */
export const isArcade = (name: string | null): boolean => name !== null && VENUE_NAMES.arcade.includes(name);

export interface VenueFront {
  /** Front type, or null for the painted arcade. */
  type: ShopTypeId | null;
  fascia: string;
  row: number;
}

export function venueTiles(name: string): VenueFront {
  const i = VENUE_ROWS.findIndex((r) => r.name === name);
  if (i < 0) throw new Error(`Unknown venue "${name}"`);
  return { type: FRONT[VENUE_ROWS[i]!.kind], fascia: `venue_${Math.floor(i / VENUES_PER_TILE)}`, row: i % VENUES_PER_TILE };
}

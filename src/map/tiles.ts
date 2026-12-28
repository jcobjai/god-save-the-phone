/**
 * The city's texture tiles. Shared by the atlas painter and the bake (scripts/) and by the runtime
 * loader, so a layer index means the same tile everywhere. Tiles sit on the sheet row by row.
 */
import { SHOP_BOARD_TILES, SHOP_TYPE_IDS } from './shops';
import { VENUE_TILE_COUNT } from './venues';

export const FAMILIES = ['stock', 'red', 'sooty', 'stucco', 'portland', 'glass', 'concrete', 'painted', 'warehouse', 'circus', 'palace', 'tudor'] as const;
export type Family = (typeof FAMILIES)[number];

/** Fascia boards are stacked this many to a tile. */
export const FASCIAS_PER_TILE = 4;
export const AWNING_VARIANTS = 3;

export const VEHICLE_KINDS = ['car', 'cab', 'van', 'bus'] as const;
export type VehicleKind = (typeof VEHICLE_KINDS)[number];

/** Streets that get a name plate, stacked four to a tile. */
export const PLATE_STREETS: readonly string[] = [
  'Oxford Street', 'Regent Street', 'Soho Square', 'Carnaby Street',
  'Charing Cross Road', 'Tottenham Court Road', 'Old Compton Street', 'Wardour Street',
  'Dean Street', 'Frith Street', 'Greek Street', 'Berwick Street',
  'Shaftesbury Avenue', 'Brewer Street', 'Great Marlborough Street', 'Golden Square',
];
export const PLATES_PER_TILE = 4;
const PLATE_TILES = PLATE_STREETS.length / PLATES_PER_TILE;

/** Upper-storey tiles cover 2 bays x 2 storeys; ground-floor and shop tiles cover 2 bays x 1 storey. */
export const TILES: readonly string[] = [
  ...FAMILIES.flatMap((f) => [`${f}_a`, `${f}_b`]),
  ...FAMILIES.map((f) => `${f}_blank`),
  ...FAMILIES.map((f) => `${f}_ground`),
  ...SHOP_TYPE_IDS.map((id) => `sf_${id}`),
  ...Array.from({ length: SHOP_BOARD_TILES }, (_, i) => `board_${i}`),
  ...Array.from({ length: AWNING_VARIANTS }, (_, i) => `awning_${i}`),
  'roof_slate',
  'roof_asphalt',
  'roof_gravel',
  'roof_lead',
  'roof_clay',
  'trim_stone',
  'trim_dark',
  'chimney_pot',
  'gnd_asphalt',
  'gnd_paving',
  'gnd_plaza',
  'gnd_setts',
  'gnd_grass',
  'gnd_kerb',
  'gnd_water',
  // --- London props, vehicles and skyline (glow channel is coverage for the cut-out tiles) ---
  'prop_white',
  'phonebox',
  'postbox',
  'leaves_a',
  'leaves_b',
  'belisha',
  'station',
  ...Array.from({ length: PLATE_TILES }, (_, i) => `plate_${i}`),
  'sign_tower',
  'tower_ring',
  'tower_band',
  'mrk_cycle',
  // The van's side was never drawn (vans use the car's glass), so it gave its slot to a venue tile (GP-FOOD).
  ...VEHICLE_KINDS.flatMap((k) => [...(k === 'van' ? [] : [`veh_${k}_side`]), `veh_${k}_front`, `veh_${k}_back`]),
  // Step 244: flat roofs, in the places of the old skyline's pictures.
  'roof_felt',
  'roof_paved',
  'roof_silver',
  'glow_white',
  // --- characters and mopeds (glow channel: 0 garment tint, 0.5 skin tone, 1 as painted) ---
  'fig_hoodie', 'fig_denim', 'fig_suit', 'fig_dress', 'fig_coat', 'fig_tshirt', 'fig_puffer', 'fig_blouse', 'fig_patrol', 'fig_rider', 'fig_hood',
  'fig_jeans', 'fig_trousers', 'fig_shorts', 'fig_tights', 'fig_barelegs', 'fig_patrolleg', 'fig_riderleg',
  'fig_sleeve', 'fig_shortsleeve', 'fig_patrolarm', 'fig_riderarm',
  'fig_face', 'fig_face_glasses', 'fig_face_beard', 'fig_face_rider', 'fig_hair', 'fig_knit', 'fig_straw', 'fig_cap', 'fig_patrolhat', 'fig_helmet', 'fig_pack',
  'moped_panel', 'moped_tyre', 'moped_seat', 'moped_metal',
  'veh_patrol_side', 'veh_patrol_front', 'veh_patrol_back',
  // --- art pass ---
  'fascia_grand', 'hang_0', 'hang_1', 'poster_0', 'poster_1', 'poster_2', 'balustrade', 'dormer', 'plant', 'aircon', 'railing', 'mrk_bus', 'busflag', 'aboard', 'canopy', 'keepleft', 'newsstand', 'finger',
  // --- venues ---
  ...Array.from({ length: VENUE_TILE_COUNT }, (_, i) => `venue_${i}`),
  'front_arcade',
  // --- more people ---
  'fig_overall', 'fig_overallleg', 'fig_hivis', 'fig_hivisleg', 'fig_thobe', 'fig_hijab', 'fig_tweed', 'fig_lycra', 'fig_windbreaker', 'fig_hardhat', 'fig_kurta', 'fig_bag',
  // --- wayfinding: cut-through board, mews board, plate, painted arrows (CUT_ROWS) ---
  'cut_sign',
  // --- closures: common board, then one per side of the map (EDGE_ROWS) ---
  'edge_sign',
  // --- ride shops: blade, board (RIDE_ROWS) ---
  'ride_sign',
];

/** Rows of the `cut_sign` tile, as [top, bottom] in texture v (0 at the foot). */
export const CUT_ROWS = { through: [1, 0.6875], mews: [0.6875, 0.375], plate: [0.375, 0.21875], paint: [0.21875, 0] } as const;

/** Rows of the `edge_sign` tile, as [top, bottom] in texture v. */
export const EDGE_ROWS = { closed: [1, 0.8], west: [0.8, 0.6], east: [0.6, 0.4], north: [0.4, 0.2], south: [0.2, 0] } as const;

/** Rows of the `ride_sign` tile, as [top, bottom] in texture v. */
export const RIDE_ROWS = { board: [1, 0.5], stop: [0.5, 0.25], tag: [0.25, 0] } as const;

/** Single-name boards, stacked like the ordinary fascias. */
export const GRAND_FASCIAS = ['HART & CROWN', 'WEST END HOUSE', 'LANTERN THEATRE', 'CROWN PICTURE HOUSE'] as const;
/** Hanging signs: two rows of two per tile. */
export const HANG_VARIANTS = 8;
export const POSTER_VARIANTS = 3;

/** Sheet layout: tiles of `size` px, `columns` per row, in TILES order. */
export const SHEET = { size: 256, columns: 12 } as const;
export const SHEET_ROWS = Math.ceil(TILES.length / SHEET.columns);

const INDEX = new Map(TILES.map((name, i) => [name, i]));
export function tileLayer(name: string): number {
  const i = INDEX.get(name);
  if (i === undefined) throw new Error(`Unknown city tile "${name}"`);
  return i;
}

/** Baked UVs are 16-bit fixed point: this many units per tile. */
export const UV_UNITS = 256;

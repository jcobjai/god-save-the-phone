import { PED_MODEL, POLICE_MODEL } from '../config';
import type { HairKind } from './bodyKit';
import type { Outfit } from './Figures';

const W = PED_MODEL;

/** Carried or worn extras: drawn by PedView as small boxes (or a small dog). */
export type Extra = 'none' | 'briefcase' | 'tote' | 'shopping' | 'camera' | 'map' | 'dog';

interface Recipe {
  name: string;
  /** Relative share of the street. */
  weight: number;
  torso: Outfit['torso'];
  torsoTile: string;
  armTile: string;
  legTile: readonly string[];
  tops: readonly number[];
  /** Trousers match the jacket (suits). */
  matchLegs?: boolean;
  hairs: readonly HairKind[];
  /** Backpack: a share of wearers, its tile, and how big. */
  pack?: { chance: number; tile: string; scale: number; colors: readonly number[] };
  extras?: readonly Extra[];
  build?: number;
  /** Older: more grey. */
  grey?: boolean;
  /** Headgear belongs to the job or the kit, so it is not swapped for a scarf or a cap. */
  fixedHead?: boolean;
}

const PLAIN_PACK = { tile: 'fig_pack', scale: 1, colors: W.packs } as const;
const HAT_COLORS: Partial<Record<HairKind, readonly number[]>> = { beanie: W.hats, cap: W.hats, flatcap: W.tweeds, kufi: W.kufis, hijab: W.scarves, hardhat: [0xffffff], cyclehelmet: W.helmets, sunhat: [0xffffff] };
const HAIR_TILE: Partial<Record<HairKind, string>> = { beanie: 'fig_knit', cap: 'fig_cap', sunhat: 'fig_straw', hijab: 'fig_hijab', flatcap: 'fig_tweed', kufi: 'fig_knit', hardhat: 'fig_hardhat', cyclehelmet: 'fig_knit' };

/** The people of Soho. Each recipe is a silhouette plus a texture set: clothes only, never a behaviour. */
export const RECIPES: readonly Recipe[] = [
  { name: 'hoodie', weight: 8, torso: 'jacket', torsoTile: 'fig_hoodie', armTile: 'fig_sleeve', legTile: ['fig_jeans'], tops: [0x6a4238, 0x55604a, 0x7a6f50, 0x555a62, 0x46606a, 0x2a2c32], hairs: ['short', 'beanie', 'cap', 'afro', 'bun'] },
  { name: 'denim', weight: 7, torso: 'jacket', torsoTile: 'fig_denim', armTile: 'fig_sleeve', legTile: ['fig_jeans', 'fig_trousers'], tops: [0x3f5f8a, 0x2c4468, 0x1f2126, 0x8a5a38], hairs: ['short', 'bun', 'long', 'cap', 'afro'] },
  { name: 'suit', weight: 12, torso: 'jacket', torsoTile: 'fig_suit', armTile: 'fig_sleeve', legTile: ['fig_trousers'], tops: [0x23262e, 0x2d3648, 0x4b4d52, 0x3a322c, 0x1f2a24, 0x5a5348], matchLegs: true, hairs: ['short', 'short', 'bun', 'bob', 'long'], extras: ['briefcase', 'none', 'none', 'none'] },
  { name: 'dress', weight: 6, torso: 'dress', torsoTile: 'fig_dress', armTile: 'fig_shortsleeve', legTile: ['fig_tights', 'fig_barelegs'], tops: [0x7d3f47, 0x435f78, 0x55705f, 0x9a7a4c, 0x5f4f66, 0xb0a03c], hairs: ['long', 'bob', 'bun', 'afro'], extras: ['tote', 'none'], build: 0.88 },
  { name: 'coat', weight: 9, torso: 'coat', torsoTile: 'fig_coat', armTile: 'fig_sleeve', legTile: ['fig_trousers', 'fig_tights'], tops: [0xb08a5a, 0x2a2c32, 0x5a2f35, 0x44505a, 0x6a6a5a], hairs: ['bob', 'long', 'beanie', 'short', 'afro'] },
  { name: 'tourist', weight: 8, torso: 'jacket', torsoTile: 'fig_tshirt', armTile: 'fig_shortsleeve', legTile: ['fig_shorts', 'fig_jeans'], tops: [0xcfcabd, 0x8097a3, 0xb39a68, 0x9e6a5e], hairs: ['sunhat', 'cap', 'short', 'long'], pack: { chance: 0.6, ...PLAIN_PACK }, extras: ['camera', 'map', 'none'] },
  { name: 'windbreaker', weight: 8, torso: 'jacket', torsoTile: 'fig_windbreaker', armTile: 'fig_sleeve', legTile: ['fig_jeans', 'fig_trousers'], tops: [0xd8a13a, 0x3a8fb0, 0xc2503f, 0x5a9a5f, 0x8a5aa8], hairs: ['short', 'cap', 'bob', 'long'], pack: { chance: 0.5, ...PLAIN_PACK }, extras: ['camera', 'map', 'none', 'none'] },
  { name: 'puffer', weight: 7, torso: 'puffer', torsoTile: 'fig_puffer', armTile: 'fig_sleeve', legTile: ['fig_jeans', 'fig_tights'], tops: [0x1f2226, 0x7f3a33, 0x3a4c62, 0x5f6648], hairs: ['beanie', 'long', 'short', 'bun'] },
  { name: 'office', weight: 8, torso: 'jacket', torsoTile: 'fig_blouse', armTile: 'fig_sleeve', legTile: ['fig_trousers', 'fig_tights'], tops: [0x5a4a6e, 0x2f4a4a, 0x8a3f4f, 0x9a9a92], hairs: ['bob', 'bun', 'long', 'afro'], extras: ['tote', 'none'], build: 0.9 },
  { name: 'student', weight: 8, torso: 'jacket', torsoTile: 'fig_denim', armTile: 'fig_sleeve', legTile: ['fig_jeans'], tops: [0x7a8a5a, 0xa05a3a, 0x4a5a7a, 0x8a7a9a], hairs: ['long', 'short', 'beanie', 'bun', 'afro'], pack: { chance: 0.35, ...PLAIN_PACK }, extras: ['tote', 'none', 'none'] },
  { name: 'builder', weight: 6, torso: 'jacket', torsoTile: 'fig_hivis', armTile: 'fig_sleeve', legTile: ['fig_hivisleg'], tops: [0x33405a, 0x3a3d42], hairs: ['hardhat', 'hardhat', 'short', 'bun'], fixedHead: true, build: 1.02 },
  { name: 'elder', weight: 7, torso: 'coat', torsoTile: 'fig_coat', armTile: 'fig_sleeve', legTile: ['fig_trousers'], tops: [0x6a5a44, 0x4a4c48, 0x59483a, 0x2f3a4a], hairs: ['flatcap', 'flatcap', 'bob', 'short'], extras: ['shopping', 'none'], grey: true },
  { name: 'mayfair', weight: 4, torso: 'coat', torsoTile: 'fig_coat', armTile: 'fig_sleeve', legTile: ['fig_trousers', 'fig_tights'], tops: [0xd8cdb4, 0x1c2438, 0x8a6a48, 0x3f4a3a], hairs: ['long', 'bob', 'short', 'bun'], extras: ['dog', 'dog', 'shopping', 'none'] },
  { name: 'cyclist', weight: 3, torso: 'jacket', torsoTile: 'fig_lycra', armTile: 'fig_shortsleeve', legTile: ['fig_shorts', 'fig_tights'], tops: [0xc2503f, 0x3a6ab0, 0x2f2f33, 0xb8a03a], hairs: ['cyclehelmet'], fixedHead: true, build: 0.94 },
  { name: 'rider', weight: 5, torso: 'puffer', torsoTile: 'fig_puffer', armTile: 'fig_sleeve', legTile: ['fig_trousers', 'fig_jeans'], tops: [0x2a2d31, 0x3d4a5c, 0x4a4238], hairs: ['cyclehelmet', 'cap', 'beanie'], fixedHead: true, pack: { chance: 1, tile: 'fig_bag', scale: 1.45, colors: [0xd8663a, 0x3aa08a, 0x6a5ac0] } },
  { name: 'thobe', weight: 4, torso: 'robe', torsoTile: 'fig_thobe', armTile: 'fig_sleeve', legTile: ['fig_trousers'], tops: [0xf2eee2, 0xe0d8c4, 0x9a9488, 0x4a5058, 0xc9c4b4], hairs: ['short', 'short', 'kufi'] },
  { name: 'abaya', weight: 3, torso: 'robe', torsoTile: 'fig_thobe', armTile: 'fig_sleeve', legTile: ['fig_tights'], tops: [0x1f2024, 0x3a2f3f, 0x2c3f44, 0x5a4a3f], hairs: ['hijab'], fixedHead: true, extras: ['tote', 'none'], build: 0.9 },
  { name: 'kurta', weight: 4, torso: 'dress', torsoTile: 'fig_kurta', armTile: 'fig_sleeve', legTile: ['fig_trousers', 'fig_tights'], tops: [0x9a3f4f, 0x2f6a6a, 0x3f4f8a, 0xc08a3a, 0x5a3f6a], hairs: ['long', 'short', 'bun', 'hijab'], build: 0.94 },
];
const TOTAL_WEIGHT = RECIPES.reduce((n, r) => n + r.weight, 0);

const FEMININE: readonly HairKind[] = ['long', 'bob', 'bun', 'hijab'];
const LONG_LEGS: Record<string, string> = { fig_barelegs: 'fig_tights', fig_shorts: 'fig_trousers' };

const at = <T>(list: readonly T[], n: number): T => list[n % list.length]!;

/** Small stream of rolls from an appearance seed. Nothing here ever reaches the sim. */
function stream(seed: number): () => number {
  let a = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Weighted pick from [value, weight] pairs. */
function weighted<T>(list: readonly (readonly [T, number])[], r: number): T {
  let left = r * list.reduce((n, q) => n + q[1], 0);
  for (const [v, w] of list) {
    left -= w;
    if (left < 0) return v;
  }
  return list[list.length - 1]![0];
}

/** Stable outfit from a 16-bit appearance seed. */
export function pedOutfit(look: number): Outfit {
  const roll = stream(look);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
  let w = roll() * TOTAL_WEIGHT;
  const r = RECIPES.find((q) => (w -= q.weight) < 0) ?? RECIPES[0]!;
  const top = pick(r.tops);
  // Complexion: a spread of skin tones, each with the hair colours that go with it.
  const tone = weighted(W.complexions.map((c) => [c, c.weight] as const), roll());
  let hair = pick(r.hairs);
  // Scarves and caps are worn over any wardrobe, not only particular ones.
  const scarf = roll();
  if (!r.fixedHead && hair !== 'hijab' && hair !== 'kufi') {
    if (FEMININE.includes(hair) && scarf < W.hijabShare) hair = 'hijab';
    else if (hair === 'short' && scarf < W.kufiShare) hair = 'kufi';
  }
  if (hair === 'afro' && !tone.coily) hair = r.torso === 'dress' ? 'long' : 'short';
  const covered = hair === 'hijab';
  const grey = roll() < (r.grey ? 0.85 : W.greyShare);
  const feminine = FEMININE.includes(hair) || r.torso === 'dress';
  const face = weighted([['fig_face', 6], ['fig_face_glasses', 2], ['fig_face_beard', 2.4]] as const, roll());
  const leg = pick(r.legTile);
  const trousers = pick(W.trousers);
  const pack = r.pack && roll() < r.pack.chance ? pick(r.pack.colors) : null;
  const hats = HAT_COLORS[hair];
  return {
    torso: r.torso,
    torsoTile: r.torsoTile,
    armTile: covered && r.armTile === 'fig_shortsleeve' ? 'fig_sleeve' : r.armTile,
    legTile: covered ? LONG_LEGS[leg] ?? leg : leg,
    faceTile: face === 'fig_face_beard' && feminine ? 'fig_face' : face,
    hair,
    hairTile: HAIR_TILE[hair] ?? 'fig_hair',
    top,
    arms: top,
    legs: r.matchLegs ? top : trousers,
    hairColor: hats ? pick(hats) : grey ? pick(W.greys) : pick(tone.hairs),
    skin: pick(tone.skins),
    pack,
    packTile: r.pack?.tile ?? 'fig_pack',
    packScale: r.pack?.scale ?? 1,
    extra: r.extras ? pick(r.extras) : 'none',
    recipe: r.name,
    build: (r.build ?? 0.98) + roll() * 0.12 - 0.02,
    height: 0.93 + roll() * 0.12,
  };
}

/** Ned Weller, "Wash This": an invented parody character. Stained overall, plain respirator, theatrical dye. Not a likeness. */
export function nedOutfit(): Outfit {
  return {
    torso: 'jacket', torsoTile: 'fig_overall', armTile: 'fig_overall', legTile: 'fig_overallleg', faceTile: 'fig_face', hair: 'beanie', hairTile: 'fig_knit',
    top: 0xffffff, arms: 0xffffff, legs: 0xffffff, hairColor: 0x2f3a3f, skin: 0xe0b08c, pack: null, recipe: 'ned', build: 1.06, height: 1.01,
  };
}

/** The courier mate: a delivery rider in a plain slate jacket and a pale helmet. Unbranded: no colours or marks of any service. */
export function courierOutfit(): Outfit {
  return {
    torso: 'puffer', torsoTile: 'fig_puffer', armTile: 'fig_sleeve', legTile: 'fig_trousers', faceTile: 'fig_face', hair: 'cyclehelmet', hairTile: 'fig_knit',
    top: 0x4d535b, arms: 0x4d535b, legs: 0x23262e, hairColor: 0xd6cdbd, skin: 0xb98763, pack: null, recipe: 'courier', build: 1, height: 1,
  };
}

/** City Patrol: invented lime, teal and orange kit. */
export function patrolOutfit(slot: number, mounted: boolean): Outfit {
  return {
    torso: 'jacket',
    torsoTile: 'fig_patrol',
    armTile: 'fig_patrolarm',
    legTile: 'fig_patrolleg',
    faceTile: slot % 3 === 1 ? 'fig_face_beard' : slot % 3 === 2 ? 'fig_face_glasses' : 'fig_face',
    hair: mounted ? 'helmet' : 'cap',
    hairTile: mounted ? 'fig_helmet' : 'fig_patrolhat',
    top: 0xffffff,
    arms: 0xffffff,
    legs: 0xffffff,
    hairColor: 0xffffff,
    skin: at(POLICE_MODEL.skins, slot),
    pack: null,
    recipe: mounted ? 'patrol-mounted' : 'patrol',
    build: 1.08,
    height: 1.02,
  };
}

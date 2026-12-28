import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HEROES, SHOP_ROWS, SHOP_TYPE_IDS, STREET_NAMES, type ShopTypeId, boardOf, shopName, shopType, streetType, taggedType } from '../src/map/shops';
import { GRAND_FASCIAS, TILES, tileLayer } from '../src/map/tiles';
import { VENUE_NAMES, venueTiles } from '../src/map/venues';
import { NAV } from './harness';
import { paintTile } from '../scripts/lib/atlas';
import { PLATE_DIR, PLATE_KINDS, PLATE_SLOTS, boardPlate, shopPlate } from '../scripts/lib/plates';
import { encodePng } from '../scripts/lib/png';
import { STAGE } from '../src/map/stage';

describe('shop types', () => {
  it('each have a front, and boards for all their names', () => {
    for (const id of SHOP_TYPE_IDS) {
      expect(() => tileLayer(`sf_${id}`)).not.toThrow();
      shopType(id).names.forEach((name, i) => {
        const b = boardOf(id, i);
        expect(() => tileLayer(b.tile)).not.toThrow();
        expect(SHOP_ROWS[Number(b.tile.split('_')[1]) * 4 + b.row]).toEqual({ type: id, name });
      });
    }
  });
  it('fit in the texture array every WebGL 2 device must support', () => {
    expect(TILES.length).toBeLessThanOrEqual(256);
  });
  it('stay at 255 or under: a new venue tile is paid for by one nothing used (the van side)', () => {
    expect(TILES.length).toBeLessThanOrEqual(255);
    expect(TILES).not.toContain('veh_van_side');
  });
  it('follow the map where it knows, and the street where it does not', () => {
    expect(taggedType({ shop: 'musical_instrument' })).toBe('guitars');
    expect(taggedType({ amenity: 'pub' })).toBe('pub');
    expect(taggedType({ building: 'retail' })).toBeNull();
    const on = (street: string): Set<string> => new Set(Array.from({ length: 200 }, (_, i) => streetType(street, i / 200)));
    expect(on('Denmark Street').has('guitars')).toBe(true);
    expect(on('Oxford Street').has('guitars')).toBe(false);
    expect(on('Gerrard Street').has('chinese')).toBe(true);
    expect(on('A Street Nobody Listed').size).toBeGreaterThan(8);
    expect(STREET_NAMES.length).toBeGreaterThan(15);
  });
  it('look different from one another', () => {
    const mean = (id: string): number => paintTile(`sf_${id}`).rgb.reduce((n, v) => n + v, 0);
    expect(new Set(['books', 'pub', 'chinese', 'phones', 'bakery'].map(mean)).size).toBe(5);
  });
  it('give each name once', () => {
    const all = SHOP_TYPE_IDS.flatMap((id) => shopType(id).names);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('the hero set', () => {
  it('is all there, on a type of its own kind, or among the game\'s own shops', () => {
    for (const h of HEROES) expect(shopType(h.type).names, h.name).toContain(h.name);
    const venues = Object.values(VENUE_NAMES).flat();
    for (const name of ['SUGAR SPLINTERS', 'CLOUD & CROWN', 'CRACKED GLASS & CO.']) expect(venues).toContain(name);
    expect(HEROES.length + 3).toBe(26);
  });
  it('turns up where it belongs, about half the time', () => {
    const on = (type: ShopTypeId, street: string): string[] => Array.from({ length: 100 }, (_, i) => shopType(type).names[shopName(type, street, i / 100, i)]!);
    for (const h of HEROES) {
      const n = on(h.type, h.streets?.[0] ?? 'Anywhere').filter((x) => x === h.name).length;
      expect(n, h.name).toBeGreaterThan(45);
      expect(n, h.name).toBeLessThan(90);
    }
    expect(on('boutique', 'Kingly Street')).toContain('KINGLY CUT');
  });
  it('every hero has a street or a map tag that can bring it about', () => {
    const placed = new Set([...STREET_NAMES, 'Elsewhere'].flatMap((st) => Array.from({ length: 300 }, (_, i) => streetType(st, i / 300))));
    for (const h of HEROES) expect(placed.has(h.type), h.name).toBe(true);
  });
  it('reads differently in the window, kind by kind', () => {
    const room = (id: ShopTypeId): string => {
      const t = paintTile(`sf_${id}`);
      return Array.from({ length: 64 }, (_, k) => Math.round(t.rgb[((40 + (k >> 3) * 8) * 256 + (k & 7) * 30) * 3]! / 8)).join();
    };
    const kinds = [...new Set(HEROES.map((h) => h.type))];
    expect(new Set(kinds.map(room)).size).toBe(kinds.length);
  });
});

describe('ANGRY STEAKHOUSE and the clothes shop', () => {
  const MAIN = ['Oxford Street', 'Regent Street', 'Shaftesbury Avenue', 'Charing Cross Road', 'Tottenham Court Road'];
  const of = (k: string) => NAV.venues.filter((v) => v.kind === k);
  it('wear fronts the map already has: a restaurant and a value shop', () => {
    expect(venueTiles('ANGRY STEAKHOUSE').type).toBe('restaurant');
    expect(venueTiles("SOMEBODY ELSE'S COAT").type).toBe('value');
    for (const n of ['ANGRY STEAKHOUSE', "SOMEBODY ELSE'S COAT"]) expect(() => tileLayer(venueTiles(n).fascia)).not.toThrow();
  });
  it('three steakhouses, all on main streets', () => {
    expect(of('steak').map((v) => v.name)).toEqual(['ANGRY STEAKHOUSE', 'ANGRY STEAKHOUSE', 'ANGRY STEAKHOUSE']);
    for (const v of of('steak')) expect([...MAIN, 'Long Acre'], v.street).toContain(v.street);
  });
  it('three of the clothes shops: one on Oxford Street, one in Soho, one at Seven Dials', () => {
    expect(of('fashion').map((v) => v.name)).toEqual(["SOMEBODY ELSE'S COAT", "SOMEBODY ELSE'S COAT", "SOMEBODY ELSE'S COAT"]);
    expect(of('fashion').filter((v) => v.street === 'Oxford Street')).toHaveLength(1);
    expect(of('fashion').filter((v) => v.street !== 'Oxford Street' && !MAIN.includes(v.street))).toHaveLength(2);
  });
});

describe('plates', () => {
  it('have a slot for every hero kind, and change nothing until one is supplied', () => {
    const slots = new Set(Object.values(PLATE_SLOTS).map((q) => q.name));
    for (const h of HEROES) expect(slots.has(h.name), h.name).toBe(true);
    expect(slots.size).toBe(26);
    const readme = readFileSync('art/shopfronts/README.md', 'utf8');
    for (const k of Object.keys(PLATE_SLOTS)) expect(readme).toContain(`${k}/`);
    expect(shopPlate('books', () => undefined, 'art/nowhere')).toBe(false);
  });
  it('are graded into the palette when there is one', () => {
    const dir = mkdtempSync(join(tmpdir(), 'plates-'));
    const px = new Uint8Array(40 * 20 * 3).map((_, i) => [255, 40, 40][i % 3]!);
    mkdirSync(join(dir, 'lantern-books'));
    for (const f of ['window', 'fascia']) writeFileSync(join(dir, 'lantern-books', `${f}.png`), encodePng(40, 20, 3, px));
    const seen: number[] = [];
    expect(shopPlate('books', (_x, _y, c) => seen.push(c[0] - c[1]), dir)).toBe(true);
    expect(seen).toHaveLength(256 * 128);
    let board = 0;
    expect(boardPlate('LANTERN BOOKS', () => board++, dir)).toBe(true);
    expect(board).toBe(256 * 64);
    expect(seen[0]!).toBeGreaterThan(60); // still red
    expect(seen[0]!).toBeLessThan(170); // but not that red
  });
  it('are credited if any have been added', () => {
    const credit = readFileSync('ATTRIBUTION.md', 'utf8');
    for (const k of Object.keys(PLATE_SLOTS)) for (const f of PLATE_KINDS) if (existsSync(`${PLATE_DIR}/${k}/${f}.png`)) expect(credit).toContain(`${k}/${f}.png`);
  });
});

/** Real names that must never be on a shop. Not a list of what the game parodies: a list of what it must not say. */
const REAL = [
  'Primark', 'Zara', 'Uniqlo', 'H&M', 'Topshop', 'Next', 'Gap', 'Mango', 'Bershka', 'Weekday', 'Superdry', 'Levi', 'Nike', 'Adidas', 'Puma', 'JD Sports', 'Sports Direct', 'Lululemon', 'Foot Locker', 'Schuh', 'Clarks', 'Dr Martens', 'Dune',
  'Apple', 'Samsung', 'Microsoft', 'Currys', 'Vodafone', 'EE', 'O2', 'Carphone', 'Hamleys', 'Lego', 'Disney', 'Foyles', 'Waterstones', 'Blackwell', 'Stanfords', 'WHSmith', 'Boots', 'Superdrug', 'Holland & Barrett',
  'Selfridges', 'Liberty', 'John Lewis', 'Marks & Spencer', 'M&S', 'Debenhams', 'House of Fraser', 'Harrods', 'Fenwick', 'Fortnum', 'Muji', 'Cos', 'Arket', 'Tiffany', 'Mappin', 'Pandora', 'Swarovski', 'H Samuel', 'Ernest Jones',
  'Sephora', 'Lush', 'Mac', 'Charlotte Tilbury', 'Body Shop', "Kiehl's", 'Space NK', 'Pret', 'Eat', 'Itsu', 'Leon', 'Greggs', 'Costa', 'Starbucks', 'Nero', 'Black Sheep', 'Gail', "McDonald's", 'KFC', 'Burger King', 'Subway', 'Nando', 'Wagamama', 'Wasabi',
  'Wong Kei', 'Haidilao', 'Bubbleology', 'Chinatown Bakery', 'Kova', 'Reckless', 'Sister Ray', 'Sounds of the Universe', 'Phonica', 'HMV', 'Fopp', 'Ronnie Scott', 'Coach & Horses', 'French House', 'Dog & Duck', 'Wetherspoon', 'Palladium', 'Odeon', 'Cineworld', 'Vue', 'Barclays', 'HSBC', 'Lloyds', 'NatWest', 'Santander', 'Metro Bank', 'Specsavers', 'Vision Express', 'Tesco', 'Sainsbury', 'Co-op', 'Waitrose', 'Argos', 'TK Maxx', 'Underground', 'TfL',
];
/** Ordinary words that are only somebody's name when they are the whole of it. */
const WHOLE = ['Three', 'Next', 'Eat'];
const bites = (copy: string): string[] => REAL.concat('Three').filter((r) => (WHOLE.includes(r) ? copy.toLowerCase() === r.toLowerCase() : new RegExp(`(^|[^a-z0-9])${r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}('?s)?($|[^a-z0-9])`, 'i').test(copy)));

describe('no real chains', () => {
  it('in any shop copy: names, venues, grand fascias, plates and tips', () => {
    const copy = [...SHOP_TYPE_IDS.flatMap((id) => shopType(id).names), ...Object.values(VENUE_NAMES).flat(), ...GRAND_FASCIAS, ...HEROES.map((h) => h.name), ...Object.keys(PLATE_SLOTS), ...Object.values(PLATE_SLOTS).map((q) => q.name)];
    for (const name of copy) expect(bites(name), name).toEqual([]);
  });
  it('and the list would catch one', () => {
    expect(bites('PRIMARK')).toEqual(['Primark']);
    expect(bites("SELFRIDGES'S")).toEqual(['Selfridges']);
    expect(bites('THE BOOTS SHOP')).toEqual(['Boots']);
    expect(bites('FLEET SPORT')).toEqual([]);
  });
  it('nor painted into the atlas or written in the shop menus', () => {
    const plain = REAL.filter((r) => r.length > 5 && !['Subway', 'Underground', 'Microsoft'].includes(r) && !/^(Liberty|Pandora|Apple|Clarks|Black Sheep)$/.test(r));
    for (const file of ['scripts/lib/atlas.ts', 'src/map/shops.ts', 'src/map/venues.ts', 'src/map/tiles.ts', 'src/ui/shops.ts', 'src/ui/screens.ts', 'src/sim/barks.ts', `public/${STAGE.mapDir}/nav.json`]) {
      const text = readFileSync(file, 'utf8');
      for (const r of plain) expect(new RegExp(`\\b${r.replace(/[&.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text), `${r} in ${file}`).toBe(false);
    }
  });
  it('and the house rule is written down', () => {
    expect(readFileSync('CLAUDE.md', 'utf8')).toMatch(/Shopfronts are original parody brands, not real chains\./);
  });
});

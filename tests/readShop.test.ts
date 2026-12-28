import { describe, expect, it } from 'vitest';
import { type ShopTypeId, SHOP_TYPE_IDS, shopType } from '../src/map/shops';
import { VENUE_ROWS, venueTiles } from '../src/map/venues';
import { readShop } from '../src/slice/readShop';

const types = (o: Partial<Record<ShopTypeId, number>>): Map<ShopTypeId, number> => new Map(Object.entries(o) as [ShopTypeId, number][]);

// GFX-MAP, step 88: TEATOWEL HOUSE had a theatre's foyer behind it, and PLAIN CLOTH a bank: 262 of the town's shops.
describe('what a shop is, from what the map put on its front', () => {
  it('is what its board says, where a front has two shops\' tiles on it', () => {
    expect(readShop(types({ theatre: 6, gifts: 4 }), new Map([['BY NO APPOINTMENT', 2]]))).toEqual({ type: 'gifts', name: 'BY NO APPOINTMENT' });
  });
  it('and of two boards, the one that goes with most of the glass', () => {
    expect(readShop(types({ bank: 6, basics: 4 }), new Map([['PLAIN CLOTH', 2], ['NOW ONLY AN APP', 2]]))).toEqual({ type: 'bank', name: 'NOW ONLY AN APP' });
    expect(readShop(types({ bank: 6 }), new Map([['PLAIN CLOTH', 2], ['EYE SEE', 4]]))).toEqual({ type: 'optician', name: 'EYE SEE' });
  });
  it('with no board, what its glass shows; with neither, no shop', () => {
    expect(readShop(types({ cafe: 4, pub: 2 }), new Map())).toEqual({ type: 'cafe', name: null });
    expect(readShop(types({}), new Map())).toEqual({ type: null, name: null });
  });
  it('a venue\'s own board wins over a neighbour\'s', () => {
    const v = VENUE_ROWS.map((q) => q.name).find((n) => venueTiles(n).type && venueTiles(n).type !== 'chicken')!;
    expect(readShop(types({ chicken: 9 }), new Map([[shopType('chicken').names[0]!, 9], [v, 2]]))).toEqual({ type: venueTiles(v).type, name: v });
  });
  it('a palace\'s board leaves the kind to the glass', () => {
    expect(readShop(types({ department: 4 }), new Map([['WEST END HOUSE', 2]]))).toEqual({ type: 'department', name: 'WEST END HOUSE' });
  });
  it('never gives a name to another kind of shop', () => {
    for (const id of SHOP_TYPE_IDS) for (const name of shopType(id).names) expect(readShop(types({ pub: 9 }), new Map([[name, 1]])).type).toBe(id);
  });
});

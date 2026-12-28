import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUYERS, CARRY, OUTFITS, SHOPS, VEHICLE_RULES } from '../src/config';
import { VENUE_NAMES, VENUE_ROWS, venueTiles } from '../src/map/venues';
import { tileLayer } from '../src/map/tiles';
import { newProfile } from '../src/sim/profile';
import { frenzy, registerSnatch } from '../src/sim/score';
import { buyVape, sellPrice } from '../src/sim/shop';
import { canPuff, createVape, puff, tickVape, vapeScales } from '../src/sim/vape';
import type { MenuItem, MenuScreen } from '../src/ui/Menus';
import { shopScreen } from '../src/ui/shops';
import { DT, NAV, makeGame } from './harness';

describe('venues on the map', () => {
  const of = (k: string) => NAV.venues.filter((v) => v.kind === k);
  it('has sweet shops, vape shops, fences and the rest, with invented names only', () => {
    expect(of('candy').length).toBeGreaterThanOrEqual(5);
    expect(of('vape').length).toBeGreaterThanOrEqual(4);
    for (const k of ['repair', 'bikes', 'kebab', 'chippy', 'cafe', 'wash']) expect(of(k).length, k).toBeGreaterThan(0);
    for (const v of NAV.venues) expect(VENUE_NAMES[v.kind]).toContain(v.name);
    expect(new Set(of('candy').map((v) => v.name))).toEqual(new Set(VENUE_NAMES.candy));
    expect(new Set(of('vape').map((v) => v.name))).toEqual(new Set(VENUE_NAMES.vape));
  });
  it('every venue has tiles, is in bounds, and is apart from the others', () => {
    for (const r of VENUE_ROWS) for (const t of [venueTiles(r.name).type === null ? 'front_arcade' : `sf_${venueTiles(r.name).type}`, venueTiles(r.name).fascia]) expect(() => tileLayer(t)).not.toThrow();
    for (const v of NAV.venues) {
      expect(v.x).toBeGreaterThan(NAV.bounds.minX);
      expect(v.x).toBeLessThan(NAV.bounds.maxX);
      for (const o of NAV.venues) if (o.id !== v.id) expect(Math.hypot(o.x - v.x, o.z - v.z)).toBeGreaterThan(8);
    }
  });
  it('some sweet shops stand where the map has one', () => {
    // Placed from cached OSM shop tags (positions only); the rest are authored.
    expect(readFileSync('data/soho-overpass.json', 'utf8')).toMatch(/"shop":\s*"confectionery"/);
    expect(of('candy').some((v) => Math.hypot(v.x - 285, v.z - 226) < 45)).toBe(true);
  });
});

describe('selling', () => {
  it('pays by tier: sweets like battered ones, the repair shop pays best overall', () => {
    const p = (tier: 'battered' | 'standard' | 'flagship') => ({ tier, value: CARRY.tiers[tier].value });
    expect(sellPrice('candy', p('battered'))).toBeGreaterThan(sellPrice('repair', p('battered')) - 1);
    for (const t of ['standard', 'flagship'] as const) expect(sellPrice('repair', p(t))).toBeGreaterThan(sellPrice('candy', p(t)));
    expect(sellPrice('repair', p('flagship'))).toBe(Math.round(CARRY.tiers.flagship.value * SHOPS.fences.repair.flagship));
  });
  it('sellPrice takes a multiplier: 1.5 times at the buyer paying well, for every tier at both fences', () => {
    for (const kind of ['candy', 'repair'] as const) {
      for (const tier of ['battered', 'standard', 'flagship'] as const) {
        const ph = { tier, value: CARRY.tiers[tier].value };
        expect(sellPrice(kind, ph, 1)).toBe(sellPrice(kind, ph));
        expect(sellPrice(kind, ph, BUYERS.bonus)).toBe(Math.round(ph.value * SHOPS.fences[kind][tier] * 1.5));
        expect(sellPrice(kind, ph, BUYERS.bonus)).toBeGreaterThan(sellPrice(kind, ph));
      }
    }
  });
  it('no venue (-1) never counts as the favoured fence', () => {
    const { g } = makeGame();
    g.favoured = -1;
    registerSnatch(g.score, 0, 0, 'standard');
    const worth = g.score.bag.reduce((n, p) => n + sellPrice('candy', p), 0);
    const before = g.profile.cash;
    g.sell('candy', 'X');
    expect(g.profile.cash - before).toBe(worth);
  });
  it('banks the cash, and refuses a marked rider', () => {
    const { g } = makeGame();
    expect(g.sell('candy', 'X')).toBe('empty');
    registerSnatch(g.score, 0, 0, 'standard');
    g.mark = 10;
    expect(g.sell('candy', 'X')).toBe('marked');
    expect(g.score.phonesHeld).toBe(1);
    g.mark = 0;
    expect(g.sell('candy', 'X')).toBe('ok');
    expect(g.profile.cash).toBe(Math.round(CARRY.tiers.standard.value * frenzy(1, 0) * SHOPS.fences.candy.standard));
    expect(g.score.phonesHeld).toBe(0);
    expect(g.sell('cafe', 'X')).toBe('no');
  });
  it('holding use at a sweet shop opens its counter', () => {
    const { bike, run } = makeGame();
    const shop = NAV.venues.find((v) => v.kind === 'candy')!;
    bike.to(shop.x, shop.z);
    expect(run(VEHICLE_RULES.shopHold + 0.2, true).some((e) => e.type === 'open_shop' && e.venue === shop.id)).toBe(true);
  });
});

describe('vapes', () => {
  it('cost money and take a slot', () => {
    const p = newProfile();
    expect(buyVape(p)).toBe('poor');
    p.cash = 1000;
    for (let i = 0; i < SHOPS.vape.slots; i++) expect(buyVape(p)).toBe('ok');
    expect(buyVape(p)).toBe('owned');
    expect(p.cash).toBe(1000 - SHOPS.vape.price * SHOPS.vape.slots);
  });
  it('a buff, then a cough, then nothing, and no chaining', () => {
    const v = createVape();
    puff(v);
    expect(vapeScales(v).speed).toBeGreaterThan(1);
    expect(canPuff(v, 2)).toBe(false);
    let coughs = 0;
    for (let t = 0; t < SHOPS.vape.buff.time + 0.1; t += DT) if (tickVape(v, DT) === 'cough') coughs++;
    expect(v.phase).toBe('cough');
    expect(vapeScales(v).speed).toBeLessThan(1);
    expect(canPuff(v, 2)).toBe(false);
    for (let t = 0; t < SHOPS.vape.cough.time + 0.1; t += DT) if (tickVape(v, DT) === 'cough') coughs++;
    expect(coughs).toBeGreaterThan(2);
    expect(v.phase).toBe('none');
    expect(canPuff(v, 1)).toBe(true);
    expect(canPuff(v, 0)).toBe(false);
  });
  it('in play: quicker, then slower, and the stock goes down', () => {
    const { g, bike, run } = makeGame();
    g.profile.vapes = 1;
    g.step(DT, false, false, true);
    expect(g.profile.vapes).toBe(0);
    run(0.1);
    expect(bike.motion.speedScale).toBeCloseTo(SHOPS.vape.buff.speed);
    expect(g.pips().join()).toMatch(/FOGGED/);
    run(SHOPS.vape.buff.time);
    expect(bike.motion.speedScale).toBeCloseTo(SHOPS.vape.cough.speed);
    run(SHOPS.vape.cough.time + 0.2);
    expect(bike.motion.speedScale).toBe(1);
  });
});

describe('the clothes shop', () => {
  const premier = NAV.venues.filter((v) => v.kind === 'fashion');
  it('opens a counter when you ride up and hold E', () => {
    const v = premier[0]!;
    const { g, bike } = makeGame(() => false, v.x, v.z);
    bike.to(v.x, v.z);
    const events = [];
    for (let i = 0; i < 200; i++) {
      g.step(DT, false, true);
      events.push(...g.events);
    }
    expect(events.some((e) => e.type === 'open_shop' && e.venue === v.id)).toBe(true);
  });
  it('sells every outfit in the menu, and buying one puts it on and changes the description', () => {
    const v = premier[0]!;
    const { g } = makeGame();
    const p = newProfile();
    p.cash = 500;
    g.wanted.stars = 2;
    let screen: MenuScreen = shopScreen({ venue: v, profile: p, game: g, leave: () => {}, changed: (s, n) => void (screen = s(n)) })!;
    const row = (i: number): MenuItem => screen.items[i]!;
    expect(screen.items.map((i) => i.label)).toEqual([...OUTFITS.list.map((o) => o.name), 'Leave']);
    row(1).action!();
    expect(p.outfit).toBe('waxed');
    expect(p.cash).toBe(500 - 55);
    expect(g.disguise).toBe(OUTFITS.wearDisguise);
    expect(screen.items[1]!.tag).toEqual({ text: 'Wearing' });
    // A second change inside the cooldown is only clothes, and says why.
    row(0).action!();
    expect(row(0).tag).toBeDefined();
    expect(screen.subtitle).toMatch(/not caught up/);
    expect(g.disguise).toBe(OUTFITS.wearDisguise);
    // Poor: nothing changes.
    p.cash = 0;
    row(4).action!();
    expect(p.outfits).toEqual(['waxed', 'hoodie']);
    expect(JSON.stringify(screen)).not.toMatch(/!/);
  });
});

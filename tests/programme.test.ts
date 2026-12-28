import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../src/config';
import { Broadcast } from '../src/ui/broadcast';
import { type Running, onScreen } from '../src/ui/programme';
import { makeGame } from './harness';

const ride = (r: Partial<Running> = {}): Running => ({ time: 60, brief: false, phones: 0, taken: 0, stars: 0, combo: 0, charge: 1, boosting: false, canBuy: false, hungry: false, moneyAge: 99, ...r });
const count = (r: Running): number => Object.entries(onScreen(r)).filter(([k, on]) => on && k !== 'comment' && k !== 'advice').length;

describe('the programme', () => {
  it('opens on the title card and nothing else, whatever is in the bank', () => {
    for (const canBuy of [false, true]) expect(count(ride({ time: 1, canBuy }))).toBe(0);
  });
  it('brings things on one at a time, and nothing about Free Roam itself', () => {
    const at = (time: number): string => Object.entries(onScreen(ride({ time, canBuy: true }))).filter(([, on]) => on).map(([k]) => k).join(' ');
    expect(at(4)).toBe('figures rider');
    expect(at(5)).toBe('figures rider comment');
    expect(at(14)).toBe('figures rider comment');
    expect(at(17)).toBe('figures goal rider comment advice');
    expect(at(30)).toBe('figures goal rider ticker comment advice');
  });
  it('a quiet ride shows the money, the rider, the ticker and no more; each row comes with its reason', () => {
    expect(count(ride())).toBe(3);
    expect(onScreen(ride({ phones: 1, taken: 1 })).bag).toBe(true);
    expect(onScreen(ride({ stars: 1 })).interest).toBe(true);
    expect(onScreen(ride({ combo: 2 })).combo).toBe(true);
    expect(onScreen(ride({ charge: 0.4 })).boost).toBe(true);
    expect(onScreen(ride({ moneyAge: 1 })).goal).toBe(true);
    expect(onScreen(ride({ brief: true, time: 0 })).mission).toBe(true);
  });
  it('the food hint shows for a hurt rider who cannot afford a ride, and is off when not hungry', () => {
    expect(onScreen(ride({ hungry: true, canBuy: false, moneyAge: 99 })).goal).toBe(true);
    expect(onScreen(ride({ hungry: false, canBuy: false, moneyAge: 99 })).goal).toBe(false);
  });
  it('gives no advice with the Patrol about', () => {
    expect(onScreen(ride({ stars: 2 })).advice).toBe(false);
  });
  it('rows that are hidden stay hidden: no style shows them again', () => {
    const html = readFileSync('index.html', 'utf8');
    for (const id of ['hud-bag-row', 'hud-interest-row', 'hud-combo-row', 'hud-goal']) expect(html).toMatch(new RegExp(`id="${id}"[^>]* hidden`));
    expect(html).toMatch(/\[hidden\] \{\s*display: none !important/);
    expect(html).not.toMatch(/#hud-combo-row\.on/);
  });
});

describe('the commentator', () => {
  it('waits for a quiet moment to begin, and keeps the line meanwhile', () => {
    const b = new Broadcast();
    const s = { street: 'Regent Street', hours: 15, stars: 0, taken: 0, bag: 0 };
    b.open(s);
    const line = b.line;
    for (let i = 0; i < 60 * 10; i++) b.step(1 / 60, s, true);
    expect(b.line).toBe(line);
    for (let i = 0; i < 60 * 6; i++) b.step(1 / 60, s);
    expect(b.line).not.toBe(line);
  });
});

describe('what to buy next', () => {
  it('is a step up from the best ride owned, or nothing', () => {
    const { g } = makeGame();
    g.profile.cash = 99999;
    g.profile.owned = ['bicycle', 'motorbike'];
    expect(g.nextRide()).toBeNull();
    g.profile.owned = ['bicycle', 'ebike'];
    expect(g.nextRide()?.id).toBe('motorbike');
    const prices = Object.values(VEHICLES).map((v) => v.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });
});

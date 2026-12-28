import { describe, expect, it } from 'vitest';
import { DISGUISE, OUTFITS } from '../src/config';
import { PALETTE } from '../src/palette';
import { buyOutfit, outfitColour, wearOutfit } from '../src/sim/outfits';
import { newProfile, repairProfile } from '../src/sim/profile';
import { addHeat } from '../src/sim/wanted';
import type { GameEvent } from '../src/sim/events';
import { makeGame } from './harness';

describe('outfits (GP-CLOTHES)', () => {
  it('has five, priced 30 to 120, from the palette, in the deadpan voice', () => {
    expect(OUTFITS.list).toHaveLength(5);
    const palette = new Set<number>(Object.values(PALETTE).filter((v) => typeof v === 'number') as number[]);
    for (const o of OUTFITS.list) {
      expect(o.price).toBeGreaterThanOrEqual(30);
      expect(o.price).toBeLessThanOrEqual(120);
      expect(palette.has(o.colour), o.id).toBe(true);
      expect(o.name).not.toMatch(/!|\b(he|she)\b/i);
    }
    expect(Math.min(...OUTFITS.list.map((o) => o.price))).toBe(30);
    expect(Math.max(...OUTFITS.list.map((o) => o.price))).toBe(120);
    expect(OUTFITS.wearDisguise).toBe(DISGUISE.jacket);
  });
  it('too little cash is poor and changes nothing', () => {
    const p = newProfile();
    p.cash = 29;
    expect(buyOutfit(p, 'hoodie')).toBe('poor');
    expect(p).toEqual({ ...newProfile(), cash: 29 });
  });
  it('buying takes the money, keeps it and wears it; wearing one you own is free', () => {
    const p = newProfile();
    p.cash = 200;
    expect(buyOutfit(p, 'hoodie')).toBe('ok');
    expect(p.cash).toBe(170);
    expect(p.outfits).toEqual(['hoodie']);
    expect(p.outfit).toBe('hoodie');
    expect(buyOutfit(p, 'hoodie')).toBe('owned');
    expect(buyOutfit(p, 'waxed')).toBe('ok');
    expect(wearOutfit(p, 'hoodie')).toBe(true);
    expect(p.outfit).toBe('hoodie');
    expect(p.cash).toBe(170 - 55);
    expect(wearOutfit(p, 'coat')).toBe(false);
    expect(outfitColour(p)).toBe(OUTFITS.list[0]!.colour);
    expect(outfitColour(newProfile())).toBeNull();
  });
  it('an old profile repairs to nothing worn, and unknown ids are dropped', () => {
    const old = repairProfile({ cash: 50, vehicle: 'bicycle' });
    expect(old.outfits).toEqual([]);
    expect(old.outfit).toBeNull();
    const odd = repairProfile({ outfits: ['hoodie', 'nonsense', 7 as unknown as string, 'hoodie'], outfit: 'nonsense' });
    expect(odd.outfits).toEqual(['hoodie']);
    expect(odd.outfit).toBeNull();
    expect(repairProfile({ outfits: ['hoodie'], outfit: 'coat' }).outfit).toBeNull(); // worn but not owned
    expect(repairProfile({ outfits: ['coat'], outfit: 'coat' }).outfit).toBe('coat');
  });
  it('changing at three stars unseen keeps 60% of the heat and says so', () => {
    const { g, run } = makeGame();
    g.wanted.stars = 3;
    addHeat(g.wanted, 100);
    g.wanted.seen = false;
    const heat = g.wanted.heat;
    g.newDescription('outfit');
    const events: GameEvent[] = [...g.events];
    expect(g.wanted.heat).toBeCloseTo(heat * DISGUISE.heatKeep);
    expect(g.disguise).toBe(OUTFITS.wearDisguise);
    expect(events.some((e) => e.type === 'disguise' && e.how === 'outfit')).toBe(true);
    g.wanted.stars = 3;
    const stillThree = run(0.1);
    void stillThree;
    expect(g.police.sightScale).toBeLessThan(0.5);
  });
  it('at four and five stars nobody is fooled', () => {
    const { g, run } = makeGame();
    g.newDescription('outfit');
    for (const stars of [4, 5]) {
      g.wanted.stars = stars;
      g.wanted.heat = 400;
      run(0.1);
      expect(g.police.sightScale).toBeGreaterThan(0.9);
    }
  });
  it('lasts like the jacket, and runs out', () => {
    const { g, run } = makeGame();
    g.newDescription('outfit');
    run(OUTFITS.wearDisguise + 1);
    expect(g.disguise).toBe(0);
  });
  it('a second change inside the cooldown is only clothes; one after it counts again', () => {
    const { g, run } = makeGame();
    g.wanted.stars = 2;
    addHeat(g.wanted, 100);
    g.wanted.seen = false;
    expect(g.changeOutfit()).toBe('disguised');
    const heat = g.wanted.heat;
    const left = g.disguise;
    const events = g.events.filter((e) => e.type === 'disguise').length;
    expect(g.changeOutfit()).toBe('waiting');
    expect(g.wanted.heat).toBe(heat);
    expect(g.disguise).toBe(left);
    expect(g.events.filter((e) => e.type === 'disguise').length).toBe(events);
    g.wanted.stars = 2;
    run(DISGUISE.outfitCooldown + 1);
    g.wanted.stars = 2;
    g.wanted.seen = false;
    expect(g.changeOutfit()).toBe('disguised');
    expect(g.disguise).toBe(OUTFITS.wearDisguise);
  });
  it('shares the wait with the stash hood, and costs nothing to change when nobody is looking', () => {
    const { g } = makeGame();
    expect(g.changeOutfit()).toBe('plain');
    expect(g.changeOutfit()).toBe('plain'); // no wait was spent
    g.wanted.stars = 2;
    expect(g.changeOutfit()).toBe('disguised');
    // The stash hood draws on the same wait: set it by hand the way a stash use does.
    const priv = g as unknown as { outfitWait: number };
    expect(priv.outfitWait).toBe(DISGUISE.outfitCooldown);
    priv.outfitWait = 0;
    expect(g.changeOutfit()).toBe('disguised');
    priv.outfitWait = 30;
    expect(g.changeOutfit()).toBe('waiting');
  });
});

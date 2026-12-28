import { describe, expect, it } from 'vitest';
import { FOOD } from '../src/config';
import { eat } from '../src/sim/food';
import { newProfile } from '../src/sim/profile';
import { createCondition } from '../src/sim/condition';
import { DT, NAV, makeGame } from './harness';

const chippy = NAV.venues.find((v) => v.kind === 'chippy')!;
const steak = NAV.venues.find((v) => v.kind === 'steak');

describe('food', () => {
  it('a chippy meal at 50 with £10 heals to 85 and costs £8', () => {
    const p = { ...newProfile(), cash: 10 };
    const c = createCondition(50);
    expect(eat(p, c, 'chippy')).toBe('ok');
    expect(c.value).toBe(85);
    expect(p.cash).toBe(2);
  });

  it('nobody charges the full', () => {
    const p = { ...newProfile(), cash: 10 };
    const c = createCondition(100);
    expect(eat(p, c, 'chippy')).toBe('full');
    expect(p.cash).toBe(10);
  });

  it('nobody feeds the poor', () => {
    const p = { ...newProfile(), cash: 3 };
    const c = createCondition(50);
    expect(eat(p, c, 'chippy')).toBe('poor');
    expect(c.value).toBe(50);
    expect(p.cash).toBe(3);
  });

  it('the steak puts a rider right', () => {
    const p = { ...newProfile(), cash: 100 };
    const c = createCondition(10);
    expect(eat(p, c, 'steak')).toBe('ok');
    expect(c.value).toBe(100);
    expect(p.cash).toBe(60);
  });

  it('standing at a chippy offers a meal, and holding it feeds the rider', () => {
    const { g, bike } = makeGame();
    bike.to(chippy.x, chippy.z);
    g.profile.cash = 20;
    g.condition.value = 40;
    g.step(DT, false, false);
    expect(g.interaction.offer?.label).toBe(`EAT AT ${chippy.name}: £${FOOD.chippy.price}`);
    expect(g.interaction.offer?.blocked).toBeUndefined();
    const ev: string[] = [];
    for (let i = 0; i < 120; i++) { g.step(DT, false, true); ev.push(...g.events.map((e) => e.type)); }
    expect(ev).toContain('ate');
    expect(g.condition.value).toBe(40 + FOOD.chippy.heal);
    expect(g.profile.cash).toBe(20 - FOOD.chippy.price);
  });

  it('is blocked at full, when poor, and above the star limit', () => {
    const { g, bike } = makeGame();
    bike.to(chippy.x, chippy.z);
    g.profile.cash = 20;
    g.step(DT, false, false);
    expect(g.interaction.offer?.blocked).toBe('YOU ARE NOT HUNGRY');
    g.condition.value = 40;
    g.profile.cash = 1;
    g.step(DT, false, false);
    expect(g.interaction.offer?.blocked).toBe('NOT ENOUGH IN THE BANK');
    g.profile.cash = 20;
    g.wanted.stars = FOOD.maxStars + 1;
    g.step(DT, false, false);
    expect(g.interaction.offer?.blocked).toBe('THE KITCHEN WILL NOT SERVE YOU IN THAT STATE');
  });

  it('the steakhouse serves a full plate: £40, held 3 s, condition back to 100', () => {
    expect(steak).toBeDefined();
    const { g, bike } = makeGame();
    bike.to(steak!.x, steak!.z);
    g.profile.cash = 50;
    g.condition.value = 10;
    g.step(DT, false, false);
    expect(g.interaction.offer?.label).toBe('EAT AT ANGRY STEAKHOUSE: £40');
    expect(g.interaction.offer?.hold).toBe(FOOD.steak.hold);
    expect(g.interaction.offer?.blocked).toBeUndefined();
    for (let i = 0; i < Math.ceil(FOOD.steak.hold / DT) + 20; i++) g.step(DT, false, true);
    expect(g.condition.value).toBe(100);
    expect(g.profile.cash).toBe(10);
  });

  it('a hungry rider is pointed at the steakhouse only with £40 to spend', () => {
    const { g, bike } = makeGame();
    bike.to(steak!.x, steak!.z);
    g.condition.value = 20;
    g.profile.cash = 10;
    expect(g.hungryFor()?.kind).not.toBe('steak');
    g.profile.cash = 40;
    expect(g.hungryFor()?.kind).toBe('steak');
  });
});

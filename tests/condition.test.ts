import { describe, expect, it } from 'vitest';
import { CARRY } from '../src/config';
import {
  conditionSpeedScale, conditionWord, createCondition, damageFor, fineFor, heal, hurt, rest,
} from '../src/sim/condition';

describe('condition', () => {
  it('damage by cause', () => {
    expect(damageFor('traffic', CARRY.knockSpeed)).toBe(20);
    expect(damageFor('traffic', CARRY.knockSpeed + 5)).toBe(30);
    expect(damageFor('traffic', 99)).toBe(35);
    expect(damageFor('hero', 0)).toBe(15);
    expect(damageFor('patrol', 0)).toBe(30);
    expect(damageFor('dog', 0)).toBe(25);
    expect(damageFor('wall', 0)).toBe(8);
  });

  it('hurt and heal', () => {
    const a = createCondition(20);
    expect(hurt(a, 25)).toBe(true);
    expect(a.value).toBe(0);
    const b = createCondition();
    expect(hurt(b, 15)).toBe(false);
    expect(b.value).toBe(85);
    const c = createCondition(90);
    expect(heal(c, 35)).toBe(10);
    expect(c.value).toBe(100);
  });

  it('rest heals slowly, up to the cap only', () => {
    const a = createCondition(40);
    rest(a, 10, true);
    expect(a.value).toBeCloseTo(47);
    const b = createCondition(49);
    rest(b, 10, true);
    expect(b.value).toBe(50);
    const c = createCondition(40);
    rest(c, 2, true);
    rest(c, 1, false);
    expect(c.still).toBe(0);
    expect(c.value).toBe(40);
    const d = createCondition(70);
    rest(d, 10, true);
    expect(d.value).toBe(70);
  });

  it('words and speed', () => {
    const words: [number, string][] = [[100, 'Fine'], [75, 'Fine'], [74, 'Bruised'], [50, 'Bruised'], [49, 'Battered'], [25, 'Battered'], [24, 'Critical']];
    for (const [v, w] of words) expect(conditionWord(v)).toBe(w);
    expect(conditionSpeedScale(24)).toBe(0.85);
    expect(conditionSpeedScale(25)).toBe(1);
  });

  it('fine', () => {
    expect(fineFor(0)).toBe(0);
    expect(fineFor(95)).toBe(9);
    expect(fineFor(1000)).toBe(100);
    expect(fineFor(5000)).toBe(150);
  });
});

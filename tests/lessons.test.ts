import { describe, expect, it } from 'vitest';
import { Lessons, type LessonView } from '../src/ui/lessons';

const view = (v: Partial<LessonView> = {}): LessonView => ({ airTime: 10, inReach: false, phones: 0, stars: 0, canThrow: false, items: 0, ...v });

describe('first-ride lessons (FB-1211-7)', () => {
  it('starts with the snatch, once a ride, until it is done', () => {
    const l = new Lessons(new Set());
    expect(l.next(view({ airTime: 1 }))).toBeNull();
    expect(l.next(view())?.id).toBe('snatch');
    expect(l.next(view())).toBeNull();
    l.reset();
    expect(l.next(view())?.id).toBe('snatch');
    expect(l.learn({ type: 'snatch', x: 0, z: 0, gain: 5, combo: 1, witnesses: 0, tier: 'battered' })).toEqual(['snatch']);
    l.reset();
    expect(l.next(view())).toBeNull();
  });

  it('teaches banking when the bag fills, then the double tap', () => {
    const l = new Lessons(new Set(['snatch']));
    expect(l.next(view({ phones: 2 }))).toBeNull();
    expect(l.next(view({ phones: 3 }))?.id).toBe('bank');
    l.learn({ type: 'banked', phones: 3, cash: 100, bonus: 0, where: 'x' });
    expect(l.next(view({ inReach: true }))?.id).toBe('double');
  });

  it('says how to escape at once at the first star, and the throw after that', () => {
    const l = new Lessons(new Set(['snatch']));
    const first = l.next(view({ stars: 1, canThrow: true }));
    expect(first).toMatchObject({ id: 'escape', urgent: true });
    expect(l.next(view({ stars: 1, canThrow: true }))).toBeNull();
    l.learn({ type: 'escaped' });
    l.reset();
    expect(l.next(view({ stars: 1, canThrow: true }))?.id).toBe('throw');
  });

  it('says what a thing found is for, before the throw, which the same key would not do', () => {
    const l = new Lessons(new Set(['snatch', 'escape']));
    expect(l.next(view({ stars: 1, canThrow: true, items: 1 }))?.id).toBe('item');
    l.reset();
    expect(l.learn({ type: 'item_used', kind: 'banana', x: 0, z: 0 })).toEqual(['item']);
    expect(l.next(view({ stars: 1, canThrow: true, items: 1 }))?.id).not.toBe('throw');
    l.reset();
    expect(l.next(view({ stars: 1, canThrow: true }))?.id).toBe('throw');
  });

  it('a first snatch that is a double teaches both', () => {
    const l = new Lessons(new Set());
    expect(l.learn({ type: 'snatch', x: 0, z: 0, gain: 5, combo: 1, witnesses: 0, tier: 'battered', double: true })).toEqual(['snatch', 'double']);
    expect(l.learn({ type: 'snatch', x: 0, z: 0, gain: 5, combo: 1, witnesses: 0, tier: 'battered' })).toEqual([]);
  });

  it('never exclaims and never says he or she', () => {
    const l = new Lessons(new Set());
    const all = ['snatch', 'bank', 'double', 'escape', 'throw', 'stunt', 'item'];
    const texts: string[] = [];
    const v = [view(), view({ phones: 3 }), view({ inReach: true }), view({ stars: 1 }), view({ stars: 1, canThrow: true }), view({ airTime: 60 }), view({ items: 1 })];
    for (let i = 0; i < 6; i++) for (const s of v) { const n = l.next(s); if (n) { texts.push(n.text); l.learn(n.id === 'snatch' ? { type: 'snatch', x: 0, z: 0, gain: 1, combo: 1, witnesses: 0, tier: 'battered' } : n.id === 'bank' ? { type: 'banked', phones: 1, cash: 1, bonus: 0, where: '' } : n.id === 'escape' ? { type: 'escaped' } : n.id === 'throw' ? { type: 'thrown', x: 0, z: 0 } : n.id === 'stunt' ? { type: 'hop' } : n.id === 'item' ? { type: 'item_used', kind: 'feed', x: 0, z: 0 } : { type: 'snatch', x: 0, z: 0, gain: 1, combo: 1, witnesses: 0, tier: 'battered', double: true }); } }
    expect(texts.length).toBe(all.length);
    for (const t of texts) {
      expect(t).not.toMatch(/!/);
      expect(t).not.toMatch(/\b(he|she|him|her|his|hers)\b/i);
    }
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../src/ui/settings';
import { useButton } from '../src/ui/words';
import { TOUCH_PAD } from '../src/config';
import { byHand, pointers } from '../src/core/device';
import { handThrottle, mapBikeInput, type RawControls } from '../src/sim/controls';
import { ITEM_KINDS } from '../src/sim/items';
import { MATCH_KINDS } from '../src/sim/matchItems';
import { HANDS, howToPages } from '../src/ui/howto';
import { foundText } from '../src/ui/itemWords';
import { Lessons } from '../src/ui/lessons';
import { thumb } from '../src/ui/touch';

const page = readFileSync('index.html', 'utf8');
const none: RawControls = { up: false, down: false, left: false, right: false, handbrake: false, shift: false, stickX: 0, rt: 0, lt: 0, padA: 0, padBoost: 0 };
const KEYS = /\b(press|Esc|Enter|Space|Shift|WASD)\b|\b[XEFVR]\b/i;

describe('played with the thumbs (MOBILE, D-053)', () => {
  it('is for a finger with no mouse, not for a laptop with a touch screen', () => {
    expect(byHand(pointers((q) => q === '(pointer: coarse)'))).toBe(true);
    expect(byHand(pointers((q) => q === '(any-pointer: fine)'))).toBe(false);
    expect(byHand(pointers(() => true))).toBe(false);
  });

  it('steers by how far the thumb has slid, gently near the middle, and never past full', () => {
    expect(thumb(0, 0).x).toBe(0);
    expect(Math.abs(thumb(TOUCH_PAD.reach * TOUCH_PAD.dead * 0.9, 0).x)).toBe(0);
    expect(thumb(TOUCH_PAD.reach / 2, 0).x).toBeLessThan(0.5);
    expect(thumb(TOUCH_PAD.reach * 4, 0).x).toBe(1);
    expect(thumb(-TOUCH_PAD.reach, 0).x).toBe(-1);
    expect(thumb(0, TOUCH_PAD.reach).y).toBe(-1);
  });

  it('does not take a thumb swinging across for one pulled back (D-055)', () => {
    const r = TOUCH_PAD.reach;
    expect(thumb(r, r * 0.7).y).toBe(0);
    expect(thumb(r, r).y).toBe(-1);
    expect(thumb(0, r * 0.7).y).toBeLessThan(-TOUCH_PAD.brake);
  });

  it('draws no stick, and has what is done on one side and what is held on the other', () => {
    expect(page).not.toMatch(/touch-(rail|knob)/);
    for (const id of ['take', 'stunt', 'boost']) expect(page).toContain(`id="touch-${id}" class="act"`);
    for (const id of ['throw', 'vape']) expect(page).toContain(`id="touch-${id}" class="gear"`);
    const [take, item] = ['Take', 'Item'].map((c) => HANDS.find((h) => h.cap === c)!);
    // D-058: what is done is on the left to begin with, on the page and in How to play; Settings has it the other way round.
    expect(item!.x).toBeGreaterThan(take!.x);
    expect(defaultSettings().actsRight).toBe(false);
    expect(page).toMatch(/#touch \.act,\s*body\.touch #use:not\(\.blocked\) \{\s*left: calc/);
    expect(page).toMatch(/body\.touch\.acts-right #touch \.act,/);
  });

  it('has a button for what can be used here: a word and a picture (D-058)', () => {
    const word = (id: string, label: string): string => useButton({ id, label }).word;
    expect(word('stash:1,2', 'STASH 12 PHONES (+40%): THE BACK ROOM')).toBe('Stash 12');
    expect(word('stash:courier', 'STASH 1 PHONE: A COURIER')).toBe('Stash 1');
    expect(word('food:7', 'EAT AT THE CAFF: £6')).toBe('Eat £6');
    expect([word('shop:3', 'BIKES'), word('wash:fountain', 'SCRUB'), word('tube-1', 'DOWN TO X')]).toEqual(['Shop', 'Wash', 'Go down']);
    expect(page).toContain('id="use-word"');
  });

  it('goes by itself, brakes when pulled back, and stays where something can be used', () => {
    const out = { waits: false, still: false };
    expect(handThrottle({ thumb: null, ...out })).toEqual({ throttle: 1, brake: 0 });
    expect(handThrottle({ thumb: { x: 0.4, y: 0 }, ...out })).toEqual({ throttle: 1, brake: 0 });
    expect(handThrottle({ thumb: { x: 0, y: -1 }, ...out })).toEqual({ throttle: 0, brake: 1 });
    expect(handThrottle({ thumb: null, waits: true, still: true }).throttle).toBe(0);
    expect(handThrottle({ thumb: { x: 0, y: -1 }, waits: true, still: true })).toEqual({ throttle: 0, brake: 0 });
    expect(handThrottle({ thumb: { x: 0, y: 0 }, waits: true, still: true }).throttle).toBe(1);
  });

  it('leaves a keyboard and a gamepad as they were', () => {
    expect(mapBikeInput(none)).toMatchObject({ throttle: 0, brake: 0, steer: 0 });
    expect(mapBikeInput({ ...none, hand: { thumb: { x: -0.5, y: 0 }, waits: false, still: false } })).toMatchObject({ throttle: 1, steer: -0.5 });
  });

  it('has every button it shows and explains', () => {
    for (const key of ['KeyE', 'Space', 'ShiftLeft', 'KeyX', 'KeyF', 'KeyP', 'KeyR', 'Enter', 'KeyV']) expect(page).toContain(`data-key="${key}"`);
    for (const h of HANDS.filter((q) => q.cap !== 'Item')) expect(page).toContain(`>${h.cap}</button>`);
  });

  it('has a picture of every item, taken beforehand (`npm run item-pictures`)', () => {
    for (const k of [...ITEM_KINDS, ...MATCH_KINDS]) expect(existsSync(`public/assets/items/${k}.png`), k).toBe(true);
  });

  it('never names a key there is not', () => {
    for (const k of [...ITEM_KINDS, ...MATCH_KINDS]) expect(foundText(k, 'touch')).not.toMatch(/\bX\b/);
    const lessons = new Lessons(new Set(), 'touch');
    expect(lessons.next({ airTime: 10, inReach: false, phones: 0, stars: 0, canThrow: false, items: 0 })!.text).not.toMatch(KEYS);
    for (const p of howToPages('touch', {})) for (const c of p.cards ?? []) for (const k of c.keys ?? []) expect(k).not.toMatch(/^[A-Z]$|^Space$|pad/);
  });
});

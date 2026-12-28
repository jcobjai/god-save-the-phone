import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ITEM_KINDS } from '../src/sim/items';
import { MATCH_KINDS } from '../src/sim/matchItems';
import { PAD } from '../src/sim/controls';
import { missionDef, startMission } from '../src/sim/missions';
import { BUTTONS, KEYS, type HowCard, howToPages } from '../src/ui/howto';
import { type MenuActions, helpScreen, pauseScreen, titleScreen } from '../src/ui/screens';

/** FB-1226-2 (Leo): "too wordy, need some graphic". */
const words = (s: string): number => s.split(/\s+/).filter(Boolean).length;
const both = (['keys', 'pad', 'touch'] as const).map((d) => howToPages(d, {}));
const cards = (pages: (typeof both)[number]): HowCard[] => pages.flatMap((p) => [...(p.cards ?? []), ...(p.small ?? [])]);

describe('How to play', () => {
  it('is pictures with a few words, never paragraphs', () => {
    for (const pages of both) {
      for (const c of cards(pages)) expect(words(`${c.head} ${c.text}`), c.head).toBeLessThanOrEqual(9);
      for (const s of pages.flatMap((p) => p.signs ?? [])) expect(words(`${s.label} ${s.note ?? ''}`), s.label).toBeLessThanOrEqual(5);
      for (const p of pages) expect(p.drawing || p.cards, p.name).toBeTruthy();
      expect(JSON.stringify(pages.map(({ drawing: _, ...rest }) => rest))).not.toMatch(/!(?!=)/);
    }
    expect(helpScreen({ device: () => 'keys', itemPictures: () => ({}) } as unknown as MenuActions, () => undefined).body).toBeUndefined();
  });

  it('has every photograph it asks for, and all the items', () => {
    for (const c of cards(both[0]!)) if (c.photo) expect(existsSync(`public/assets/howto/${c.photo}.jpg`), c.photo).toBe(true);
    expect(both[0]!.flatMap((p) => p.small ?? []).length).toBe(ITEM_KINDS.length + MATCH_KINDS.length);
  });

  it('shows every control, on the keys or on the pad', () => {
    expect(KEYS.map((k) => k.cap).sort()).toEqual(['A', 'C', 'D', 'E', 'Esc', 'F', 'Q', 'R', 'S', 'Shift', 'Space', 'V', 'W', 'X']);
    const caps = BUTTONS.map((b) => b.cap.toLowerCase().replace('d-pad ', ''));
    for (const c of ['rt', 'lt', 'rb', 'lb', 'a', 'b', 'x', 'up', 'down', 'start', 'back']) {
      expect(PAD).toHaveProperty(c);
      expect(caps).toContain(c);
    }
    const [keys, pad] = both.map((p) => p[1]!.drawing!);
    expect(keys).toContain('Handbrake');
    expect(keys).not.toContain('D-pad');
    expect(pad).toContain('D-pad down');
  });

  it('opens from the title and from the pause, and goes back to where it was', () => {
    const shown: string[] = [];
    const a = { device: () => 'keys', itemPictures: () => ({}), newcomer: () => false, show: (s: { title: string }) => shown.push(s.title) } as unknown as MenuActions;
    for (const from of [titleScreen(a), pauseScreen(a, missionDef('free'), startMission('free'))]) {
      from.items.find((i) => i.label === 'How to play')!.action!();
      expect(shown.pop()).toBe('How to play');
      helpScreen(a, () => a.show(from)).onBack!();
      expect(shown.pop()).toBe(from.title);
    }
  });
});

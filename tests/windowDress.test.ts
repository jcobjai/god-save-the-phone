import { describe, expect, it } from 'vitest';
import { WINDOWS } from '../src/config';
import { Rng } from '../src/core/rng';
import { sash } from '../src/slice/facade';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 149: what hangs in a window was drawn as dark as the room behind it, so by day every pane of every house was the same black.
const windows = Array.from({ length: 200 }, (_, i) => {
  const k = new Kit();
  sash(k, { x: 0, y: 1, w: 1.1, h: 1.9 }, { dress: 'flat', panes: [3, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff } as never, new Rng(i + 1));
  return new Map(k.pack(false).map((p) => [p.name, p.position]));
});
const KINDS = ['slats', 'slatsLit', 'drape', 'drapeLit'];
const hung = windows.filter((w) => KINDS.some((n) => w.has(n)));

describe('what hangs in a window', () => {
  it('is there in most of them, and not in all', () => {
    expect(hung.length / 200).toBeGreaterThan(0.6);
    expect(hung.length / 200).toBeLessThan(0.9);
  });
  it('hangs just behind the glass, where the day reaches it', () => {
    for (const w of hung) {
      const p = KINDS.flatMap((n) => [...(w.get(n) ?? [])]);
      for (let i = 2; i < p.length; i += 3) expect(p[i]!).toBeGreaterThan(-0.34);
    }
  });
  it('never shows bare under a raised sash, where no glass takes the brightness', () => {
    let raised = 0;
    for (const w of hung) {
      const low = (n: string): number => Math.min(...(w.get(n) ?? []).filter((_, i) => i % 3 === 1), 9);
      const gap = low('paneGlass') - 1;
      if (gap > 0.13) raised++;
      for (const n of ['slats', 'slatsLit', 'drape', 'drapeLit', 'net']) expect(low(n)).toBeGreaterThan(1 + gap - 0.03);
    }
    expect(raised).toBeGreaterThan(10);
  });
  it('is far lighter than the room by day, and by night only where a lamp is lit', () => {
    expect(WINDOWS.drape.day).toBeGreaterThan(5 * WINDOWS.room.day);
    expect(WINDOWS.drape.night).toBeLessThan(0.15);
    expect(WINDOWS.drapeLit.night).toBeGreaterThan(5 * WINDOWS.drape.night);
  });
  it('has a net in some, over the lower half', () => {
    const nets = hung.filter((w) => w.has('net'));
    expect(nets.length / 200).toBeGreaterThan(0.08);
    expect(nets.length / 200).toBeLessThan(0.35);
    for (const w of nets) {
      const p = w.get('net')!;
      for (let i = 1; i < p.length; i += 3) expect(p[i]!).toBeLessThan(1 + 1.9 * 0.6);
    }
  });
});

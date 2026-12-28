import { describe, expect, it } from 'vitest';
import { CARDS, SHUT_CARDS, STICKERS, doorCard } from '../src/slice/doorCard';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 396: every shop door in both maps had the same card on it.
const uvs = (look: number, name: string): [number, number][] => {
  const k = new Kit();
  doorCard(k, 0.1, look);
  const p = k.pack(false).find((q) => q.name === name)!;
  return Array.from({ length: p.uv.length / 2 }, (_, i) => [p.uv[i * 2]!, p.uv[i * 2 + 1]!]);
};
const cell = (look: number, name: string, cols: number, rows: number): string => {
  const at = uvs(look, name);
  const [u, v] = [0, 1].map((a) => at.map((q) => q[a]!));
  // One whole place of the sheet, no more and no less.
  expect(Math.max(...u!) - Math.min(...u!)).toBeCloseTo(1 / cols, 5);
  expect(Math.max(...v!) - Math.min(...v!)).toBeCloseTo(1 / rows, 5);
  return `${Math.round(Math.min(...u!) * cols)},${Math.round(Math.min(...v!) * rows)}`;
};

describe('the card on a shop door (step 396)', () => {
  it('has another over it, for when the shop is shut, only where one can be seen through a grille (step 423)', () => {
    const names = (shuts: boolean): string[] => { const k = new Kit(); doorCard(k, 0.1, 5, shuts); return k.pack(false).map((p) => p.name); };
    expect(names(false)).not.toContain('shutCard');
    expect(names(true)).toContain('shutCard');
    expect(names(true)).toContain('open');
    expect(SHUT_CARDS.length).toBe(8);
    for (const [word] of SHUT_CARDS) expect(['OPEN', 'COME IN', 'PUSH', 'YES']).not.toContain(word);
  });
  it('is one of eight, and the stickers one set of four, as the shop falls', () => {
    expect(CARDS.length).toBe(8);
    expect(STICKERS.length).toBe(4);
    const looks = Array.from({ length: 200 }, (_, i) => i * 37);
    expect(new Set(looks.map((q) => cell(q, 'open', 2, 4))).size).toBe(8);
    expect(new Set(looks.map((q) => cell(q, 'stickers', 2, 2))).size).toBe(4);
    expect(cell(740, 'open', 2, 4)).toBe(cell(740, 'open', 2, 4));
  });
});

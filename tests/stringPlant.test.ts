import { expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { stringPlant } from '../src/slice/stockists';

// GFX-MAP, step 484: a café's plants on strings were nine green balls stuck to a pot.
it('a plant on a string hangs its leaves over the pot, some well below it, no two plants alike', () => {
  const made = (x: number): { leaf: Float32Array; all: number } => {
    const k = new Kit();
    k.lean = true;
    stringPlant(k, x, 2.36, 0, 0.7);
    const parts = k.pack(false);
    return { leaf: parts.find((p) => p.name === 'bunches')!.position, all: parts.reduce((n, p) => n + p.position.length / 9, 0) };
  };
  const { leaf, all } = made(1);
  const ys = Array.from(leaf).filter((_, i) => i % 3 === 1);
  expect(Math.min(...ys)).toBeLessThan(2.12);
  expect(Math.max(...ys)).toBeGreaterThan(2.5);
  expect(all).toBeLessThan(170);
  const low = (p: Float32Array): number => Math.min(...Array.from(p).filter((_, i) => i % 3 === 1));
  expect(low(made(2.3).leaf)).not.toBeCloseTo(Math.min(...ys), 3);
});

import { expect, it } from 'vitest';
import { STEPS, flatPack } from '../src/slice/flatPack';

/** Writes down what is drawn, and how much of it is filled. */
function drawn(n: number): { log: string[]; fills: number } {
  const log: string[] = [];
  let fills = 0;
  const g = new Proxy({} as Record<string, unknown>, {
    get: (t, p) => (p in t ? t[p as string] : (...a: unknown[]) => {
      if (String(p).startsWith('fill')) fills++;
      log.push(`${String(p)}(${a.map((v) => (typeof v === 'number' ? v.toFixed(1) : '')).join()})`);
    }),
    set: (t, p, v) => ((t[p as string] = v), true),
  });
  flatPack(g as unknown as CanvasRenderingContext2D, 500, 1200, n);
  return { log, fills };
}
// GFX-MAP, step 445: the sheets over the corner of Oxford Circus had all the one thin drawing on them, and looked blank from across the road.
it('no two sheets side by side say the same step, and each is drawn in areas, not lines alone', () => {
  const all = Array.from({ length: STEPS }, (_, n) => drawn(n));
  expect(STEPS).toBeGreaterThanOrEqual(4);
  expect(new Set(all.map((d) => d.log.join())).size).toBe(STEPS);
  for (const d of all) {
    expect(d.fills).toBeGreaterThan(12);
    // What is set aside is taken up again.
    expect(d.log.filter((l) => l.startsWith('save')).length).toBe(d.log.filter((l) => l.startsWith('restore')).length);
  }
  expect(drawn(STEPS).log).toEqual(drawn(0).log);
});

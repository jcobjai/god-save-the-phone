import { expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { coffers } from '../src/slice/coffers';
import { made, room } from './lib/rooms';

// GFX-MAP, step 688: under a theatre's canopy was one flat brown sheet.
it('has a pan to every bulb, lightest there, and faces nowhere but under the canopy', () => {
  for (const w of [4, 5.6, 8]) for (const out of [1.2, 1.8]) {
    let bulbs: (readonly [number, number])[] = [];
    const { parts, tris } = made((k) => void (bulbs = coffers(k, w, 3.9, out)), room(8, 4));
    expect(bulbs.length).toBeGreaterThan(w * 2);
    expect(tris).toBeLessThan(w * 190);
    const [part] = parts;
    expect(part!.b.min.x).toBeGreaterThan(0.01);
    expect(part!.b.max.x).toBeLessThan(w - 0.01);
    expect(part!.b.min.y).toBeGreaterThan(3.89);
    expect(part!.b.max.z).toBeLessThan(out - 0.07);
    const [at, c] = [part!.g.getAttribute('position'), part!.g.getAttribute('color')];
    const tone = (near: boolean): number[] => Array.from({ length: at.count }, (_, i) => i).filter((i) => at.getY(i) > 3.92 && (Math.min(...bulbs.map(([x, z]) => Math.hypot(at.getX(i) - x, at.getZ(i) - z))) < 0.01) === near).map((i) => c.getX(i));
    expect(Math.min(...tone(true))).toBeGreaterThan(Math.max(...tone(false)));
  }
});
it('is a plain sheet from across the street', () => {
  const k = new Kit();
  k.lean = true;
  k.lite = { size: 0.3, span: 0.1, sides: 8, dense: 200, denseUnder: 0.5 };
  coffers(k, 8, 3.9, 1.8);
  const lite = (k as unknown as { liteParts: Map<string, { getAttribute(n: string): { count: number } }[]> }).liteParts;
  expect([...lite.values()].flat().reduce((n, g) => n + g.getAttribute('position').count / 3, 0)).toBe(2);
});

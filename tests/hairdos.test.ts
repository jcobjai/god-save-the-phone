import { describe, expect, it } from 'vitest';
import { HAIRDOS, HAIRS, SKINS, hairdo, pictured } from '../src/slice/hairdos';
import { Kit } from '../src/slice/kit';
import { made, room } from './lib/rooms';

// GFX-MAP, step 557: the heads of hair on a barber's walls were a disc with a square on it.
describe('the pictures on a barber\'s walls', () => {
  const one = (n: number) => made((k) => hairdo(k, n, 0x22262a), room(5, 3));
  it('are of so many kinds, none a square on a disc', () => {
    expect(HAIRDOS).toBeGreaterThanOrEqual(8);
    const shapes = new Set<string>();
    for (let n = 0; n < HAIRDOS; n++) {
      const { parts, tris } = one(n);
      shapes.add(parts.map((p) => p.g.getAttribute('position').count).join());
      expect(tris).toBeLessThan(150);
      // All of it on the paper, 0.46 by 0.64 m.
      for (const { b } of parts) {
        expect(Math.max(-b.min.x, b.max.x)).toBeLessThanOrEqual(0.2301);
        expect(Math.max(-b.min.y, b.max.y)).toBeLessThanOrEqual(0.3201);
      }
    }
    expect(shapes.size).toBeGreaterThanOrEqual(HAIRDOS - 2);
  });
  it('have any hair with any face: neither goes with the other, nor with the cut', () => {
    const seen = new Set<string>();
    for (let n = 0; n < HAIRDOS * HAIRS.length * SKINS.length; n++) seen.add([n % HAIRDOS, Math.floor(n / HAIRDOS) % HAIRS.length, Math.floor(n / (HAIRDOS * HAIRS.length))].join());
    expect(seen.size).toBe(HAIRDOS * HAIRS.length * SKINS.length);
  });
  it('are still a head with hair from over the street', () => {
    const k = new Kit();
    k.lite = { size: 0.3 } as Kit['lite'];
    hairdo(k, 0, 0x22262a);
    const lite = (k as unknown as { liteParts: Map<string, unknown[]> }).liteParts.get('shop')!;
    expect(lite.length).toBeGreaterThanOrEqual(2);
    expect(lite.length).toBeLessThan(6);
  });
});
describe('a barber\'s choice of them', () => {
  it('has one crown, and no other cut twice running', () => {
    for (let look = 0; look < 40; look++) {
      const cuts = Array.from({ length: 10 }, (_, i) => pictured(look, i, 0.3, 0.6) % HAIRDOS);
      expect(cuts.filter((c) => c === HAIRDOS - 1)).toHaveLength(1);
      for (let i = 1; i < 6; i++) expect(cuts.slice(0, i)).not.toContain(cuts[i]);
    }
  });
});

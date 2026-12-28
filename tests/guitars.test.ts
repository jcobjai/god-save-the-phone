import { describe, expect, it } from 'vitest';
import { BURSTS, GUITARS, guitar, outlineOf } from '../src/slice/guitars';
import { made, room } from './lib/rooms';

// GFX-MAP, step 594: a guitar was a flat, cornered cut-out in one colour, without strings.
describe('guitars', () => {
  it('are of six shapes, two of them acoustic; round ones have no corners', () => {
    expect(GUITARS.map((g) => g.acoustic).filter(Boolean).length).toBe(2);
    expect(GUITARS.length).toBe(6);
    const l = outlineOf(0, false);
    for (let i = 0; i < l.length; i++) {
      const [a, b, c] = [l[i]!, l[(i + 1) % l.length]!, l[(i + 2) % l.length]!];
      const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      expect(Math.abs(Math.atan2(Math.sin(t), Math.cos(t)))).toBeLessThan(0.75);
    }
  });
  it('have strings, a burst of colour on the body, and stand where they are put', () => {
    for (const [kind] of GUITARS.entries()) {
      const { parts, tris } = made((k) => guitar(k, kind, 0x8a4a22), room(5, 3));
      expect(tris, String(kind)).toBeLessThan(330);
      const body = parts.reduce((a, b) => (a.g.getAttribute('position').count > b.g.getAttribute('position').count ? a : b));
      const col = body.g.getAttribute('color');
      expect(new Set(Array.from({ length: col.count }, (_, i) => col.getX(i).toFixed(2))).size).toBeGreaterThan(6);
      expect(Math.min(...parts.map((p) => p.b.min.y))).toBeGreaterThan(-0.01);
      expect(Math.max(...parts.map((p) => p.b.max.y))).toBeLessThan(1.1);
      expect(Math.max(...parts.map((p) => p.b.max.x))).toBeLessThan(0.23);
      // Six strings, each from the bridge to over the nut.
      const thin = parts.filter((p) => p.b.max.y - p.b.min.y > 0.6 && p.b.max.x - p.b.min.x < 0.06);
      expect(thin.some((p) => p.g.getAttribute('position').count === 36)).toBe(true);
    }
  });
  // Step 701.
  it('are amber in the middle and dark at the edge where they are finished in a burst, for no more triangles', () => {
    const look = (c: number) => {
      const { parts, tris } = made((k) => guitar(k, 3, c), room(5, 3));
      const g = parts.reduce((a, b) => (a.g.getAttribute('position').count > b.g.getAttribute('position').count ? a : b)).g;
      const [p, t] = [g.getAttribute('position'), g.getAttribute('color')];
      const front = Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getZ(i) > 0.019);
      const at = (i: number) => Math.hypot(p.getX(i), p.getY(i) - 0.2);
      const [inner, outer] = [front.reduce((a, b) => (at(a) < at(b) ? a : b)), front.reduce((a, b) => (at(a) > at(b) ? a : b))];
      return { tris, inner: t.getX(inner), outer: t.getX(outer) };
    };
    const [burst, plain] = [look([...BURSTS][3]!), look(0x2f6a9a)];
    expect(burst.inner).toBeGreaterThan(burst.outer * 8);
    expect(burst.tris).toBeLessThanOrEqual(plain.tris);
  });
  it('are plain from across the street', () => {
    const k = made((q) => q, room(5, 3)).k;
    k.lite = { size: 0.3, span: 0.2, dense: 90, denseUnder: 1 } as never;
    guitar(k, 0, 0x8a4a22);
    const far = [...(k as unknown as { liteParts: Map<string, { getAttribute(n: string): { count: number } }[]> }).liteParts.values()].flat().reduce((n, g) => n + g.getAttribute('position').count / 3, 0);
    expect(far).toBeGreaterThan(20);
    expect(far).toBeLessThan(100);
  });
});

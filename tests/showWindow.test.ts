import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { SCENES, showWindow } from '../src/slice/showWindow';

// GFX-MAP, step 413: some five hundred department store windows, and a handbag beside a hat box in every one.
const room = { x0: 0.3, x1: 7.7, d0: 3.4, d1: 4.5, depth: 4, shade: () => 1, look: 77 };
const made = (kind: number, q = room): number[][] => {
  const k = new Kit();
  k.lean = true;
  showWindow(k, q, kind, new Rng(5));
  const out: number[][] = [];
  for (const p of k.pack(false)) for (let i = 0; i < p.position.length; i += 3) out.push([p.position[i]!, p.position[i + 1]!, p.position[i + 2]!]);
  return out;
};

describe("a department store's windows (step 413)", () => {
  it('are dressed in more ways than one, each inside its glass and clear of the door', () => {
    expect(SCENES).toBeGreaterThanOrEqual(4);
    const all = Array.from({ length: SCENES }, (_, i) => made(i));
    expect(new Set(all.map((v) => v.length)).size).toBe(SCENES);
    all.forEach((v, i) => {
      expect(v.length / 3, `${i}`).toBeGreaterThan(200);
      expect(v.length / 3, `${i}`).toBeLessThan(6500);
      for (const [x, y, z] of v as [number, number, number][]) {
        expect(x > room.x0 && x < room.x1 && !(x > room.d0 && x < room.d1), `${i}: ${x}`).toBe(true);
        expect(y > -0.05 && y < 2.9 && z < -0.03 && z > -1.35, `${i}: ${y}, ${z}`).toBe(true);
      }
    });
  });
  it('have something on both sides of the door, and nothing where there is no room', () => {
    for (let i = 0; i < SCENES; i++) {
      expect(made(i).some(([x]) => x! < room.d0)).toBe(true);
      expect(made(i).some(([x]) => x! > room.d1)).toBe(true);
      expect(made(i, { ...room, x1: 1.0, d0: 1.0, d1: 1.0 }).length).toBe(0);
    }
  });
});

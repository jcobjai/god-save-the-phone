import { describe, expect, it } from 'vitest';
import { lookOf } from '../src/slice/dining';
import { deskWide, lobbyWall, wingChair } from '../src/slice/hotelLobby';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 727: a hotel was a desk before a flat wall, and armchairs of five boxes.
const NAMES = ['HOTEL GRANVILLE', 'THE WARDOUR ARMS', 'BREAKFAST EXTRA'].map((n) => lookOf(`sg:${n}`));
describe("a hotel's lobby", () => {
  it('has something to see on the wall each side of its desk, and it fits', () => {
    for (const look of NAMES) {
      for (const q of sizes) expect(misplaced(lobbyWall, { ...q, look }).slice(0, 2)).toEqual([]);
      const q = { ...room(5.4, 3.6), look };
      const m = (q.x0 + q.x1) / 2;
      const { parts, tris } = made(lobbyWall, q);
      for (const s of [-1, 1]) expect(parts.filter(({ b }) => s * ((b.min.x + b.max.x) / 2 - m) > deskWide(q.x1 - q.x0) / 2 && b.max.y > 0.5).length).toBeGreaterThan(5);
      expect(tris).toBeLessThan(3200);
      // Nothing behind the desk.
      for (const { b } of parts) if (b.max.z - b.min.z > 0.05) expect(b.min.x > m + deskWide(q.x1 - q.x0) / 2 - 0.01 || b.max.x < m - deskWide(q.x1 - q.x0) / 2 + 0.01).toBe(true);
    }
  });
  it('is not the same in a grand hotel and in one that does breakfast', () => {
    const of = (look: number): string => made(lobbyWall, { ...room(5.4, 3.6), look }).parts.map((p) => `${p.m}${p.b.min.x.toFixed(2)}`).join();
    expect(of(NAMES[0]!)).not.toBe(of(NAMES[2]!));
  });
  it('has a fire lit where there is a hearth', () => {
    expect(made(lobbyWall, { ...room(5.4, 3.6), look: NAMES[0]! }).parts.some((p) => p.m === 'bulb' && p.b.max.y < 0.7)).toBe(true);
  });
  it('has armchairs with a back that goes round, arms and a cushion', () => {
    const { parts, tris } = made((k) => wingChair(k, 3, -1, 0x7a2430, 0), room(6, 3));
    expect(tris).toBeLessThan(900);
    const all = parts.map((p) => p.b);
    expect(Math.max(...all.map((b) => b.max.y))).toBeGreaterThan(0.95);
    expect(Math.min(...all.map((b) => b.min.y))).toBeLessThan(0.05);
    expect(Math.max(...all.map((b) => b.max.x)) - Math.min(...all.map((b) => b.min.x))).toBeLessThan(0.86);
  });
});

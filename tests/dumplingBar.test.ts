import { expect, it } from 'vitest';
import { BAR, dumplingBar, steelAt } from '../src/slice/dumplingBar';
import { canton, CANTON } from '../src/slice/canton';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 684: some 90 wun ton shops had white boxes in the window with white drums on them.
it('its counter keeps to the window, clear of the door', () => {
  for (const q of sizes) expect(misplaced((k, r) => void dumplingBar(k, r), q).slice(0, 2)).toEqual([]);
});
it('is one length each side of the door, with a pot or two that are steel: bright down one side, dark at the edges', () => {
  let pots: number[] = [];
  const { parts } = made((k, q) => void (pots = dumplingBar(k, q)), room(8, 4.2, 0.2));
  expect(parts.filter((p) => p.b.min.y < 0.1 && p.b.max.x - p.b.min.x > 4)).toHaveLength(1);
  expect(pots.length).toBeGreaterThan(1);
  const pot = parts.find((p) => Math.abs((p.b.min.x + p.b.max.x) / 2 - pots[0]!) < 0.1 && p.b.min.y > BAR.top - 0.01 && p.b.max.y > BAR.top + 0.5)!;
  const [at, c] = [pot.g.getAttribute('position'), pot.g.getAttribute('color')];
  const side: number[] = [];
  for (let i = 0; i < at.count; i++) if (at.getY(i) > BAR.top + 0.05 && at.getY(i) < BAR.top + 0.255 && at.getZ(i) > -0.45 && Math.abs(Math.hypot(at.getX(i) - pots[0]!, at.getZ(i) + 0.47) - 0.21) < 0.001) side.push(c.getX(i));
  expect(Math.max(...side)).toBeGreaterThan(Math.min(...side) * 1.6);
  expect(steelAt(2.05)).toBeGreaterThan(steelAt(0) + 0.3);
});
it('leaves the shop within what the balls and cones cost', () => {
  const kind = CANTON.findIndex((c) => c.name === 'dumplings');
  const { tris } = made((k, q) => void canton(k, q, kind), room(8, 4.2));
  expect(tris).toBeLessThan(11500);
});

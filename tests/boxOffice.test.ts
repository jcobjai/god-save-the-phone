import { expect, it } from 'vitest';
import { boxOffice, officeWide, stallDoors } from '../src/slice/boxOffice';
import { FOYERS } from '../src/slice/foyer';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 689: a theatre's box office was a brown box, the doors to its stalls two flat boards.
it('the box office has a grille over its counter, with room under it to pass a ticket', () => {
  for (const q of sizes) expect(misplaced((k, r) => boxOffice(k, r), q).slice(0, 2)).toEqual([]);
  const q = room(8, 4.2);
  const { parts, tris } = made((k, r) => boxOffice(k, r), q);
  expect(tris).toBeLessThan(1500);
  const brass = parts.find((p) => p.m === 'shop' && p.b.max.y > 2 && p.b.max.x - p.b.min.x > officeWide(7.6) - 0.1)!.g.getAttribute('position');
  // Bars over the eye rail at 1.5 m; below it, down to the marble, only the posts.
  const between = (y0: number, y1: number): number => new Set(Array.from({ length: brass.count }, (_, i) => i).filter((i) => brass.getY(i) > y0 && brass.getY(i) < y1 && brass.getZ(i) < -3.2).map((i) => brass.getX(i).toFixed(2))).size;
  expect(between(1.53, 2.0)).toBeGreaterThan(20);
  expect(between(1.25, 1.49)).toBe(0);
});
it('its doors are padded and have a light beyond', () => {
  for (const of of FOYERS) {
    const { parts, tris } = made((k, q) => stallDoors(k, q, 4, of), room(8, 4.2));
    expect(tris).toBeLessThan(900);
    const leather = parts.reduce((a, b) => (a.g.getAttribute('position').count > b.g.getAttribute('position').count ? a : b));
    expect(leather.b.max.z - leather.b.min.z).toBeGreaterThan(0.02);
    expect(leather.b.max.x - leather.b.min.x).toBeLessThan(1.5);
  }
});

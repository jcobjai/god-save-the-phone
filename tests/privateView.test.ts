import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { nothing, viewOf } from '../src/slice/privateView';
import { galleryRoom } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 435: the Blank Wall Gallery had every wall covered.
const names = shopType('gallery').names;
it('one shows nothing, one shows money, one shows pictures', () => {
  expect(new Set(names.map((n) => viewOf(lookOf(`sg:${n}`)))).size).toBe(3);
});
it('kept inside the room and cheap enough', () => {
  for (const n of names) {
    const look = lookOf(`sg:${n}`);
    for (const q of sizes) expect(misplaced(galleryRoom, { ...q, look }).slice(0, 2), n).toEqual([]);
    expect(made(galleryRoom, { ...room(8, 4.2), look }).tris, n).toBeLessThan(9000);
  }
});
it('rounds in a picture are round (step 565)', () => {
  let most = 0;
  const pictures = names.map((n) => lookOf(`sg:${n}`)).find((l) => !viewOf(l))!;
  for (const p of made(galleryRoom, { ...room(14, 4.2), look: pictures }).parts) if (p.m === 'shop' && p.b.max.z - p.b.min.z < 0.001) most = Math.max(most, p.g.getAttribute('position').count / 3);
  expect(most).toBeGreaterThanOrEqual(30);
});
// Step 571: nothing was a hard-edged white oval on the wall.
it('nothing is framed, and lit from the middle outwards', () => {
  const { parts, tris } = made((k) => nothing(k, 0, 1.6, -2, 1.1, 1, 0), room(8, 4.2));
  const lit = parts.filter((p) => p.b.max.z - p.b.min.z < 0.001);
  expect(lit).toHaveLength(1);
  const c = lit[0]!.g.getAttribute('color');
  const tones = Array.from({ length: c.count }, (_, i) => c.getX(i));
  expect(Math.max(...tones) - Math.min(...tones)).toBeGreaterThan(0.2);
  // Four sides of a frame round it.
  expect(parts.length).toBeGreaterThanOrEqual(5);
  for (const p of parts) if (p !== lit[0]) expect(p.b.max.z).toBeGreaterThan(lit[0]!.b.max.z);
  expect(tris).toBeLessThan(180);
});

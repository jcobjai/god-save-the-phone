import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { lookOf } from '../src/slice/dining';
import { MONIES, moneyFor, moneyPicture } from '../src/slice/moneyPictures';
import { galleryRoom } from '../src/slice/trades';
import { made, room } from './lib/rooms';

// GFX-MAP, step 726: Money, Framed had two pictures, hung turn about, and the first on each side wall half over the window's panelling.
const look = lookOf('sg:MONEY, FRAMED');
describe('Money, Framed', () => {
  it('has more to show than a note and a coin, no two next to each other alike', () => {
    expect(MONIES).toBeGreaterThanOrEqual(6);
    for (const w of [4.5, 7.5, 12]) for (let i = 0; i < 12; i++) expect(moneyFor(w, i)).not.toBe(moneyFor(w, i + 1));
    expect(new Set(Array.from({ length: MONIES }, (_, i) => moneyFor(7.5, i))).size).toBe(MONIES);
  });
  it('has each in a frame, in the frame, for few triangles', () => {
    const shapes = new Set<string>();
    for (let n = 0; n < MONIES; n++) {
      const { parts, tris } = made((k) => moneyPicture(k, 0, 1.6, -2, n, 0), room(6, 3));
      expect(tris).toBeLessThan(420);
      // Its frame is what stands out from the wall.
      const big = parts.filter((p) => p.b.max.z - p.b.min.z > 0.05).reduce((a, p) => a.union(p.b), new THREE.Box3());
      for (const p of parts) expect(p.b.min.x > big.min.x - 0.02 && p.b.max.x < big.max.x + 0.02 && p.b.min.y > big.min.y - 0.02 && p.b.max.y < big.max.y + 0.02, `${n}`).toBe(true);
      shapes.add(`${parts.length}:${(big.max.x - big.min.x).toFixed(2)}`);
    }
    expect(shapes.size).toBe(MONIES);
  });
});
describe('any gallery', () => {
  it('hangs nothing over the panelling at the ends of its window', () => {
    for (const name of ['MONEY, FRAMED', 'BLANK WALL GALLERY', 'FRAME OF MIND'])
      for (const w of [4.5, 7.5]) for (const d of [2.2, 3, 4.2]) {
        const q = { ...room(w, d), look: lookOf(`sg:${name}`) };
        // Against a side wall, at the height of one's eyes: a picture or its frame.
        const side = made(galleryRoom, q).parts.filter(({ b }) => b.max.y > 1.3 && b.min.y > 0.9 && b.max.y < 2.4 && b.max.z - b.min.z > 0.3 && (b.max.x < q.x0 + 0.12 || b.min.x > q.x1 - 0.12));
        for (const { b } of side) expect(b.max.z, `${name} ${w} ${d}`).toBeLessThan(-GFX.shell.lining.wide);
      }
  });
  it('has a bench with a seat to it, and in a wide one somebody who has sat down', () => {
    const { parts, k } = made(galleryRoom, { ...room(7.5, 4.2), look });
    const seat = parts.filter(({ b }) => b.min.y > 0.25 && b.max.y < 0.55 && b.max.x - b.min.x > 0.4);
    expect(seat.length).toBeGreaterThanOrEqual(3);
    expect(k.people.length).toBeGreaterThanOrEqual(4);
  });
});

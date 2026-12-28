import { expect, it } from 'vitest';
import * as THREE from 'three';
import { signOf } from '../src/map/signs';
import { FOYERS, SHOWN, coloursOf, foyerOf, shown, showsOf } from '../src/slice/foyer';
import { lookOf } from '../src/slice/dining';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 428: some 470 foyers were one red room.
it('are not all red', () => {
  const names = ['LANTERN THEATRE', 'THE LAST ACT', 'CROWN PICTURE HOUSE', 'BEHIND A PILLAR'];
  expect(new Set(names.map((n) => foyerOf(lookOf(`sg:${n}`)))).size).toBe(4);
  expect(FOYERS.length).toBeGreaterThanOrEqual(4);
});
// Step 462: and every one of them was maroon outside.
it('its board and its paint outside are of its own colour', () => {
  const names = ['LANTERN THEATRE', 'THE LAST ACT', 'CROWN PICTURE HOUSE', 'BEHIND A PILLAR'];
  const hue = (c: number): number => Math.round(new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).h * 12) % 12;
  const signs = names.map((n) => signOf(n, 0, 0, true));
  expect(new Set(names.map((n) => coloursOf(n).door)).size).toBe(4);
  expect(new Set(signs.map((s) => Math.max(...[s.board, s.ink].map((c) => (new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l < 0.3 ? hue(c) + 1 : 0))))).size).toBe(4);
});
// Step 442: a picture house showed a stage in little and the robe out of a play.
it('a picture house shows what belongs to pictures, a theatre what belongs to plays', () => {
  const kinds = (n: string): string[] => showsOf(lookOf(`sg:${n}`)).map((i) => SHOWN[i]!);
  expect(kinds('CROWN PICTURE HOUSE')).toEqual(['popcorn', 'projector', 'seats', 'awards']);
  for (const n of ['LANTERN THEATRE', 'THE LAST ACT', 'BEHIND A PILLAR']) expect(kinds(n)).toEqual(['robe', 'drinks', 'stage', 'awards']);
});
it('show something in the window, inside the room', () => {
  for (const [i, name] of SHOWN.entries()) {
    for (const q of sizes) expect(misplaced((k, r) => void shown(k, r, i, 0x7a1c22), q).slice(0, 2), name).toEqual([]);
    let at: number | undefined;
    const { tris } = made((k, q) => void (at = shown(k, q, i, 0x7a1c22)), room(8, 4.2));
    expect(at, name).toBeDefined();
    expect(tris, name).toBeGreaterThan(150);
    expect(tris, name).toBeLessThan(4000);
  }
});

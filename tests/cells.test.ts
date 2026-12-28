import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Cells } from '../src/map/cells';
import { layPlay } from '../src/map/play';
import type { NavData } from '../src/map/types';

// GFX-MAP, step 490: placing things looked at every line and wall of the map for every place it tried.
describe('looking things up by where they are', () => {
  it('finds whatever has a place in its box, and little else', () => {
    const c = new Cells<string>(10);
    c.add('a', -12, -3, 4, 5);
    c.add('b', 100, 100, 101, 140);
    expect(c.at(-11.9, 4.9)).toEqual(['a']);
    expect(c.at(4, 5)).toEqual(['a']);
    expect(c.at(100.5, 139)).toEqual(['b']);
    expect(c.at(50, 50)).toEqual([]);
  });

  it('lays out the playgrounds of Seven Dials without a look at the far end of the map', () => {
    const nav = JSON.parse(readFileSync(new URL('../public/assets/map/nav.json', import.meta.url), 'utf8')) as NavData;
    const all = nav.play!.map((a) => layPlay(a, nav));
    let asked = 0;
    const edges = nav.pavements.edges.map((e) => ({ ...e, get points() { asked++; return e.points; } }));
    expect(nav.play!.map((a) => layPlay(a, { ...nav, pavements: { ...nav.pavements, edges } }))).toEqual(all);
    expect(asked).toBeLessThan(edges.length * nav.play!.length * 4);
  });
});

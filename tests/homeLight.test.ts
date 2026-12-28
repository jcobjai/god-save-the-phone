import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { homeLight, sash } from '../src/slice/facade';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 292: a lit room upstairs was one flat grey-white, like paper stuck behind the glass.
describe('a lit room upstairs', () => {
  it('is mostly warm, now and then cool, and the rest of them dark', () => {
    const all = Array.from({ length: 1000 }, (_, i) => homeLight(i / 1000));
    const lit = all.filter((l) => l !== null);
    expect(lit.length).toBe(350);
    const warm = lit.filter((l) => new THREE.Color(l!.color).r > new THREE.Color(l!.color).b * 1.5);
    expect(warm.length / lit.length).toBeGreaterThan(0.6);
    expect(warm.length / lit.length).toBeLessThan(0.9);
  });
  it('is brighter by its lamp than in its corners', () => {
    let seen = 0;
    for (let seed = 1; seed < 40; seed++) {
      const k = new Kit();
      sash(k, { x: 0, y: 0, w: 1.1, h: 2 }, { dress: 'plain', panes: [2, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff }, new Rng(seed));
      const room = k.pack(false).find((m) => m.name === 'roomLit');
      if (!room) continue;
      seen++;
      const sum = Array.from({ length: room.color.length / 3 }, (_, i) => room.color[i * 3]! + room.color[i * 3 + 1]! + room.color[i * 3 + 2]!);
      expect(Math.max(...sum)).toBeGreaterThan(Math.min(...sum) * 1.6);
    }
    expect(seen).toBeGreaterThan(5);
  });
});

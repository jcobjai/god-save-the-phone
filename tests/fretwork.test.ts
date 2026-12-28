import * as THREE from 'three';
import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { FRETS, fretOf, fretwork } from '../src/slice/fretwork';
import { made, room } from './lib/rooms';

// GFX-MAP, step 698: the lights over a Chinese shop's window were a draper's.
it('is over the windows of the Chinese and the bun shops, and of nobody else', () => {
  for (const n of [...shopType('chinese').names, ...shopType('moon').names]) expect(fretOf(`sg:${n}`, 4), n).toBe(4 % FRETS.length);
  for (const n of [...shopType('corner').names, ...shopType('books').names]) expect(fretOf(`sg:${n}`, 4), n).toBeNull();
});
it('stays in its light, whatever the light, for a few triangles, and faces the street', () => {
  for (const [i] of FRETS.entries()) for (const w of [0.4, 0.9, 1.6]) {
    const { parts, tris } = made((k) => fretwork(k, i, 1, w, 2.4, 2.96, -0.5, 0xd2a550), room(6, 4));
    expect(tris).toBeLessThan(w > 1.4 ? 90 : 45);
    const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(b.min.x).toBeGreaterThan(0.99);
    expect(b.max.x).toBeLessThan(1.01 + w);
    expect(b.min.y).toBeGreaterThanOrEqual(2.399);
    expect(b.max.y).toBeLessThanOrEqual(2.961);
    for (const { g } of parts) {
      const p = g.getAttribute('position');
      const v = (j: number) => new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, j);
      for (let j = 0; j < p.count; j += 3) expect(v(j + 1).sub(v(j)).cross(v(j + 2).sub(v(j))).z).toBeGreaterThanOrEqual(0);
    }
  }
});

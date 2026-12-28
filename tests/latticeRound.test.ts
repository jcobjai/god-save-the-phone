import * as THREE from 'three';
import { expect, it } from 'vitest';
import { behindShell } from '../src/slice/shell';
import { made, room } from './lib/rooms';

// GFX-MAP, step 702: round the corner from a Chinese shop one saw the back of its room with a café's prints on it.
const hung = (scrolls: boolean) => made((k) => behindShell(k, [0, 8], 3, [true, false], 0xa8622e, 0x6f4d30, 77, scrolls), room(8, 3));
it('its back has scrolls there, that face the shop round the corner and do not touch the wall', () => {
  const [a, b] = [hung(false), hung(true)];
  expect(b.parts.length).toBeGreaterThan(a.parts.length);
  expect(b.tris).toBeLessThan(a.tris + 1400);
  const small = b.parts.filter((p) => p.b.max.x - p.b.min.x < 0.7 && p.b.max.y - p.b.min.y > 0.5);
  expect(small.length).toBeGreaterThan(1);
  for (const { g, b: box } of small) {
    expect(box.max.z).toBeLessThan(-3);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const v = (j: number) => new THREE.Vector3().fromBufferAttribute(p, j);
    let facing = 0;
    for (let j = 0; j < Math.min(p.count, 60); j += 3) facing += Math.sign(v(j + 1).sub(v(j)).cross(v(j + 2).sub(v(j))).z);
    expect(facing).toBeLessThan(0);
  }
});

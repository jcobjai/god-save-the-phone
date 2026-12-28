import * as THREE from 'three';
import { expect, it } from 'vitest';
import { DRAPE, curtained, curtainedWing } from '../src/slice/velvet';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 692: a curtain of drums, open at the door and round the corner, with an empty room to be seen behind it.
it('hangs clear of the door and inside the walls', () => {
  for (const q of sizes) expect(misplaced(curtained, q).slice(0, 2)).toEqual([]);
});
/** What a look straight in at (x, y) meets first. */
const meets = (parts: { g: THREE.BufferGeometry }[], x: number, y: number): number => {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1));
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  return Math.min(Infinity, ...parts.flatMap(({ g }) => ray.intersectObject(new THREE.Mesh(g, mat)).map((h) => h.distance - 1)));
};
it('lets nobody see past it, at the door either, nor round the corner', () => {
  for (const q of [room(5, 4.2, 0.2), room(8, 4.2, 0.5), room(6, 2.2, 0.8)]) {
    const { parts, tris } = made(curtained, q);
    expect(tris).toBeLessThan(8000);
    for (let x = q.x0 + 0.06; x < q.x1 - 0.05; x += 0.11) for (const y of [0.3, 1.2, 1.6, 2.3]) expect(meets(parts, x, y), `${x} ${y}`).toBeLessThan(1.5);
  }
  const { parts } = made((k, q) => curtainedWing(k, 0.3, 5.7, q.shade, 4), room(6, 4.2));
  for (let x = 0.33; x < 5.67; x += 0.11) for (const y of [0.3, 1.6, 2.3]) expect(meets(parts, x, y)).toBeLessThan(-DRAPE.z + 0.1);
});

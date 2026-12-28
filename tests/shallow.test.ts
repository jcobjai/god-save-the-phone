import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { type ShopSpec, shopfront } from '../src/slice/shops';

// GFX-MAP, step 577: in a room under 1.6 m deep a café's counter stood too far forward to be kept, and its cups and grinders hung in the air.
it('a shallow shop has its counter, against the back wall, and nobody in it', () => {
  for (const goods of ['coffee', 'fryer', 'hotel'] as ShopSpec['goods'][])
    for (const depth of [1.4, 1.6, 1.9, 2.2, 2.5, 3, 4])
      for (const seed of [1, 2, 3]) {
        const at = `${goods} ${depth}`;
        const k = new Kit();
        k.lean = true;
        shopfront(k, 7, { id: 't', paint: 1, accent: 2, sign: 'sg:PLAIN', goods, door: 0.2, lights: 4, riser: 0.35, depth }, new Rng(seed));
        const boxes = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat().map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
        const counter = boxes.find((b) => b.max.x - b.min.x > 2.2 && b.min.y < 0.05 && b.max.y > 0.95 && b.max.y < 1.15 && b.max.z - b.min.z > 0.4 && b.max.z - b.min.z < 0.8 && b.max.z < -0.3);
        expect(counter, at).toBeDefined();
        for (const p of k.people) {
          const v = new THREE.Vector3().setFromMatrixPosition(p.at);
          expect(counter!.clone().expandByScalar(0.1).containsPoint(v.setY(0.5)), `${at}: somebody in it, ${v.toArray().map((n) => n.toFixed(2))} ${JSON.stringify(counter)}`).toBe(false);
        }
      }
});

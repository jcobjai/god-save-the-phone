import * as THREE from 'three';
import { Kit } from '../../src/slice/kit';
import type { Room } from '../../src/slice/taproom';

/** A shop's room behind a front `w` m long with its door at `door` of the way along. */
export const room = (w: number, depth: number, door = 0.5, look = 9): Room => {
  const [x0, x1, dw] = [0.2, w - 0.2, 1.05];
  const d0 = Math.max(x0, Math.min(x1 - dw, x0 + (x1 - x0) * door - dw / 2));
  return { x0, x1, d0, d1: d0 + dw, depth, shade: () => 1, look };
};
export const sizes = [3, 4.5, 5.8, 7.5, 10, 14].flatMap((w) => [1.4, 2.2, 3, 4.2].flatMap((d) => [0.2, 0.5, 0.8].map((q) => room(w, d, q))));

/** The room built, its parts with their bounds, and its triangles. */
export function made(build: (k: Kit, q: Room) => void, q: Room): { k: Kit; parts: { m: string; g: THREE.BufferGeometry; b: THREE.Box3 }[]; tris: number } {
  const k = new Kit();
  k.lean = true;
  build(k, q);
  const parts = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, g, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
  return { k, parts, tris: parts.reduce((n, p) => n + p.g.getAttribute('position').count / 3, 0) };
}

/** What is wrong with where things stand in a room: through a wall, or in the way of the door. Empty if nothing is. */
export function misplaced(build: (k: Kit, q: Room) => void, q: Room): string[] {
  const out: string[] = [];
  for (const { b, m } of made(build, q).parts) {
    const at = `${m} ${[b.min, b.max].map((v) => v.toArray().map((n) => n.toFixed(2)).join()).join(' to ')} in ${JSON.stringify(q)}`;
    if (b.min.x < q.x0 - 0.02 || b.max.x > q.x1 + 0.02 || b.min.z < -q.depth - 0.02 || b.max.z > 0 || b.max.y > 3.12 || b.min.y < -0.02) out.push(`through a wall: ${at}`);
    if (b.max.x > q.d0 + 0.1 && b.min.x < q.d1 - 0.1 && b.min.y < 1.9 && b.max.y > 0.05 && b.max.z > -0.88) out.push(`in the door: ${at}`);
  }
  return out;
}

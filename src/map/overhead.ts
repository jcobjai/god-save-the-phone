import * as THREE from 'three';

/**
 * GFX-MAP, step 633: what is built over a way (archways, passages, houses on posts) has only its sides in the collision data:
 * nothing at street level ever touches it from below. The camera does. These are the undersides, `drop` m lower than the data
 * has them, for the ceilings, arches and lamps that hang there, with the strip of wall round them that brings them down.
 */
export function overhead(walls: readonly { ring: readonly number[]; y0: number }[], drop = 0): [Float32Array, Uint32Array] {
  const at: number[] = [];
  const by: number[] = [];
  for (const w of walls) {
    if (w.y0 < 2) continue;
    const y = w.y0 - drop;
    const ring = Array.from({ length: w.ring.length / 2 }, (_, i) => new THREE.Vector2(w.ring[i * 2]!, w.ring[i * 2 + 1]!));
    const from = at.length / 3;
    const n = ring.length;
    for (const p of ring) at.push(p.x, y, p.y);
    for (const p of ring) at.push(p.x, w.y0, p.y);
    // (The outline has to run one way for the cutting up; its corners keep their places.)
    const round = THREE.ShapeUtils.isClockWise(ring);
    const order = ring.map((_, i) => (round ? n - 1 - i : i));
    for (const t of THREE.ShapeUtils.triangulateShape(order.map((i) => ring[i]!), [])) by.push(...t.map((i) => from + order[i]!));
    if (drop > 0) for (let i = 0; i < n; i++) { const j = (i + 1) % n; by.push(from + i, from + j, from + n + j, from + i, from + n + j, from + n + i); }
  }
  return [new Float32Array(at), new Uint32Array(by)];
}

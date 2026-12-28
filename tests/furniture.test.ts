import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FINE_PROPS } from '../src/slice/fineList';
import { FINGERS, fingerpost, planter, PLANTER } from '../src/slice/furniture';
import { Kit } from '../src/slice/kit';

/** Every part of a model, by material: its box. */
function boxes(build: (k: Kit) => void): Map<string, THREE.Box3[]> {
  const k = new Kit();
  build(k);
  const out = new Map<string, THREE.Box3[]>();
  for (const [name, list] of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts) {
    out.set(name, list.map((g) => {
      g.computeBoundingBox();
      return g.boundingBox!.clone();
    }));
  }
  return out;
}
const all = (m: Map<string, THREE.Box3[]>): THREE.Box3 => [...m.values()].flat().reduce((a, b) => a.union(b), new THREE.Box3());

describe('the planters and finger posts to the standard of the rest of the street (GFX-MAP)', () => {
  it('both have a fine model', () => {
    expect(FINE_PROPS.has('planter')).toBe(true);
    expect(FINE_PROPS.has('fingerpost')).toBe(true);
  });

  it('a planter is a timber trough on iron feet with something growing in it, no bigger on the ground than the old one', () => {
    const p = boxes(planter);
    for (const m of ['timber', 'iron', 'crown']) expect(p.get(m)?.length ?? 0, m).toBeGreaterThan(0);
    const b = all(p);
    // The old model: 1.74 long, 0.6 deep. The slot kept clear for the bike is measured from that.
    expect(b.max.x - b.min.x).toBeLessThanOrEqual(PLANTER.length + 0.06);
    expect(b.max.z - b.min.z).toBeLessThanOrEqual(PLANTER.depth + 0.14);
    expect(PLANTER.length).toBeLessThanOrEqual(1.74);
    expect(PLANTER.depth).toBeLessThanOrEqual(0.6);
    expect(b.min.y).toBeGreaterThanOrEqual(0);
    expect(b.max.y).toBeLessThanOrEqual(1.5);
    // The planting stands in the trough, and rises above its rim.
    const leaf = p.get('crown')!.reduce((a, c) => a.union(c), new THREE.Box3());
    expect(leaf.min.y).toBeGreaterThan(PLANTER.height * 0.5);
    expect(leaf.max.y).toBeGreaterThan(PLANTER.height + 0.25);
  });

  it('a finger post has four boards lettered on both sides, each pointing its own way, all above head height', () => {
    const p = boxes((k) => fingerpost(k, 'face'));
    const letters = p.get('face')!;
    expect(letters.length).toBe(FINGERS.length * 2);
    expect(FINGERS.length).toBe(4);
    for (const b of letters) expect(b.min.y).toBeGreaterThanOrEqual(2.1);
    const ways = FINGERS.map((f) => Math.round((((f.turn % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * 10));
    expect(new Set(ways).size).toBe(4);
    const b = all(p);
    expect(b.min.y).toBeGreaterThanOrEqual(0);
    expect(b.max.y).toBeLessThanOrEqual(3.8);
    // The post itself is slim: it stands on a pavement.
    const post = p.get('iron')!.reduce((a, c) => (c.max.y - c.min.y > a.max.y - a.min.y ? c : a));
    expect(post.max.x - post.min.x).toBeLessThanOrEqual(0.4);
  });

  it('each board takes its own row of the lettering', () => {
    const k = new Kit();
    fingerpost(k, 'face');
    const rows = new Set<number>();
    for (const g of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('face')!) {
      const uv = g.getAttribute('uv');
      let lo = 1;
      let hi = 0;
      for (let i = 0; i < uv.count; i++) {
        lo = Math.min(lo, uv.getY(i));
        hi = Math.max(hi, uv.getY(i));
      }
      expect(hi - lo).toBeCloseTo(1 / FINGERS.length, 3);
      rows.add(Math.round(lo * FINGERS.length));
    }
    expect(rows.size).toBe(FINGERS.length);
  });
});

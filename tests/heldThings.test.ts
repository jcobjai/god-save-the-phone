import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HELD, HeldThings, heldShape } from '../src/render/heldThings';
import { Held } from '../src/slice/held';

// GFX-MAP, step 178: tea, chips, a notebook, a map: each was a box of one colour.
describe('what people hold', () => {
  it('is a thing of the right size, in more than one colour, cheap', () => {
    for (const kind of HELD) {
      const g = heldShape(kind);
      g.computeBoundingBox();
      const s = g.boundingBox!.getSize(new THREE.Vector3());
      const most = Math.max(s.x, s.y, s.z);
      expect(most, kind).toBeGreaterThan(0.05);
      expect(most, kind).toBeLessThan(0.62);
      const c = g.getAttribute('color');
      const seen = new Set<string>();
      for (let i = 0; i < c.count; i++) seen.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(3)).join());
      expect(seen.size, kind).toBeGreaterThan(1);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i]!)) throw new Error(kind);
      expect((g.index?.count ?? p.count) / 3, kind).toBeLessThan(1200);
    }
  });
  it('stays upright whatever the arm does, where the hand is', () => {
    const root = new THREE.Group();
    const held = new HeldThings(root, 4);
    const hand = new THREE.Matrix4().makeRotationX(2).setPosition(3, 1, 5);
    held.begin();
    held.inHand('mug', hand, 0.7);
    held.end();
    const m = new THREE.Matrix4();
    held.mesh('mug').getMatrixAt(0, m);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(m);
    expect(up.y).toBeGreaterThan(0.97);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    expect(at.distanceTo(new THREE.Vector3(3, 1, 5))).toBeLessThan(0.5);
    held.begin();
    held.end();
    expect(held.mesh('mug').visible).toBe(false);
  });
  it('leaves out what there is no room for', () => {
    const held = new HeldThings(new THREE.Group(), 2);
    held.begin();
    for (let i = 0; i < 5; i++) held.at('camera', new THREE.Matrix4());
    held.end();
    expect(held.mesh('camera').count).toBe(2);
  });
  it('lies in the shade when whoever holds it does (step 616: a pint glowed in a dark street)', () => {
    new Held(2).root.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) expect(o.receiveShadow, o.name).toBe(true);
    });
  });
});

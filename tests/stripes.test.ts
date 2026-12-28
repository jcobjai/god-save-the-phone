import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { planFor } from '../src/slice/merge';
import { shopfront } from '../src/slice/shops';
import { STRIPES_FRAGMENT, partnerOf, readStripe } from '../src/slice/stripes';

// GFX-MAP, step 510: the stripes of an awning seen down the street are thinner than a pixel, and it boiled like snow.
describe('the stripes of an awning', () => {
  const [a, b] = [0x204060, 0xefe6d2];
  const k = new Kit();
  k.lean = true;
  const yaw = 2.2;
  k.at(new THREE.Matrix4().makeRotationY(yaw).setPosition(40, 0.12, -70), () => shopfront(k, 8, { id: 't', paint: 0x223344, accent: 0xffffff, sign: 'card', goods: 'coffee', door: 0.5, lights: 3, riser: 0.5, awning: { a, b, drop: 0.5 } } as never, new Rng(4)));
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;

  for (const name of ['striped', 'stripedEdge']) it(`${name}: each knows how many it is along and the colour of the next`, () => {
    const list = parts.get(name)!;
    expect(list.length).toBeGreaterThan(20);
    const seen = new Set<number>();
    for (const g of list) {
      const [uv, c] = [g.getAttribute('uv'), g.getAttribute('color')];
      const at = Array.from({ length: uv.count }, (_, i) => readStripe(uv.getX(i), uv.getY(i)));
      const n = at.map((s) => s.along);
      expect(Math.max(...n) - Math.min(...n)).toBeCloseTo(1, 5);
      seen.add(Math.min(...n));
      expect(new Set(at.map((s) => s.code)).size).toBe(1);
      // Its partner is the other of the two.
      const mine = new THREE.Color(c.getX(0), c.getY(0), c.getZ(0));
      const other = partnerOf(at[0]!.code);
      const dark = mine.r < 0.3;
      expect(Math.abs(other.r - new THREE.Color(dark ? b : a).r)).toBeLessThan(0.08);
      if (name === 'stripedEdge') {
        for (const s of at) {
          expect(s.down).toBeGreaterThan(-0.001);
          expect(s.down).toBeLessThan(0.3);
          expect(Math.cos(s.way)).toBeCloseTo(Math.sin(yaw), 3);
          expect(Math.sin(s.way)).toBeCloseTo(Math.cos(yaw), 3);
        }
      }
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('are told apart in the material all share, melt at the lens and blow as before', () => {
    const m = (ud: object): THREE.Material => Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { userData: ud });
    const { plan } = planFor(new Map([['striped', m({ lensClear: true, striped: true })], ['stripedEdge', m({ lensClear: true, swings: true, striped: true })]]));
    expect(plan.get('striped')!.data[3]).toBe(1.25);
    expect(plan.get('stripedEdge')!.data[3]).toBe(2.75);
    expect(STRIPES_FRAGMENT).toContain('fwidth');
    expect(GFX.stripes.gone).toBeLessThanOrEqual(1);
  });
});

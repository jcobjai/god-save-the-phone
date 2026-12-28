import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { OVER_STREET } from '../src/config';
import { Kit } from '../src/slice/kit';
import { farFade } from '../src/slice/pieceForms';

// GFX-MAP, step 393: strings of flags, house flags, scaffolds and boards to let came whole in one frame at the edge of their reach.
describe('a piece seen from afar (step 393)', () => {
  it('melts away before it is put out, all of it', () => {
    const k = new Kit();
    k.box('paint', 100, 0, -40, 0.1, 5, 0.1, 0xffffff);
    k.box('paint', 112, 0, -40, 0.1, 5, 0.1, 0xffffff);
    const mats = new Map([['paint', new THREE.MeshStandardMaterial()]]);
    const p = { id: 'string0', x: 106, z: -40, group: k.build(mats as never), see: OVER_STREET.see };
    farFade(p);
    let n = 0;
    p.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      n++;
      const a = o.geometry.getAttribute('aDissolve');
      expect(a.count).toBe(1);
      const [start, way, from, to] = [a.getX(0), a.getY(0), a.getZ(0), a.getW(0)];
      expect([start, way]).toEqual([0, 0]);
      // It is put out by its middle: its nearest end must be gone by then.
      expect(to).toBeLessThanOrEqual(OVER_STREET.see - 6);
      expect(to).toBeGreaterThan(OVER_STREET.see - 9);
      expect(from).toBeLessThan(to * 0.9);
      expect(o.geometry.getAttribute('position').count).toBeGreaterThan(20);
    });
    expect(n).toBeGreaterThan(0);
  });
  it('is left alone if it has no reach of its own', () => {
    const k = new Kit();
    k.box('paint', 0, 0, 0, 1, 1, 1, 0xffffff);
    const p = { id: 'gate', x: 0, z: 0, group: k.build(new Map([['paint', new THREE.MeshStandardMaterial()]]) as never) };
    farFade(p);
    p.group.traverse((o) => o instanceof THREE.Mesh && expect(o.geometry.getAttribute('aDissolve')).toBeUndefined());
  });
});

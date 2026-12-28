import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { blankPose, farTorso, Figures } from '../src/render/Figures';
import { pedOutfit } from '../src/render/wardrobe';
import type { People } from '../src/people/People';

// GFX-MAP, step 62: past 42 m a pedestrian is the old figure, and changed clothes and grew shoulders on the way.
describe('the figure far off is the person near by', () => {
  it('has no white shirt front where the sculpted jacket is done up', () => {
    expect(farTorso('fig_denim')).toBe('fig_hijab');
    expect(farTorso('fig_blouse')).toBe('fig_hijab');
    // Nor an orange scarf, or gold braid, that nobody near by has on.
    expect(farTorso('fig_coat')).toBe('fig_hijab');
    expect(farTorso('fig_kurta')).toBe('fig_hijab');
    expect(farTorso('fig_suit')).toBe('fig_suit');
  });
  it('is no wider at the shoulder than the sculpted one, when there is one', () => {
    const o = pedOutfit(5);
    const arms = (people: boolean): number => {
      const f = new Figures(2);
      if (people) f.people = { wants: () => false, begin: () => undefined, end: () => undefined } as unknown as People;
      f.begin();
      f.add(new THREE.Matrix4(), o, blankPose());
      f.end();
      const m = new THREE.Matrix4();
      (f.root.getObjectByName('figure_upper_arm') as THREE.InstancedMesh).getMatrixAt(0, m);
      return Math.abs(m.elements[12]!);
    };
    expect(arms(true)).toBeLessThan(arms(false) - 0.02);
  });
});

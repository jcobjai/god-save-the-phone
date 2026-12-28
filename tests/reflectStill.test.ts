import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { onlyStill, stillAlone } from '../src/slice/reflectPlan';

// GFX-MAP, step 197: what glass reflects is taken every 40 m; whoever walked by then stood in the windows until the next time, and each face drew the shadows over again.
describe('what glass reflects is what stands still', () => {
  const scene = (): THREE.Scene => {
    const s = new THREE.Scene();
    for (const name of ['city', 'people', 'fleet', 'litter', 'town', 'sky']) {
      const g = new THREE.Group();
      g.name = name;
      s.add(g);
    }
    s.getObjectByName('people')!.visible = true;
    s.getObjectByName('fleet')!.visible = false;
    return s;
  };
  it('no people, cars or leaves, and the shadows as they are; all of it back afterwards', () => {
    const s = scene();
    const map = { autoUpdate: true };
    let seen: string[] = [];
    onlyStill(s, map, true, () => {
      seen = s.children.filter((o) => o.visible).map((o) => o.name);
      expect(map.autoUpdate).toBe(false);
    });
    expect(seen).toEqual(['city', 'sky']);
    expect(s.children.filter((o) => o.visible).map((o) => o.name)).toEqual(['city', 'people', 'litter', 'town', 'sky']);
    expect(map.autoUpdate).toBe(true);
  });
  // Step 491: a compile looks at everything in the scene, shown or not.
  it('has only that in the scene while its shaders are asked for, with no light of the sky, and then all of it again', () => {
    const s = scene();
    const sky = (s.environment = new THREE.Texture());
    const all = s.children;
    const names = [...all].map((o) => o.name);
    expect(() => stillAlone(s, () => {
      expect(s.children.map((o) => o.name)).toEqual(['city', 'sky']);
      expect(s.environment).toBeNull();
      throw new Error('lost');
    })).toThrow('lost');
    expect(s.children).toBe(all);
    expect(all.map((o) => o.name)).toEqual(names);
    expect(s.environment).toBe(sky);
  });
  it('also when the drawing fails, and with no shadows drawn yet it draws them', () => {
    const s = scene();
    const map = { autoUpdate: true };
    expect(() => onlyStill(s, map, false, () => { expect(map.autoUpdate).toBe(true); throw new Error('lost'); })).toThrow('lost');
    expect(s.getObjectByName('people')!.visible).toBe(true);
    expect(map.autoUpdate).toBe(true);
  });
});

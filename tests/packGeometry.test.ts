import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { packGeometry } from '../src/render/pack';
import { TileSoup } from '../src/render/tileSoup';

describe('the light picture, packed (MOBILE)', () => {
  it('is the same triangles in less than half the room', () => {
    const soup = new TileSoup();
    for (let i = 0; i < 12; i++) {
      soup.frame(i * 3, 0, i, i * 0.4);
      soup.box(0, 0.5, 0, 1, 1, 1, 0x7d3f47);
    }
    const [a, b] = [soup.geometry(), packGeometry(soup.geometry())];
    const bytes = (g: THREE.BufferGeometry): number => Object.values(g.attributes).reduce((s, v) => s + (v as THREE.BufferAttribute).array.byteLength, g.index?.array.byteLength ?? 0);
    expect(b.index!.count).toBe(a.attributes.position!.count);
    expect(bytes(b)).toBeLessThan(bytes(a) * 0.6);
    for (let v = 0; v < b.index!.count; v++) {
      const w = b.index!.getX(v);
      for (const name of ['position', 'uv', 'aTile'] as const)
        for (let c = 0; c < a.attributes[name]!.itemSize; c++) expect(b.attributes[name]!.getComponent(w, c)).toBe(a.attributes[name]!.getComponent(v, c));
      for (const name of ['normal', 'color'] as const) for (let c = 0; c < 3; c++) expect(b.attributes[name]!.getComponent(w, c)).toBeCloseTo(a.attributes[name]!.getComponent(v, c), 1);
    }
  });
});

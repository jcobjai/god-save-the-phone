import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { tileLayer } from '../src/map/tiles';
import { applyLook } from '../src/render/look';
import { pondRim, pondShores } from '../src/render/pond';

// GFX-MAP, step 159: the ponds were flat blobs of swimming-pool blue, level with the grass and with no edge.
const ground = (tris: number[][], layer: string): THREE.Mesh => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((t) => [t[0]!, 0.14, t[1]!, t[2]!, 0.14, t[3]!, t[4]!, 0.14, t[5]!]), 3));
  g.setAttribute('aTile', new THREE.Uint8BufferAttribute(tris.flatMap(() => [0, 1, 2].flatMap(() => [tileLayer(layer as 'gnd_water'), 0, 1, 0])), 4));
  return new THREE.Mesh(g);
};
// A pond 4 m square, in two blocks of the map that cut it at different places; grass to its east, slabs elsewhere.
const water = [ground([[0, 0, 0, 4, 2, 4], [0, 0, 2, 4, 2, 0]], 'gnd_water'), ground([[2, 0, 2, 2, 4, 0], [4, 0, 2, 2, 4, 4], [2, 2, 2, 4, 4, 4]], 'gnd_water')];
const lawn = ground([[4, 0, 4, 4, 8, 4], [4, 0, 8, 4, 8, 0]], 'gnd_grass');
const shores = pondShores([...water, lawn]);

describe('a pond', () => {
  it('is edged all the way round, and not where one block of the map meets the next', () => {
    expect(shores.reduce((n, s) => n + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0)).toBeCloseTo(16, 3);
    for (const s of shores) {
      const [mx, mz] = [(s.a[0] + s.b[0]) / 2 + s.out[0] * 0.1, (s.a[1] + s.b[1]) / 2 + s.out[1] * 0.1];
      expect(mx < 0 || mx > 4 || mz < 0 || mz > 4).toBe(true);
      expect(s.green).toBe(mx > 4);
    }
  });
  it('in stones that stand on its bank and lean a little over the water', () => {
    const g = pondRim(shores, 0.14).geometry;
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.x).toBeLessThan(-0.1);
    expect(b.min.x).toBeGreaterThan(-0.5);
    expect(b.min.y).toBeLessThan(0.14);
    expect(b.max.y).toBeGreaterThan(0.14 + GFX.pond.stone.high[0] * 0.9);
    // Reeds stand only where the bank is grass.
    const p = g.getAttribute('position');
    let tall = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.45) (tall++, expect(p.getX(i)).toBeGreaterThan(3));
    expect(tall).toBeGreaterThan(0);
  });
  it('and its water is dark, and shows the street as a puddle does', () => {
    const m = applyLook(new THREE.MeshLambertMaterial(), { tiled: true });
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain(`${tileLayer('gnd_water')}.0) < 0.5`);
    expect(shader.fragmentShader).toContain('puddle = max(puddle, lookPond)');
    expect(Math.max(...GFX.pond.water)).toBeLessThan(0.1);
  });
});

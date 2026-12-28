import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { playThing } from '../src/slice/play';
import { swings } from '../src/slice/swing';

// GFX-MAP, step 199: an empty swing hung as if nailed to the air, with every sign in the street moving in the wind.
describe('the swings hang loose', () => {
  const mats = new Map(['gloss', 'chrome', 'trim', 'swing', 'words'].map((n) => [n, new THREE.MeshStandardMaterial({ name: n })]));
  const k = new Kit();
  k.lean = true;
  k.move(10, 0.14, 5, () => playThing(k, 'swings', 'words', 0));
  const meshes: THREE.Mesh[] = [];
  k.build(mats).traverse((o) => void (o instanceof THREE.Mesh && meshes.push(o)));
  const loose = meshes.filter((m) => (m.material as THREE.Material).name === 'swing');
  it('chains and seats: front to back, more the lower', () => {
    expect(loose.length).toBeGreaterThan(0);
    let low = 0;
    for (const m of loose) {
      const [p, uv] = [m.geometry.getAttribute('position'), m.geometry.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) {
        expect(Math.abs(Math.sin(uv.getX(i)))).toBeCloseTo(1, 4);
        expect(uv.getY(i)).toBeCloseTo(0.14 + 2.25 - p.getY(i), 3);
        low = Math.max(low, uv.getY(i));
      }
    }
    expect(low).toBeGreaterThan(1.6);
  });
  it('and the frame stands', () => {
    const rest = meshes.filter((m) => !loose.includes(m));
    const box = new THREE.Box3();
    for (const m of rest) box.union(new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute));
    expect(box.max.y).toBeGreaterThan(2.3);
    expect(rest.some((m) => (m.material as THREE.Material).name === 'chrome')).toBe(false);
  });
});

// What is not merged into a block of street (the pieces: play areas, landmarks) is drawn with the material itself.
describe('a material that swings by itself', () => {
  const made = (kind: 2 | 3): string => {
    const m = new THREE.MeshStandardMaterial();
    let before = 0;
    m.onBeforeCompile = () => void before++;
    swings(m, kind);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '' };
    m.onBeforeCompile(shader as never, null as never);
    expect(before).toBe(1);
    expect(shader.uniforms.uSwingTime).toBeDefined();
    expect(m.customProgramCacheKey()).toContain('swing' + kind);
    return shader.vertexShader;
  };
  it('has the sum, and asks for nothing its geometry has not got', () => {
    expect(made(2)).toContain('uv.y');
    expect(made(2)).not.toContain('aSurf');
    expect(made(3)).not.toBe(made(2));
  });
});

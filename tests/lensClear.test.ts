import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHASE_CAM, DISSOLVE } from '../src/config';
import { dissolvable } from '../src/render/dissolve';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { SURF_LENS, planFor } from '../src/slice/merge';
import { FineProps } from '../src/slice/props';
import { shopfront } from '../src/slice/shops';

// GFX-MAP, step 74: a lamp post just behind the rider stood right before the lens and took a third of the picture.
describe('what stands in the street melts away right at the lens', () => {
  it('inside a short band, well short of the rider', () => {
    const { gone, whole } = DISSOLVE.lens;
    expect(gone).toBeGreaterThan(0.3);
    expect(whole).toBeGreaterThan(gone);
    expect(whole).toBeLessThan(CHASE_CAM.distance / 2);
  });
  it('for a prop, and only for what says so: a wall there would show the inside of the house', () => {
    const m = new THREE.MeshStandardMaterial();
    dissolvable(m);
    const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <clipping_planes_fragment>' };
    m.onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain(`if (vDissolve.y == 0.0 && vDissolve.x > 0.5 && dh >= smoothstep(${DISSOLVE.lens.gone.toFixed(2)}, ${DISSOLVE.lens.whole.toFixed(2)}, vDissolveDist)) discard;`);
    const mats = new Map<string, THREE.Material>();
    const any = new Proxy(mats, { get: (t, k) => (k === 'get' ? (n: string) => t.get(n) ?? (t.set(n, new THREE.MeshStandardMaterial()), t.get(n)) : k === 'has' ? () => true : Reflect.get(t, k)) });
    const f = new FineProps([{ type: 'bollard', x: 0, z: 0 }] as never, 0.12, any as never, () => undefined);
    const im = f.root.children[0] as THREE.InstancedMesh;
    const a = im.geometry.getAttribute('aDissolve');
    expect([a.getX(0), a.getY(0)]).toEqual([1, 0]);
    expect(a.getW(0)).toBeGreaterThan(0);
  });
  it('and a shop\'s awning, whole street or single stretch alike, as the old picture\'s did', () => {
    const [awning, wall] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()];
    awning.userData.lensClear = true;
    dissolvable(awning);
    dissolvable(wall);
    const frag = (m: THREE.Material): string => {
      const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <clipping_planes_fragment>' };
      m.onBeforeCompile(shader as never, null as never);
      return shader.fragmentShader;
    };
    expect(frag(awning)).toContain('if (true && dh >= smoothstep(');
    expect(frag(wall)).not.toContain('if (true');
    expect(awning.customProgramCacheKey()).not.toBe(wall.customProgramCacheKey());
  });
  it('also where the street\'s surfaces are drawn as one: its corners carry the mark', () => {
    const m = new Map<string, THREE.Material>();
    for (const n of ['canvas', 'trim']) m.set(n, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }));
    m.get('canvas')!.userData.lensClear = true;
    const { plan } = planFor(m);
    expect(plan.get('canvas')!.data[3]).toBe(1);
    expect(plan.get('trim')!.data[3]).toBe(0);
    expect(SURF_LENS).toContain('vSurf.w > 0.5');
    expect(SURF_LENS).toContain(`smoothstep(${DISSOLVE.lens.gone.toFixed(2)}, ${DISSOLVE.lens.whole.toFixed(2)}`);
  });
  it('frame and all: no iron arm left hanging in the air', () => {
    const reach = (awning: { a: number; b: number; drop: number } | undefined): number => {
      const k = new Kit();
      shopfront(k, 6, { id: 't', paint: 0x223344, accent: 0xffffff, sign: 'card', goods: 'shelves', door: 0.5, lights: 3, riser: 0.5, awning }, new Rng(3));
      const iron = k.pack(false).filter((p) => p.name === 'iron');
      return Math.max(0, ...iron.flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => p.position[i * 3 + 2]!)));
    };
    expect(reach({ a: 0x6a1c22, b: 0xefe6d2, drop: 0.5 })).toBeLessThan(Math.max(0.3, reach(undefined) + 0.01));
  });
});

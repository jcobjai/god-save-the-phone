import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SLOTS, STUFF, dyedWhole, wholeOf } from '../src/people/shade';

const part = (n: number, indexed = true): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(n), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aOpen', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).fill(3), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (indexed) g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
};

describe('somebody drawn in one go (GFX-MAP)', () => {
  it('is all their parts end to end, each vertex knowing which part it came from', () => {
    const g = wholeOf([part(3), part(6), part(9)])!;
    expect(g.getAttribute('position').count).toBe(18);
    expect(g.index!.count).toBe(18);
    const a = g.getAttribute('aPart');
    expect(Array.from({ length: 18 }, (_, i) => a.getX(i))).toEqual([0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
    // The second part's triangles point at the second part's vertices.
    expect(g.index!.getX(3)).toBe(3);
    expect(g.index!.getX(17)).toBe(17);
    expect((g.getAttribute('skinIndex').array as Uint16Array)[0]).toBe(3);
    for (const n of ['normal', 'aOpen', 'skinWeight']) expect(g.getAttribute(n).count).toBe(18);
  });

  it('leaves the parts as they were: they are shared by everybody dressed the same', () => {
    const a = part(3);
    const b = part(6);
    wholeOf([a, b]);
    expect(a.getAttribute('aPart')).toBeUndefined();
    expect(a.getAttribute('position').count).toBe(3);
    expect(b.index!.getX(0)).toBe(0);
  });

  it('is not made of more parts than the material has room for, or of parts that do not match', () => {
    expect(wholeOf(Array.from({ length: SLOTS + 1 }, () => part(3)))).toBeNull();
    expect(wholeOf([part(3), part(3, false)])).toBeNull();
    expect(wholeOf([])).toBeNull();
  });

  it('has one material that holds every part\'s dye by its place in the list', () => {
    const m = dyedWhole([{ stuff: 'hoodie', tint: 0xff0000, tint2: 0x00ff00, seed: 4, skin: 0x996644, fill: 0.3 }, { stuff: 'face', tint: 0x0000ff, stubble: 0.5, old: 1 }]);
    const u = m.userData.u as Record<string, { value: unknown }>;
    expect((u.uStuffs!.value as number[]).slice(0, 3)).toEqual([STUFF.hoodie, STUFF.face, 0]);
    expect((u.uStuffs!.value as number[]).length).toBe(SLOTS);
    expect((u.uTints!.value as THREE.Color[])[0]!.getHex()).toBe(0xff0000);
    expect((u.uTint2s!.value as THREE.Color[])[0]!.getHex()).toBe(0x00ff00);
    expect((u.uTints!.value as THREE.Color[])[1]!.getHex()).toBe(0x0000ff);
    expect((u.uFill2s!.value as number[])[1]).toBe(0.5);
    expect((u.uOlds!.value as number[])[1]).toBe(1);
    // What is the same all over them is said once.
    expect((u.uSeed!.value as number)).toBe(4);
    expect((u.uSkin!.value as THREE.Color).getHex()).toBe(0x996644);
    expect(u.uFill!.value).toBe(0.3);
    expect((u.uHide!.value as number[]).every((v) => v === 0)).toBe(true);
  });

  it('reads each part\'s dye where the one-part shader read its own, and nothing is left reading a single dye', () => {
    const m = dyedWhole([{ stuff: 'hoodie', tint: 1 }]);
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(s.fragmentShader).toContain(`uniform int uStuffs[${SLOTS}];`);
    expect(s.fragmentShader).toContain('#define uStuff uStuffs[vPart]');
    expect(s.fragmentShader).not.toMatch(/uniform int uStuff;/);
    expect(s.fragmentShader).not.toMatch(/uniform vec3 uTint;/);
    expect(s.fragmentShader).not.toMatch(/uniform float uFill2;/);
    expect(s.vertexShader).toContain('attribute float aPart;');
    expect(s.vertexShader).toContain('uHide[vPart]');
    expect(m.customProgramCacheKey()).not.toBe('people');
  });
});

describe('how finely somebody is made, by distance (GFX-MAP)', () => {
  it('follows the lines, and keeps the level it has a little past one', async () => {
    const { levelFor } = await import('../src/people/shade');
    const c = { near: 7, mid: 20, keep: 1.5 };
    expect(levelFor(3, 2, c)).toBe(0);
    expect(levelFor(10, 2, c)).toBe(1);
    expect(levelFor(30, 0, c)).toBe(2);
    // Just past a line: whoever has the finer level keeps it; whoever has not does not take it.
    expect(levelFor(8, 0, c)).toBe(0);
    expect(levelFor(8, 1, c)).toBe(1);
    expect(levelFor(21, 1, c)).toBe(1);
    expect(levelFor(21, 2, c)).toBe(2);
    expect(levelFor(21, 0, c)).toBe(1);
    expect(levelFor(9, 0, c)).toBe(1);
  });
});

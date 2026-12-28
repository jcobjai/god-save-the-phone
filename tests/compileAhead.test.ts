import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { compileAhead } from '../src/gfx/warm';

/** A renderer that notes what it is asked to compile, whose shaders are ready a few looks later. */
const fake = (never = false) => {
  const log: string[] = [];
  let target: THREE.WebGLRenderTarget | null = null;
  let asked = 0;
  const programs: { isReady(): boolean; getUniforms(): void; getAttributes(): void }[] = [];
  return {
    log,
    programs,
    asked: () => asked,
    renderer: {
      info: { programs },
      getRenderTarget: () => target,
      setRenderTarget: (t: THREE.WebGLRenderTarget | null) => void (target = t),
      compile: () => {
        log.push(`compile into ${target?.texture.type === THREE.HalfFloatType ? 'light' : 'screen'}`);
        let looks = 0;
        programs.push({ isReady: () => !never && ++looks > 2, getUniforms: () => void asked++, getAttributes: () => {} });
      },
    } as unknown as THREE.WebGLRenderer,
    target: () => target,
  };
};

describe('shaders are made side by side before anything is drawn (GFX-MAP, step 57)', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();

  it('asks for each state of the lamps in turn, for the picture the game draws into, and waits for them', async () => {
    const f = fake();
    await compileAhead(f.renderer, scene, camera, [0, 1], (s) => void f.log.push(`lamps ${s}`));
    expect(f.log).toEqual(['lamps 0', 'compile into light', 'lamps 1', 'compile into light']);
    expect(f.programs.every((p) => p.isReady())).toBe(true);
    // LOAD: and what the first drawing would ask of each has been asked.
    expect(f.asked()).toBe(2);
    expect(f.target()).toBeNull();
  });

  // Step 491: what the glass sees was drawn before its shaders were asked for, one waiting for another.
  it('asks for what else is wanted into the same picture, before the waiting', async () => {
    const f = fake();
    await compileAhead(f.renderer, scene, camera, [0], () => void f.log.push('lamps'), 1000, () => {
      f.log.push('glass');
      expect(f.programs.some((p) => p.isReady())).toBe(false);
      f.renderer.compile(scene, camera);
    });
    expect(f.log).toEqual(['lamps', 'compile into light', 'glass', 'compile into light']);
    expect(f.programs.every((p) => p.isReady())).toBe(true);
  });

  it('does not wait for ever, and puts the target back if compiling fails', async () => {
    await compileAhead(fake(true).renderer, scene, camera, [0], () => undefined, 30);
    const f = fake();
    f.renderer.compile = () => {
      throw new Error('no');
    };
    await expect(compileAhead(f.renderer, scene, camera, [0], () => undefined)).rejects.toThrow('no');
    expect(f.target()).toBeNull();
  });

  // Step 491: three gives up the soft kind for the plain one as it draws the first shadow, and the kind is part of every shader: all were made twice.
  it('for the kind of shadow that is drawn', () => {
    const src = readFileSync(new URL('../src/slice/slice.ts', import.meta.url), 'utf8');
    expect(src.match(/shadowMap\.type = THREE\.(\w+)/)![1]).toBe('PCFShadowMap');
  });
});

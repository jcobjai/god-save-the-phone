import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GFX, LOOK } from '../src/config';
import { type Thread, share } from '../src/core/share';
import { Beams } from '../src/render/Effects';
import { applyLook } from '../src/render/look';
import { lampsSeen } from '../src/render/PoliceView';

type Id = { id: number };
/** Answers in `ms`, or never. */
const thread = (ms: number | null, ended: { n: number }): Thread<Id, Id> => {
  const t: Thread<Id, Id> = { onmessage: null, onerror: null, onmessageerror: null, terminate: () => void ended.n++, postMessage: (m) => void (ms !== null && setTimeout(() => t.onmessage?.({ data: m }), ms)) };
  return t;
};
const settled = async (p: Promise<void>): Promise<() => boolean> => {
  let done = false;
  void p.then(() => (done = true));
  await vi.advanceTimersByTimeAsync(0);
  return () => done;
};

// GFX-MAP, step 68: from the review of steps 51 to 65.
describe('loading does not wait for ever on a thread that has gone quiet', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const patience = GFX.warm.patience;

  it('is let go after its patience, and the others do the rest', async () => {
    const ended = { n: 0 };
    const got: number[] = [];
    let n = 0;
    const done = await settled(share(5, 2, () => thread(n++ === 0 ? null : 10, ended), (id) => ({ id }), (d) => void got.push(d.id)));
    await vi.advanceTimersByTimeAsync(patience - 100);
    expect(done()).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(done()).toBe(true);
    expect(got).toEqual([1, 2, 3, 4]);
    expect(ended.n).toBe(2);
  });
  it('but not one that is slow and still answering', async () => {
    const got: number[] = [];
    const done = await settled(share(4, 1, () => thread(patience * 0.8, { n: 0 }), (id) => ({ id }), (d) => void got.push(d.id)));
    await vi.advanceTimersByTimeAsync(patience * 3.3);
    expect(done()).toBe(true);
    expect(got).toHaveLength(4);
  });
  it('nor on an answer that cannot be read, a job that cannot be sent, or one that cannot be used', async () => {
    const unread = thread(null, { n: 0 });
    unread.postMessage = () => void setTimeout(() => unread.onmessageerror?.({}), 1);
    const unsent = thread(null, { n: 0 });
    unsent.postMessage = () => {
      throw new Error('clone');
    };
    for (const [t, take] of [[unread, () => undefined], [unsent, () => undefined], [thread(1, { n: 0 }), () => { throw new Error('take'); }]] as const) {
      const done = await settled(share(2, 1, () => t, (id) => ({ id }), take));
      await vi.advanceTimersByTimeAsync(50);
      expect(done()).toBe(true);
    }
  });
});

describe('light on the road fades into the haze', () => {
  it('to nothing, and does not take the colour of the fog', () => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <fog_fragment>' };
    (new Beams(1).mesh.material as THREE.Material).onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).not.toContain('#include <fog_fragment>');
    expect(shader.fragmentShader).not.toContain('fogColor');
    expect(shader.fragmentShader).toContain('smoothstep(fogNear, fogFar, vFogDepth)');
    const key = (glow: boolean): string => applyLook(new THREE.MeshBasicMaterial(), { glow }).customProgramCacheKey();
    expect(key(true)).not.toBe(key(false));
  });
  it('and goes with the moped it belongs to', () => {
    expect(lampsSeen(LOOK.figureFade.from)).toBe(true);
    expect(lampsSeen(LOOK.figureFade.to + 1)).toBe(false);
  });
});

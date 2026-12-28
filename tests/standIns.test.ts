import * as THREE from 'three';
import { afterAll, describe, expect, it, vi } from 'vitest';

// A page that counts what is drawn on its canvases: enough for the landmark faces, which only draw.
let calls = 0;
const anything: unknown = new Proxy(function () {}, {
  get: (_t, p) => (p === Symbol.toPrimitive ? () => 0 : anything),
  set: () => true,
  apply: () => {
    calls++;
    return anything;
  },
});
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => anything }) });
afterAll(() => vi.unstubAllGlobals());

describe('the load-time stand-ins for landmark lettering (GFX-MAP, step 42, from the review)', () => {
  it('make the screens\' materials without starting their redraw: nothing is drawn until a landmark has a screen', async () => {
    const { standIns, tickSignatures } = await import('../src/slice/signature');
    const mats = new Map<string, THREE.Material>();
    const group = standIns(mats);
    expect(group.visible).toBe(false);
    expect(mats.has('sig:screen')).toBe(true);
    const before = calls;
    expect(before).toBeGreaterThan(0);
    for (let t = 1000; t < 3000; t += 130) tickSignatures(t);
    expect(calls).toBe(before);
  });
});

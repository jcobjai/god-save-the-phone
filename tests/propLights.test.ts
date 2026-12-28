import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MODELS as FAR } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';
import { Kit } from '../src/slice/kit';
import { MODELS, propLights } from '../src/slice/props';

// What each kind is drawn with near the camera (its faces go by the name asked for).
const madeOf = (type: string): string[] => {
  const k = new Kit();
  MODELS[type]!(k, new Proxy({}, { get: (_, n) => `face:${String(n)}` }) as Record<string, string>);
  return k.pack(false).map((p) => p.name);
};

// GFX-MAP, step 60: by night the far beacon and phone box were lit and the near ones dark, so they went out as you rode up.
describe('a street light that is lit from far off is lit from near', () => {
  const lights = new Map<string, THREE.Material>();
  propLights(lights);
  it('comes up with the night', () => {
    for (const [name, m] of lights) expect(m.userData.glows, name).toBeGreaterThan(0);
  });
  it('is in the beacon and the phone box', () => {
    for (const type of ['belisha', 'phone_box']) expect(madeOf(type).filter((n) => lights.has(n)), type).not.toHaveLength(0);
  });
  it('and the bus stop\'s advert, lit near, is lit far', () => {
    expect(madeOf('bus_stop')).toContain('face:poster');
    const s = new TileSoup();
    FAR.bus_stop!(s, 0);
    const plain = new TileSoup();
    plain.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], 'glow_white');
    const layer = (g: THREE.BufferGeometry): number[] => Array.from({ length: g.getAttribute('position').count }, (_, i) => g.getAttribute('aTile').getX(i));
    expect(layer(s.geometry())).toContain(layer(plain.geometry())[0]);
  });
});

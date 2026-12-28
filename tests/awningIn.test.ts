import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { SURF_IN, SWAPS, planFor } from '../src/slice/merge';
import { shutterOf } from '../src/slice/shutter';
import { type ShopSpec, shopfront } from '../src/slice/shops';

// GFX-MAP, step 556: at eleven at night the shutters were down and the awnings still out over them.
const shop = (sign: string, id = 't_records', plain?: true): ShopSpec => ({ id, paint: 0x335544, accent: 0xddaa33, sign, goods: 'records', door: 0.5, lights: 4, riser: 0.5, awning: { a: 0x224433, b: 0xeeeeee, drop: 0.5, plain } }) as ShopSpec;
const names = Array.from({ length: 30 }, (_, i) => `sg:SHOP ${i}`);
const shuts = names.find((sign) => shutterOf(shop(sign)))!;
const stays = names.find((sign) => !shutterOf(shop(sign)))!;
const cloth = (s: ShopSpec): string[] => {
  const k = new Kit();
  shopfront(k, 6, s, new Rng(3));
  return [...(k as unknown as { parts: Map<string, unknown> }).parts.keys()].filter((n) => /^(canvas|striped|valance)/.test(n)).sort();
};
describe('an awning', () => {
  it('goes in with the shutters, all of it, where there are any', () => {
    expect(cloth(shop(shuts))).toEqual(['canvasIn', 'stripedEdgeIn', 'stripedIn']);
    expect(cloth(shop(shuts, 't_records', true))).toEqual(['canvasIn', 'valanceIn']);
    expect(cloth(shop(stays))).toEqual(['canvas', 'striped', 'stripedEdge']);
  });
  it('is told from the rest of the cloth by a number no metal has', () => {
    const std = (goesIn: boolean): THREE.Material => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
      m.userData = { lensClear: true, goesIn };
      return m;
    };
    const { plan } = planFor(new Map([['canvas', std(false)], ['canvasIn', std(true)]]));
    expect(plan.get('canvas')!.data[2]).toBe(0);
    expect(plan.get('canvasIn')!.data).toEqual([0, 1, -1, 1]);
    expect(SURF_IN).toContain('vSurf.z < -0.5');
    // And it is no less than nothing metal.
    expect(SWAPS.find((s) => s[0] === 'metalnessmap_fragment')![3]).toContain('max(vSurf.z, 0.0)');
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { shopType } from '../src/map/shops';
import { MAKES, makesOf, shoe, shoeBox } from '../src/slice/footwear';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';
import { made, room } from './lib/rooms';

// GFX-MAP, step 562: every shoe in the shoe, sports and boutique shops was three blocks, and its box had neither lid nor label.
const of = (build: (k: Kit) => void) => made(build, room(5, 3));
describe('a shoe', () => {
  it('is one of five makes, each of its own outline, a foot long and cheap', () => {
    const seen = new Set<string>();
    for (const make of MAKES) {
      const { parts, tris } = of((k) => shoe(k, make, 0, 0, 0, 0x5a3018));
      const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
      expect(b.min.y, make).toBeGreaterThanOrEqual(-0.001);
      expect(b.max.z - b.min.z, make).toBeGreaterThan(0.24);
      expect(b.max.z - b.min.z, make).toBeLessThan(0.31);
      expect(b.max.x - b.min.x, make).toBeLessThan(0.115);
      expect(tris, make).toBeLessThan(make === 'trainer' ? 112 : 90); // (Step 621: its panels.)
      seen.add(b.max.y.toFixed(3));
    }
    expect(seen.size).toBeGreaterThan(3);
  });
  it('faces outwards all over, so that it is lit as it should be', () => {
    for (const make of MAKES) {
      const { parts } = of((k) => shoe(k, make, 0, 0, 0, 0x5a3018));
      const upper = parts.reduce((a, p) => (p.g.getAttribute('position').count > a.g.getAttribute('position').count ? p : a));
      const [p, n] = [upper.g.getAttribute('position'), upper.g.getAttribute('normal')];
      let out = 0;
      for (let i = 0; i < p.count; i++) out += Math.sign(p.getX(i) * n.getX(i));
      expect(out, make).toBeGreaterThan(p.count * 0.5);
    }
  });
  it('is a trainer in a sports shop, and not in the others alone', () => {
    for (const type of ['sport', 'boutique'] as const) for (const n of shopType(type).names) expect(makesOf(`sg:${n}`), n).toEqual(['trainer']);
    for (const n of shopType('shoes').names) expect(new Set(makesOf(`sg:${n}`)).size, n).toBeGreaterThan(2);
  });
});
it('its box has a lid and a label', () => {
  const { parts, tris } = of((k) => shoeBox(k, 0, 0, 0, 0xf2efe6, 0x5a3018));
  expect(parts.length).toBeGreaterThan(2);
  expect(tris).toBeLessThan(24);
});
it('a wall of boxes is there from over the street too', () => {
  const k = new Kit();
  k.lite = { size: 0.3, span: 0.05, denseUnder: 0, dense: 1e9 } as unknown as Kit['lite'];
  shopfront(k, 7, { id: 't_shoes', paint: 1, accent: 2, sign: 'sg:HEEL & TOE', goods: 'shoes', door: 0.5, lights: 4, riser: 0.35, depth: 3 }, new Rng(7));
  const far = (k as unknown as { liteParts: Map<string, THREE.BufferGeometry[]> }).liteParts.get('shop')!.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
  expect(far.filter((b) => b.max.z < -2.6 && b.max.x - b.min.x > 5 && b.max.y < 1.2).length).toBeGreaterThan(4);
});

// Step 621: two hundred trainers on a wall, each of one colour from heel to toe.
it('a trainer is made of panels in two colours, on its surface and not adrift of it', () => {
  const colours = (make: (typeof MAKES)[number]): Set<string> => {
    const m = made((k) => shoe(k, make, 0, 1, -2, 0xc02a22), room(4, 4));
    const out = new Set<string>();
    for (const p of m.parts) {
      const c = p.g.getAttribute('color');
      // (By hue: the light on it varies.)
      const [r, g, b] = [c.getX(0), c.getY(0), c.getZ(0)];
      const top = Math.max(r, g, b, 1e-6);
      out.add([r, g, b].map((v) => (v / top).toFixed(1)).join());
      expect(p.b.max.x - p.b.min.x, make).toBeLessThan(0.11);
    }
    return out;
  };
  const m = made((k) => shoe(k, 'trainer', 0, 1, -2, 0xc02a22), room(4, 4));
  expect(m.tris).toBeLessThan(112);
  expect(m.parts.length).toBeGreaterThan(made((k) => shoe(k, 'boot', 0, 1, -2, 0xc02a22), room(4, 4)).parts.length);
  expect(colours('trainer').size).toBeGreaterThan(2);
});

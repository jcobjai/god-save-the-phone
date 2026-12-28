import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { BOARD_LIGHT_GLSL, boardLight, marked, marksOf } from '../src/slice/boardLight';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { shutterOf } from '../src/slice/shutter';
import type { MergeTo } from '../src/slice/merge';
import { SignBook } from '../src/slice/signBook';
import { signSheet } from '../src/slice/signSheet';

// GFX-MAP, step 519: a shop's board has lamps on swan necks over it, and glowed all over alike as if there were a tube behind it.
const spec = (sign: string): Building => ({
  a: [0, 0], b: [7, 0], h: 13, wall: 'brickStock', wallColor: 0xffffff, bays: 4, storeys: 2, winW: 1.1,
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a, guard: true },
  trim: 'portland', trimColor: 0xe2dac8, top: 'dentil', bands: true, boxes: true, caps: [true, false],
  shop: { id: 't_books', paint: 0x335544, accent: 0xddaa33, sign, goods: 'books', door: 0.5, lights: 4, riser: 0.5 },
}) as unknown as Building;

describe('a board under its swan-necked lamps', () => {
  const H = GFX.signs.under.high;
  it('is brightest at the top under a lamp, dim between two and along its foot, dark nowhere', () => {
    const [under, between, foot] = [boardLight(0, H * 0.9, 2), boardLight(1, H * 0.9, 2), boardLight(0, 0, 2)];
    expect(under).toBeGreaterThan(between * 1.8);
    expect(under).toBeGreaterThan(foot * 1.8);
    expect(boardLight(1, 0, 2)).toBeGreaterThan(0.1);
    expect(under).toBeLessThan(1.8);
  });
  it('is the same under every lamp', () => {
    for (const x of [0.2, 0.7, 1]) expect(boardLight(x + 2, 0.3, 2)).toBeCloseTo(boardLight(x, 0.3, 2), 6);
  });
  it('has where its lamps are on each corner, to be read back anywhere along it', () => {
    const c = marked(3, 0.25, 1.6);
    expect(Math.min(...c)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...c)).toBeLessThanOrEqual(1);
    const b = marksOf(c)!;
    expect(b.x).toBeCloseTo(3 * 1.6, 5);
    expect(b.y).toBeCloseTo(0.25, 5);
    expect(b.apart).toBeCloseTo(1.6, 5);
    expect(marksOf([1, 1, 1])).toBeNull();
  });
  // Step 522: and once the shop has shut they are off.
  it('says whose lamps go off with the shop, and is dark then but for the street\'s light', () => {
    for (const apart of [0.8, 3, 7]) {
      expect(marksOf(marked(1, 0.3, apart, true))).toMatchObject({ shuts: true });
      expect(marksOf(marked(1, 0.3, apart, true))!.apart).toBeCloseTo(apart, 5);
      expect(marksOf(marked(1, 0.3, apart))).toMatchObject({ shuts: false });
      expect(marksOf(marked(1, 0.3, apart))!.apart).toBeCloseTo(apart, 5);
    }
    expect(BOARD_LIGHT_GLSL).toContain('uniform float uShopLamps;');
    const front = (sign: string): Set<string> => {
      const k = new Kit();
      k.lean = true;
      building(k, 7, spec(sign), new Rng(3));
      const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
      const g = parts.get(sign)![0]!.getAttribute('color').array;
      expect(marksOf([g[0]!, g[1]!, g[2]!])!.shuts).toBe(parts.has('lampDay'));
      return new Set(parts.keys());
    };
    const names = Array.from({ length: 12 }, (_, i) => `sg:BOOKS ${i}`);
    const shut = names.filter((n) => shutterOf({ id: 't_books', sign: n }));
    expect(shut.length).toBeGreaterThan(0);
    expect(shut.length).toBeLessThan(12);
    for (const n of names) expect(front(n).has('lampDay')).toBe(shut.includes(n));
  });
  const colours = (lamps?: { at: number; apart: number }, mat = 'sg:X'): number[] => {
    const k = new Kit();
    k.lean = true;
    signSheet(k, mat, 1, 0.03, 0, 6, 0.56, 0.5, lamps);
    return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get(mat)![0]!.getAttribute('color').array];
  };
  it('tells the picture so, and a board with no lamps, or one that is not in the book, is as it was', () => {
    const c = colours({ at: 0.5, apart: 1.5 });
    expect(marksOf(c.slice(0, 3))).not.toBeNull();
    expect(new Set(colours())).toEqual(new Set([1]));
    expect(new Set(colours({ at: 0.5, apart: 1.5 }, 'sign'))).toEqual(new Set([1]));
  });
  it('only by its glow: the marks are no colour of its paint', () => {
    const mats = new Map<string, THREE.Material>();
    new SignBook(mats, new Map<string, MergeTo>(), { w: 4, h: 2, layers: 2 }).ready(new THREE.MeshStandardMaterial());
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    (mats.get('signs0') as THREE.MeshStandardMaterial).onBeforeCompile(s as never, null as never);
    expect(s.fragmentShader).toContain(BOARD_LIGHT_GLSL);
    expect(s.fragmentShader).not.toContain('#include <color_fragment>');
    expect(s.fragmentShader).toContain('totalEmissiveRadiance *= boardLight( vColor.rgb )');
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { flood, floodAt, floodlit, halo, onWall } from '../src/slice/flood';
import type { Building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { splayOf } from '../src/slice/splay';

// GFX-MAP, step 116: at night the great stone fronts stood as black as the brick beside them.
const R = GFX.flood;
const at = [0.75, 2.6, 4.4, 6.25];
const b = (o: object) => ({ a: [8, 0] as const, b: [16, 0] as const, h: 20, wall: 'brickStock', giant: false, office: undefined, podium: false, shop: { goods: 'coffee', id: 't_x' }, ...o }) as unknown as Parameters<typeof floodlit>[0];

describe('light up a front at night', () => {
  it('starts at each pier, spreads and fades as it climbs, and is gone at the top', () => {
    expect(floodAt(2.6, 0.6, at, 12, R)).toBeGreaterThan(0.6);
    expect(floodAt(2.6, 0.6, at, 12, R)).toBeGreaterThan(floodAt(2.6, 5, at, 12, R));
    expect(floodAt(2.6, 5, at, 12, R)).toBeGreaterThan(floodAt(2.6, 10, at, 12, R));
    // Between two lamps it is dark low down, and no longer so high up.
    expect(floodAt(3.5, 0.6, at, 12, R)).toBeLessThan(floodAt(2.6, 0.6, at, 12, R) * 0.3);
    expect(floodAt(3.5, 7, at, 12, R)).toBeGreaterThan(floodAt(2.6, 7, at, 12, R) * 0.6);
    for (const x of at) expect(floodAt(x, 12, at, 12, R)).toBeCloseTo(0, 5);
    for (let x = 0; x < 7; x += 0.1) for (let y = 0; y < 12; y += 0.2) {
      expect(floodAt(x, y, at, 12, R)).toBeLessThanOrEqual(1);
      expect(floodAt(x, y, at, 12, R)).toBeGreaterThanOrEqual(0);
    }
  });
  it('is for the grand ones: columns, stores, theatres, banks and hotels, and some of the tall stone', () => {
    expect(floodlit(b({ giant: true }))).toBe(true);
    for (const goods of ['counters', 'theatre', 'bank', 'hotel']) expect(floodlit(b({ shop: { goods, id: 't_x' } })), goods).toBe(true);
    expect(floodlit(b({}))).toBe(false);
    expect(floodlit(b({ giant: true, podium: true }))).toBe(false);
    expect(floodlit(b({ giant: true, shop: { goods: 'none', id: 'side' } }))).toBe(false);
    expect(floodlit(b({ giant: true, office: {} }))).toBe(false);
    const stone = Array.from({ length: 200 }, (_, i) => floodlit(b({ wall: 'portland', a: [i * 8, 3], b: [i * 8 + 8, 3] }))).filter(Boolean).length;
    expect(stone).toBeGreaterThan(200 * R.share * 0.6);
    expect(stone).toBeLessThan(200 * R.share * 1.4);
    expect(floodlit(b({ wall: 'portland', h: 9, a: [0, 3], b: [8, 3] }))).toBe(false);
  });
  it('is a sheet before the wall, over the shop, and few triangles', () => {
    const k = new Kit();
    k.lean = true;
    flood(k, 7, 18, at);
    const [g] = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('spill')!;
    const box = new THREE.Box3().setFromBufferAttribute(g!.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.x).toBeGreaterThanOrEqual(-0.001);
    expect(box.max.x).toBeLessThanOrEqual(7.001);
    expect(box.min.y).toBeGreaterThan(3.9);
    expect(box.max.y).toBeLessThanOrEqual(18);
    expect(box.max.z - box.min.z).toBeCloseTo(0, 5);
    expect(g!.getAttribute('position').count / 3).toBeLessThan(400);
  });
  // Step 301: the sheet stands off its wall. Seen aslant, its end lay over whatever was behind that end: the next front's sheet
  // (the two multiply) or a lit window: a burning line up the corner.
  it('says to its material where it is along its front, and no other light on the walls does', () => {
    const k = new Kit();
    k.lean = true;
    flood(k, 7, 18, at);
    halo(k, 2, 2, 0.05, 7);
    const l = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('spill')!;
    const [p, uv] = [l[0]!.getAttribute('position'), l[0]!.getAttribute('uv')];
    for (let i = 0; i < p.count; i++) {
      expect(uv.getX(i)).toBeCloseTo(p.getX(i), 4);
      expect(uv.getY(i)).toBeCloseTo(7 + 2, 4);
    }
    for (const g of l.slice(1)) for (let i = 0; i < g.getAttribute('uv').count; i++) expect(g.getAttribute('uv').getY(i)).toBeLessThanOrEqual(1);
  });
  // Step 521: a lamp screwed to the wall lit the bricks beside it hardly more than those a yard off.
  it('of a door lamp: hot right by it, soon less, and drawn finely enough there for its light to be round', () => {
    const k = new Kit();
    k.lean = true;
    halo(k, 3, 2.3, 0.05, 7);
    const g = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('spill')![0]!;
    const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
    const near = (d0: number, d1: number): number[] => Array.from({ length: p.count }, (_, i) => i).filter((i) => { const d = Math.hypot(p.getX(i) - 3, p.getY(i) - 2.3); return d >= d0 && d <= d1; }).map((i) => c.getX(i));
    const mean = (l: number[]): number => l.reduce((s, v) => s + v, 0) / l.length;
    expect(near(0.1, 0.35).length).toBeGreaterThan(0);
    expect(mean(near(0, 0.01))).toBeGreaterThan(mean(near(0.4, 0.7)) * 2.2);
    expect(mean(near(0.4, 0.7))).toBeGreaterThan(mean(near(1.2, 1.7)) * 1.5);
    expect(p.count / 3).toBeLessThan(260);
  });
  it('lights the wall behind it as it is seen, not what is past the end of that wall', () => {
    expect(onWall(3, 0, 1)).toBe(3);
    expect(onWall(6.9, 0.9, 0.44)).toBeGreaterThan(7);
    expect(onWall(0.1, -0.9, 0.44)).toBeLessThan(0);
  });
  it('is on the short wall at a corner of a lit front, and of no other', () => {
    const stone = (goods: string) => ({ ...(b({ shop: { goods, id: 't_x' }, trim: 'portland', win: {}, storeys: 4, bays: 4, winW: 1 }) as unknown as Building), wall: 'portland' }) as Building;
    expect(splayOf(stone('bank'), [0, 0], [1.6, 0], 1.6).lit).toBe(true);
    expect(splayOf({ ...stone('coffee'), h: 9 }, [0, 0], [1.6, 0], 1.6).lit).toBe(false);
  });
});

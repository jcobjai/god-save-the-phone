import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { shopfront, type ShopSpec } from '../src/slice/shops';

const barber: ShopSpec = { id: 't_barber', paint: 0x223366, accent: 0xffffff, sign: 'sg:SHORT BACK', goods: 'barber', door: 0.5, lights: 5, riser: 0.35 };
const pub: ShopSpec = { id: 't_pub', paint: 0x1c3a2a, accent: 0xc9a24a, sign: 'sg:THE CROOKED CROWN', goods: 'pub', door: 0.5, lights: 4, riser: 0.6 };

/** Each material's parts as [min x, max x] spans, and the kit. */
const built = (w: number, s: ShopSpec): { spans: (mat: string) => [number, number][]; count: number; people: number[] } => {
  const k = new Kit();
  shopfront(k, w, s, new Rng(7));
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  let count = 0;
  for (const l of parts.values()) count += l.length;
  return {
    count,
    people: k.people.map((p) => new THREE.Vector3().setFromMatrixPosition(p.at).x),
    spans: (mat) =>
      (parts.get(mat) ?? []).map((g) => {
        g.computeBoundingBox();
        return [g.boundingBox!.min.x, g.boundingBox!.max.x];
      }),
  };
};

describe('GFX-MAP: the corner shop has a front on both streets', () => {
  const W = 12;
  const T = 4.2;
  const spec: ShopSpec = { ...barber, trim: [T, 0], open: [true, false], wing: [pub, null] };

  it('letters the given-up stretch as the shop that has the corner, and this shop only over its own', () => {
    const b = built(W, spec);
    const theirs = b.spans(pub.sign);
    expect(theirs.length).toBe(1);
    expect(theirs[0]![0]).toBeGreaterThan(0.3);
    expect(theirs[0]![1]).toBeLessThan(T - 0.3);
    const own = b.spans(barber.sign);
    expect(own.length).toBe(1);
    expect(own[0]![0]).toBeGreaterThan(T + 0.3);
    expect(own[0]![1]).toBeLessThan(W - 0.3);
  });

  it('glazes the given-up stretch from end to end with no door, and keeps this shop\'s door in its own part', () => {
    const b = built(W, spec);
    const glass = b.spans('glass');
    const wing = glass.filter(([, x1]) => x1 <= T);
    expect(wing.length).toBeGreaterThanOrEqual(2);
    expect(Math.min(...wing.map((g) => g[0]))).toBeCloseTo(0.34, 2);
    expect(Math.max(...wing.map((g) => g[1]))).toBeCloseTo(T - 0.34, 2);
    // The lobby floor is the door: one, in this shop's own part.
    const lobby = b.spans('mosaic');
    expect(lobby.length).toBe(1);
    expect(lobby[0]![0]).toBeGreaterThan(T);
  });

  it('has this shop\'s room, stock and people only behind its own part, open to the corner', () => {
    const b = built(W, spec);
    const room = b.spans('shop');
    expect(Math.min(...room.map((g) => g[0]))).toBeCloseTo(T, 2);
    for (const x of b.people) expect(x).toBeGreaterThan(T);
  });

  it('paints the given-up stretch in the corner shop\'s colour', () => {
    const k = new Kit();
    shopfront(k, W, spec, new Rng(7));
    const paint = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('paint')!;
    const want = new THREE.Color(pub.paint);
    const own = new THREE.Color(barber.paint);
    let theirs = 0;
    let ours = 0;
    for (const g of paint) {
      g.computeBoundingBox();
      const c = g.getAttribute('color');
      const is = (q: THREE.Color): boolean => Math.abs(c.getX(0) - q.r) < 1e-4 && Math.abs(c.getY(0) - q.g) < 1e-4 && Math.abs(c.getZ(0) - q.b) < 1e-4;
      if (g.boundingBox!.max.x <= T + 0.05 && is(want)) theirs++;
      if (g.boundingBox!.max.x <= T - 0.4 && is(own)) ours++;
    }
    expect(theirs).toBeGreaterThan(3);
    expect(ours).toBe(0);
  });

  it('leaves a stretch too short to be a front, or a shop left too narrow for its door, as it was', () => {
    const same = (a: ShopSpec, b: ShopSpec, w = W): void => {
      const [p, q] = [built(w, a), built(w, b)];
      expect(p.count).toBe(q.count);
      expect(p.spans('paint')).toEqual(q.spans('paint'));
    };
    const short = GFX.room.wing - 0.1;
    same({ ...barber, trim: [short, 0], open: [true, false], wing: [pub, null] }, { ...barber, trim: [short, 0], open: [true, false] });
    same({ ...barber, trim: [T, 0], open: [true, false], wing: [pub, null] }, { ...barber, trim: [T, 0], open: [true, false] }, T + GFX.room.own - 0.1);
    // And a trim with nobody named for it is the old behaviour too.
    same({ ...barber, trim: [T, 0], open: [true, false], wing: [null, null] }, { ...barber, trim: [T, 0], open: [true, false] });
  });

  it('does it at the far end too, and at both', () => {
    const b = built(W, { ...barber, trim: [0, T], open: [false, true], wing: [null, pub] });
    const theirs = b.spans(pub.sign);
    expect(theirs.length).toBe(1);
    expect(theirs[0]![0]).toBeGreaterThan(W - T + 0.3);
    expect(Math.max(...b.spans('shop').map((g) => g[1]))).toBeCloseTo(W - T, 2);
    const both = built(14, { ...barber, trim: [T, T], open: [true, true], wing: [pub, pub] });
    expect(both.spans(pub.sign).length).toBe(2);
    expect(both.spans('mosaic').length).toBe(1);
  });

  it('never leaves this shop without its room: a short trim at the other end counts against what is left', () => {
    // 6.9 m: 4.2 to the corner shop leaves 2.7, but 1.5 more is given up at the far end (too short for a front of its own).
    const s: ShopSpec = { ...barber, trim: [4.2, 1.5], open: [true, true], wing: [pub, pub] };
    expect(built(6.9, s).spans('shop').length).toBe(built(6.9, { ...s, wing: undefined }).spans('shop').length);
    expect(built(6.9, s).spans('shop').length).toBeGreaterThan(0);
  });

  it('is the same shop inside as it would be standing alone at that width', () => {
    const k = (w: number, s: ShopSpec): number[] => {
      const kit = new Kit();
      shopfront(kit, w, s, new Rng(7));
      const out: number[] = [];
      for (const g of (kit as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shop')!) out.push(...(g.getAttribute('position').array as Float32Array));
      return out;
    };
    const alone = k(W - T, { ...barber, open: [true, false] });
    const moved = k(W, spec);
    expect(moved.length).toBe(alone.length);
    for (let i = 0; i < alone.length; i += 3) expect(moved[i]! - alone[i]!).toBeCloseTo(T, 3);
  });

  it('leaves the name off a stretch too short to read it on', () => {
    const t = GFX.room.named - 0.2;
    const b = built(W, { ...barber, trim: [t, 0], open: [true, false], wing: [pub, null] });
    expect(b.spans(pub.sign).length).toBe(0);
    expect(b.spans(barber.sign)[0]![0]).toBeGreaterThan(t);
  });
});

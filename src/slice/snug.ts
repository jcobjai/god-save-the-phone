import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { dress, type Finish } from './diningWall';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';
import { lookOf } from './dining';
import { tavernOf } from './taverns';

/**
 * GFX-MAP, step 667: a pub's walls: wood in panels to the elbow, and over it, by its name, a figured paper, glazed bricks,
 * stripes, boards or bare plaster. They were one brown from floor to ceiling. And a dartboard that one could throw at.
 */
const FINISH: Readonly<Record<string, Omit<Finish, 'wall'>>> = {
  'THE CROOKED CROWN': { kind: 'figured', on: [0x6e2a26, 0xa8803e] },
  'THE SLEEPY DUKE': { kind: 'striped', on: [0x33475f, 0x46607c] },
  'THE THREE PIGEONS': { kind: 'glazed', on: [0x2f5a40, 0xb8924a] },
  'THE WET WHISTLE': { kind: 'glazed', on: [0x74242a, 0xc8a45a] },
  'THE FORMER PUB': { kind: 'limewash', on: [0xa8a49c, 0xc4c0b8] },
  'THE DRY DOCK': { kind: 'boards', on: [0x2f5a66, 0x274c56] },
};
let known: Map<number, Omit<Finish, 'wall'>> | null = null;
export const DARK = 0x3a1c0e;

export function snug(k: Kit, q: Room, wood = DARK): void {
  known ??= new Map(Object.entries(FINISH).map(([n, f]) => [lookOf(`sg:${n}`), f]));
  const f = known.get(q.look) ?? { kind: 'figured' as const, on: [0x4a3a2c, 0x7a6448] as const };
  // (All of the back wall is the back of the bar.)
  dress(k, q, { ...f, wall: tavernOf(q.look)?.wall ?? 0x7a4f24 }, null);
  for (const e of [0, 1] as const) {
    if (q.open?.[e]) continue;
    k.move(e ? q.x1 : q.x0, 0, e ? -q.depth : -0.1, () => wainscot(k, q.depth - 0.1, wood, e), e ? -Math.PI / 2 : Math.PI / 2);
  }
}

/** Panels from the floor to a rail at 1.02 m, `long` m of them along +x, facing +z. */
export function wainscot(k: Kit, long: number, wood: number, seed: number): void {
  k.fine(() => {
    const o = new Faces();
    const n = Math.max(1, Math.round(long / 0.52));
    const wide = long / n;
    const c = (t: number, y: number): THREE.Color => col(wood, t * (0.75 + 0.45 * y));
    const slab = (u0: number, y0: number, u1: number, y1: number, z: number, t: number): void => {
      o.tri([u0, y0, z], [u1, y0, z], [u1, y1, z], c(t, y0), c(t, y0), c(t, y1));
      o.tri([u0, y0, z], [u1, y1, z], [u0, y1, z], c(t, y0), c(t, y1), c(t, y1));
    };
    slab(0, 0.02, long, 1, 0.022, 1.35);
    slab(0, 0.02, long, 0.17, 0.034, 0.95);
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i + 0.5) * wide - wide / 2 + 0.06, (i + 0.5) * wide + wide / 2 - 0.06];
      const [y0, y1] = [0.25, 0.9];
      const own = 1.15 + hash01(i, 667 + seed) * 0.35;
      // Sunk: its upper and left lips in shade, the lower and right ones lit; and a field raised in it.
      const [p, r] = [[[a, y0], [b, y0], [b, y1], [a, y1]], [[a + 0.03, y0 + 0.03], [b - 0.03, y0 + 0.03], [b - 0.03, y1 - 0.03], [a + 0.03, y1 - 0.03]]] as const;
      for (const [j, t] of [[0, 2.3], [1, 1.7], [2, 0.45], [3, 0.7]] as const) {
        const m = (j + 1) % 4;
        const at = (v: readonly number[], z: number): number[] => [v[0]!, v[1]!, z];
        o.tri(at(p[j]!, 0.024), at(p[m]!, 0.024), at(r[m]!, 0.026), c(t, p[j]![1]!));
        o.tri(at(p[j]!, 0.024), at(r[m]!, 0.026), at(r[j]!, 0.026), c(t, p[j]![1]!));
      }
      slab(a + 0.03, y0 + 0.03, b - 0.03, y1 - 0.03, 0.026, own);
    }
    // The rail, with the light on its upper side.
    slab(0, 0.975, long, 1.02, 0.045, 1.7);
    o.tri([0, 1.02, 0], [0, 1.02, 0.045], [long, 1.02, 0.045], c(2.6, 1));
    o.tri([0, 1.02, 0], [long, 1.02, 0.045], [long, 1.02, 0], c(2.6, 1));
    o.put(k);
  });
  k.afar(() => k.box('shop', long / 2, 0.02, 0.012, long, 1, 0.02, wood));
}

/** A dartboard of radius 0.23 about the origin, facing +z, with what was thrown at it. */
export function dartboard(k: Kit, tone: number, seed: number): void {
  k.fine(() => {
    const o = new Faces();
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * tone);
    const N = 20;
    const p = (r: number, i: number, z: number): number[] => [Math.cos(((i - 0.5) / N) * Math.PI * 2) * r, Math.sin(((i - 0.5) / N) * Math.PI * 2) * r, z];
    const band = (r0: number, r1: number, z0: number, z1: number, hex: (i: number) => THREE.Color): void => {
      for (let i = 0; i < N; i++) {
        o.tri(p(r0, i, z0), p(r1, i, z1), p(r1, i + 1, z1), hex(i));
        if (r0 > 0) o.tri(p(r0, i, z0), p(r1, i + 1, z1), p(r0, i + 1, z0), hex(i));
      }
    };
    const [BLACK, CREAM, RED, GREEN] = [0x17171a, 0xe4d6b4, 0xb02a24, 0x1f6a3c];
    band(0.172, 0.228, 0.04, 0.036, () => c(BLACK, 1.2));
    band(0.228, 0.232, 0.036, 0, (i) => c(BLACK, 1.2 + 1.4 * Math.max(0, Math.sin((i / N) * Math.PI * 2))));
    for (const [r0, r1, a, b] of [[0.018, 0.1, BLACK, CREAM], [0.1, 0.111, RED, GREEN], [0.111, 0.161, BLACK, CREAM], [0.161, 0.172, RED, GREEN]] as const) band(r0, r1, 0.04, 0.04, (i) => c(i % 2 ? b : a));
    band(0, 0.018, 0.041, 0.041, () => c(GREEN));
    o.quad(-0.007, -0.007, 0.007, 0.007, 0.043, c(RED, 1.2));
    // Three darts, none of them where it was meant to go.
    for (let i = 0; i < 3; i++) {
      const [x, y] = [(hash01(seed, 5 + i) - 0.5) * 0.22, (hash01(seed, 9 + i) - 0.5) * 0.24];
      const hex = [0xd8b03a, 0xc8382c, 0x3a7ab8][(seed + i) % 3]!;
      o.stick([x, y, 0.04], [x + 0.006, y - 0.004, 0.07], 0.006, c(0xb8bcc0));
      for (const [u, v] of [[0.017, 0], [0, 0.017]] as const) o.tri([x + 0.006 - u, y - v, 0.086], [x + 0.006 + u, y + v, 0.086], [x + 0.006, y - 0.002, 0.058], c(hex));
    }
    o.put(k);
  });
  k.afar(() => {
    k.add('shop', new THREE.CircleGeometry(0.23, 12).translate(0, 0, 0.03), 0x17171a);
    k.add('shop', new THREE.CircleGeometry(0.17, 12).translate(0, 0, 0.036), 0x8a7a62);
  });
}

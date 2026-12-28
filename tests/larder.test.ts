import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Larder } from '../src/render/larder';
import { lean } from '../src/render/lean';

const AT = { ahead: 45, keep: 45, streams: 2, most: 1e9, least: 100, casters: 0, street: 0 };

/** A strip of triangles whose middle is `x` m along, as `lean` leaves it. */
function thing(x: number, tris = 200): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  const n = tris * 3;
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 ? (i * 7) % 5 : x + (i % 11) - 5)), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
  return new THREE.Mesh(g);
}

const lists = (m: THREE.Mesh): ArrayLike<number>[] => {
  const g = m.geometry;
  return [...Object.values(g.attributes).map((a) => (a instanceof THREE.InterleavedBufferAttribute ? a.data.array : (a as THREE.BufferAttribute).array)), g.index!.array];
};
const total = (m: THREE.Mesh): number => lists(m).reduce((n, l) => n + l.length, 0);

/** What the card was sent: a copy, and then the numbers are let go of, as three does it. */
function card(): { send: (some: THREE.BufferGeometry[]) => void; got: number[][][] } {
  const got: number[][][] = [];
  return {
    got,
    send: (some) => {
      for (const g of some) {
        const held = new Set([...Object.values(g.attributes).map((a) => (a instanceof THREE.InterleavedBufferAttribute ? a.data : (a as THREE.BufferAttribute))), g.index!]);
        got.push([...held].map((h) => Array.from(h.array)));
        for (const h of held) (h as THREE.BufferAttribute).onUploadCallback();
      }
    },
  };
}

const eye = (x: number): THREE.Vector3 => new THREE.Vector3(x, 0, 0);

async function street(...things: THREE.Mesh[]): Promise<{ larder: Larder; got: number[][][] }> {
  const root = new THREE.Group();
  root.add(...things);
  lean(root);
  const { send, got } = card();
  const larder = new Larder(send, AT);
  await larder.put(things, () => 100);
  return { larder, got };
}

describe('the far end of the map, put away on a phone (MOBILE, D-057)', () => {
  it('keeps nothing of it here, and gives back every number when somebody comes near', async () => {
    const far = thing(1000);
    const root = new THREE.Group();
    root.add(far);
    lean(root);
    const was = lists(far).map((l) => Array.from(l));
    const { send, got } = card();
    const larder = new Larder(send, AT);
    await larder.put([far], () => 100);
    expect(total(far)).toBe(0);
    expect(far.layers.mask).toBe(0);
    larder.tick(eye(0));
    expect(larder.waiting).toBe(0);
    larder.tick(eye(900));
    expect(larder.waiting).toBe(1);
    await vi.waitFor(() => {
      larder.tick(eye(900));
      expect(larder.waiting).toBe(0);
    });
    expect(got).toEqual([was]);
    expect(far.layers.mask).toBe(1);
    expect(total(far)).toBe(0);
  });

  it('is there before it is drawn, stays a while, and leaves the card when far off', async () => {
    const one = thing(1000);
    const gone = vi.fn();
    const { larder } = await street(one);
    // 130 m short of its edge: not in sight yet (100), but coming.
    const ask = eye(1000 - 130 - one.geometry.boundingSphere!.radius);
    larder.tick(ask);
    expect(larder.waiting).toBe(0);
    await vi.waitFor(() => {
      larder.tick(ask);
      expect(larder.told.here).toBe(1);
    });
    one.geometry.addEventListener('dispose', gone);
    larder.tick(eye(830));
    expect(larder.told.here).toBe(1);
    larder.tick(eye(700));
    expect(larder.told.here).toBe(0);
    expect(gone).toHaveBeenCalledTimes(1);
    expect(one.layers.mask).toBe(0);
    // ... and comes back.
    await vi.waitFor(() => {
      larder.tick(eye(1000));
      expect(larder.told.here).toBe(1);
    });
  });

  it('leaves alone what something else reads too, what is small, and what still changes', async () => {
    const [shared, twin, small, moving] = [thing(500), thing(500), thing(500, 1), thing(500)];
    twin.geometry = shared.geometry.clone();
    for (const [n, a] of Object.entries(shared.geometry.attributes)) twin.geometry.setAttribute(n, a);
    (moving.geometry.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    const root = new THREE.Group();
    root.add(small, moving);
    lean(root);
    const both = new THREE.Group();
    both.add(shared, twin);
    root.add(both);
    const larder = new Larder(() => undefined, { ...AT, least: 5000 });
    await larder.put([shared, twin, small, moving], () => 100);
    expect(larder.told.of).toBe(0);
    for (const m of [shared, twin, small, moving]) expect(m.layers.mask).toBe(1);
  });

  it('gives what borrows its walls from the city its own, so the city keeps its own', async () => {
    const [city, shadow] = [new THREE.Group(), new THREE.Group()];
    const house = thing(500);
    const cast = new THREE.Mesh(new THREE.BufferGeometry());
    for (const [n, a] of Object.entries(house.geometry.attributes)) cast.geometry.setAttribute(n, a);
    const scene = new THREE.Scene();
    scene.add(city.add(house), shadow.add(cast));
    const walls = Array.from(house.geometry.getAttribute('position').array);
    lean(shadow, true);
    const larder = new Larder(() => undefined, AT);
    await larder.put([cast], () => 100);
    expect(larder.told.of).toBe(1);
    expect(Array.from(house.geometry.getAttribute('position').array)).toEqual(walls);
  });

  it('takes the nearest first, no more than its share a frame', async () => {
    const [a, b, c] = [thing(300), thing(200), thing(100)];
    const root = new THREE.Group();
    root.add(a, b, c);
    lean(root);
    const sent: THREE.BufferGeometry[] = [];
    const larder = new Larder((some) => void sent.push(...some), { ...AT, streams: 3, most: 1 });
    await larder.put([a, b, c], () => 1000);
    larder.tick(eye(0));
    await new Promise((r) => setTimeout(r, 60));
    larder.tick(eye(0));
    expect(sent).toEqual([c.geometry]);
    larder.tick(eye(0));
    larder.tick(eye(0));
    expect(sent).toEqual([c.geometry, b.geometry, a.geometry]);
  });
});

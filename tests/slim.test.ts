import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dissolveWhole, setDissolve } from '../src/render/dissolve';
import { Kit, planned } from '../src/slice/kit';
import type { MergeTo } from '../src/slice/merge';
import { free, refill, slim, spend, spendPicture } from '../src/slice/slim';

// GFX-MAP, step 145: the fronts near the rider were over a gigabyte of plain floats, kept twice.
const plan = new Map<string, MergeTo>([['brickRed', { to: 'surf', data: [31, 0.87, 0.4, 3], repeat: [0.5, 0.25] }], ['trim', { to: 'surf', data: [2, 0.6, 0, 0] }]]);
const kit = (): Kit => {
  const k = new Kit();
  k.ball('brickRed', 3, 1, 2, 0.6, 0x884422);
  k.box('trim', 0, 3, 0, 1, 0.1, 1, 0xf0f0f0);
  k.box('iron', 1, 0, 0, 1, 1, 1, 0x030405);
  return k;
};
const bytes = (p: { [k: string]: unknown }): number => ['position', 'normal', 'uv', 'color', 'surf'].reduce((n, a) => n + ((p[a] as Float32Array | null)?.byteLength ?? 0), 0);
const mats = new Map<string, THREE.Material>(['surf', 'iron'].map((n) => [n, new THREE.MeshStandardMaterial()]));

describe('a front\'s numbers take no more room than they need', () => {
  const full = kit().pack(false, plan);
  const thin = kit().pack(false, plan).map(slim);
  it('two thirds of it', () => {
    thin.forEach((p, i) => expect(bytes(p as never) / bytes(full[i] as never)).toBeLessThan(0.73));
    expect(bytes(thin[0] as never) / (thin[0]!.position.length / 3)).toBe(40);
  });
  it('and a mesh of it reads the same', () => {
    const [a, b] = [Kit.meshes(full, mats, true), Kit.meshes(thin, mats, true)];
    a.children.forEach((o, i) => {
      const [g, h] = [(o as THREE.Mesh).geometry, (b.children[i] as THREE.Mesh).geometry];
      for (const name of Object.keys(g.attributes)) {
        const [p, q] = [g.getAttribute(name), h.getAttribute(name)];
        expect(q.count).toBe(p.count);
        for (let v = 0; v < p.count; v++)
          for (let c = 0; c < p.itemSize; c++) {
            const want = p.getComponent(v, c);
            const data = (q as THREE.InterleavedBufferAttribute).data;
            const got = data?.array instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(data.array[v * 4 + c]!) : q.getComponent(v, c);
            expect(Math.abs(got - want), `${name} ${v}.${c}`).toBeLessThan(name === 'normal' ? 0.0045 : 0.0006);
          }
      }
    });
  });
  it('merged after as if merged before', () => {
    expect(planned(kit().pack(false).map(slim), plan)).toEqual(thin);
  });
  it('gone from here once the graphics card has it, and still counted', () => {
    const g = (Kit.meshes(thin, mats, true).children[0] as THREE.Mesh).geometry;
    const n = g.getAttribute('position').count;
    spend(g);
    expect(g.getAttribute('position').array).toBeTruthy();
    for (const a of Object.values(g.attributes) as (THREE.BufferAttribute & THREE.InterleavedBufferAttribute)[]) (a.data ?? a).onUploadCallback();
    for (const a of Object.values(g.attributes) as (THREE.BufferAttribute & THREE.InterleavedBufferAttribute)[]) {
      expect((a.data ?? a).array).toHaveLength(0);
      expect(a.count).toBe(n);
    }
  });
});

describe('room that is done with is given back at once (step 398)', () => {
  const room = (g: THREE.BufferGeometry): ArrayBuffer[] => (Object.values(g.attributes) as (THREE.BufferAttribute & THREE.InterleavedBufferAttribute)[]).map((a) => (a.data ?? a).array.buffer as ArrayBuffer);
  const one = (): THREE.BufferGeometry => (Kit.meshes(kit().pack(false, plan).map(slim), mats, true).children[0] as THREE.Mesh).geometry;
  it('not left for the browser to sweep up, once the card has the numbers', () => {
    const g = one();
    const was = room(g);
    expect(Math.min(...was.map((b) => b.byteLength))).toBeGreaterThan(0);
    spend(g);
    for (const a of Object.values(g.attributes) as (THREE.BufferAttribute & THREE.InterleavedBufferAttribute)[]) (a.data ?? a).onUploadCallback();
    expect(was.map((b) => b.byteLength)).toEqual(was.map(() => 0));
  });
  it('nor when a form is thrown away that was never shown', () => {
    const g = one();
    const was = room(g);
    free(g);
    expect(was.map((b) => b.byteLength)).toEqual(was.map(() => 0));
  });
  it('but never a part of something bigger', () => {
    const whole = new Float32Array(12);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(whole.subarray(0, 9), 3));
    free(g);
    expect(whole.length).toBe(12);
  });
});

describe('a stack of pictures', () => {
  it('is let go of once the graphics card has it, and made again when the card has lost it', () => {
    let made = 0;
    const t = new THREE.DataArrayTexture(new Uint8Array(4 * 4 * 4 * 2).fill(7), 4, 4, 2);
    const again = spendPicture(t, () => {
      made++;
      return new Uint8Array(4 * 4 * 4 * 2).fill(7);
    });
    expect(t.image.data).toHaveLength(128);
    t.onUpdate!(t);
    expect(t.image.data).toBeNull();
    expect([t.image.width, t.image.depth, made]).toEqual([4, 2, 0]);
    const v = t.version;
    again();
    expect(t.image.data).toHaveLength(128);
    expect([made, t.version]).toEqual([1, v + 1]);
    t.onUpdate!(t);
    expect(t.image.data).toBeNull();
  });
});

describe('meshes whose numbers are gone (step 146)', () => {
  const uploaded = (g: THREE.BufferGeometry): void => {
    for (const a of Object.values(g.attributes) as (THREE.BufferAttribute & THREE.InterleavedBufferAttribute)[]) (a.data ?? a).onUploadCallback();
  };
  it('are not drawn until they are given them again, and are then as they were, dissolve and all', () => {
    const packed = kit().pack(false, plan).map(slim);
    const first = packed.map((p) => p.position.slice());
    const meshes = [...Kit.meshes(packed, mats, true).children] as THREE.Mesh[];
    for (const m of meshes) {
      m.geometry = dissolveWhole(m.geometry);
      spend(m.geometry);
      setDissolve(m.geometry, 5, -1);
      uploaded(m.geometry);
    }
    const give = refill(meshes);
    for (const m of meshes) expect(m.geometry.drawRange.count).toBe(0);
    const old = meshes.map((m) => m.geometry);
    give([...Kit.meshes(kit().pack(false, plan).map(slim), mats, true).children] as THREE.Mesh[]);
    meshes.forEach((m, i) => {
      expect(m.geometry).not.toBe(old[i]);
      expect(m.geometry.drawRange.count).toBe(Infinity);
      expect(m.geometry.getAttribute('position').array).toEqual(first[i]);
      expect([...m.geometry.getAttribute('aDissolve').array]).toEqual([5, -1, 0, 0]);
      uploaded(m.geometry);
      expect(m.geometry.getAttribute('position').array).toHaveLength(0);
    });
  });
});

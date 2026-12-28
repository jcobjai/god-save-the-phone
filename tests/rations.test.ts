import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rations, sendShapes } from '../src/render/rations';
import { spend } from '../src/slice/slim';

/** A box `z` metres ahead of the camera (which looks along -z), with `kb` of numbers. */
function thing(z: number, kb: number, x = 0): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((kb * 1024) / 4 - ((kb * 256) % 3)), 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const m = new THREE.Mesh(g);
  m.position.set(x, 0, -z);
  m.updateMatrixWorld();
  return m;
}

function street(...things: THREE.Object3D[]): [THREE.Scene, THREE.PerspectiveCamera] {
  const scene = new THREE.Scene();
  scene.add(...things);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
  camera.updateMatrixWorld();
  return [scene, camera];
}

const drawn = (m: THREE.Object3D): boolean => m.layers.mask !== 0;

describe('what goes up to a phone\'s graphics card, a little a frame (MOBILE, D-055)', () => {
  it('sends the nearest first and no more than the share, until all of it is there', () => {
    const [far, mid, near] = [thing(90, 60), thing(50, 60), thing(10, 60)];
    const [scene, camera] = street(far, mid, near);
    const r = new Rations(70 * 1024, 5);
    r.hold(scene, camera);
    expect([near, mid, far].map(drawn)).toEqual([true, false, false]);
    expect(r.waiting).toBe(2);
    r.release();
    expect([near, mid, far].map(drawn)).toEqual([true, true, true]);
    r.hold(scene, camera);
    expect([near, mid, far].map(drawn)).toEqual([true, true, false]);
    r.release();
    r.hold(scene, camera);
    expect([near, mid, far].map(drawn)).toEqual([true, true, true]);
    expect(r.waiting).toBe(0);
  });

  it('always sends one thing, however big, so nothing waits for ever', () => {
    const big = thing(10, 900);
    const [scene, camera] = street(big);
    const r = new Rations(1024, 5);
    r.hold(scene, camera);
    expect(drawn(big)).toBe(true);
  });

  it('leaves what is out of sight for later, unless it is near', () => {
    const [behind, close] = [thing(-80, 10), thing(-8, 10)];
    const [scene, camera] = street(behind, close);
    const r = new Rations(1e9, 30);
    r.hold(scene, camera);
    expect([behind, close].map(drawn)).toEqual([false, true]);
    expect(r.waiting).toBe(0);
  });

  it('sends nothing new for a reflection, and gives every layer back', () => {
    const [a, b] = [thing(10, 10), thing(12, 10)];
    b.layers.set(3);
    const [scene, camera] = street(a, b);
    const r = new Rations(1e9, 30);
    r.hold(scene, camera, true);
    expect([a, b].map(drawn)).toEqual([false, false]);
    r.release();
    expect([a.layers.mask, b.layers.mask]).toEqual([1, 8]);
  });
});

describe('shapes sent as soon as they are built (MOBILE, D-057)', () => {
  /** What three does of it that matters here: draws, and tells each list that it has gone up. */
  const card = () => {
    const batches: THREE.BufferGeometry[][] = [];
    const renderer = {
      shadowMap: { autoUpdate: true, needsUpdate: true },
      getRenderTarget: () => null,
      setRenderTarget: () => undefined,
      render: (scene: THREE.Scene) => {
        expect(renderer.shadowMap.needsUpdate).toBe(false);
        const some = scene.children.map((o) => (o as THREE.Mesh).geometry);
        batches.push(some);
        for (const g of some) for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).onUploadCallback();
      },
    };
    return { batches, renderer };
  };

  it('sends what is let go of afterwards, a share at a time, and nothing that is kept, gone or put away', async () => {
    const [a, b, kept, away] = [thing(10, 60), thing(20, 60), thing(30, 60), thing(40, 60)];
    for (const m of [a, b, away]) spend(m.geometry);
    a.geometry.setDrawRange(6, 12);
    away.layers.mask = 0;
    const [scene] = street(a, b, kept, away);
    const { batches, renderer } = card();
    let rests = 0;
    const go = (): Promise<void> => sendShapes(renderer as unknown as THREE.WebGLRenderer, scene, 50 * 1024, async () => void rests++);
    await go();
    expect(batches.flat()).toEqual([a.geometry, b.geometry]);
    expect(rests).toBe(2);
    expect(a.geometry.drawRange).toEqual({ start: 6, count: 12 });
    expect(a.geometry.getAttribute('position').array.length).toBe(0);
    expect(kept.geometry.getAttribute('position').array.length).toBeGreaterThan(0);
    expect(renderer.shadowMap).toEqual({ autoUpdate: true, needsUpdate: true });
    const before = batches.length;
    await go();
    expect(batches.length).toBe(before);
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Freight } from '../src/slice/freight';
import { free, spend } from '../src/slice/slim';

/** GFX-MAP, step 747: a block's numbers go to the graphics card a little a frame. */
const KB = 1000;
const block = (...kb: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  kb.forEach((n, i) => g.setAttribute(`a${i}`, new THREE.BufferAttribute(new Float32Array((n * KB) / 4), 1)));
  g.setAttribute('aDissolve', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  spend(g);
  return g;
};
/** What the renderer does with whatever it meets; returns how much went over (bytes). */
const draw = (f: Freight, card: Map<unknown, number>): number => {
  let sent = 0;
  f.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!card.has(g)) {
      card.set(g, 0);
      g.addEventListener('dispose', () => Object.values(g.attributes).forEach((a) => card.delete(a)));
    }
    for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
      if (card.has(a)) continue;
      card.set(a, a.array.byteLength);
      sent += a.array.byteLength;
      a.onUploadCallback();
    }
  });
  return sent;
};

describe('freight', () => {
  it('sends no more than its share a frame, and says when all of a load is there', () => {
    const f = new Freight();
    const card = new Map();
    const load = [block(300, 300, 200), block(500, 100)];
    f.send(load);
    const sent: number[] = [];
    for (let i = 0; i < 20 && !f.arrived(load); i++) {
      f.tick(600 * KB);
      sent.push(draw(f, card));
    }
    f.tick(600 * KB);
    expect(f.arrived(load)).toBe(true);
    expect(Math.max(...sent)).toBeLessThanOrEqual(600 * KB);
    expect(sent.reduce((a, b) => a + b, 0)).toBe(1400 * KB);
    expect(f.root.children.length).toBe(0);
  });

  it('sends one that is bigger than a share by itself', () => {
    const f = new Freight();
    const load = [block(100, 900, 100)];
    f.send(load);
    const card = new Map();
    const sent = [0, 0, 0].map(() => (f.tick(200 * KB), draw(f, card)));
    expect(sent).toEqual([100 * KB, 900 * KB, 100 * KB]);
  });

  it('takes off the card what was sent for a block that is dropped, drawn or not', () => {
    const f = new Freight();
    const load = [block(300, 300)];
    f.send(load);
    f.tick(400 * KB);
    const card = new Map();
    draw(f, card);
    free(load[0]!);
    expect([...card.keys()].filter((k) => k instanceof THREE.BufferAttribute)).toEqual([]);
    f.tick(400 * KB);
    expect(draw(f, card)).toBe(0);
    expect(f.root.children.length).toBe(0);
  });

  it('takes what is waited for before what can follow', () => {
    const f = new Freight();
    const [shown, wanted] = [[block(300, 300, 300)], [block(300)]];
    f.send(shown, true);
    const card = new Map();
    f.tick(300 * KB);
    draw(f, card);
    f.send(wanted);
    f.tick(300 * KB);
    draw(f, card);
    f.tick(300 * KB);
    expect(f.arrived(wanted)).toBe(true);
    expect(f.arrived(shown)).toBe(false);
  });

  it('holds nobody up for ever where nothing is drawn', () => {
    const f = new Freight();
    const load = [block(300, 300)];
    f.send(load);
    for (let i = 0; i < 200; i++) f.tick(400 * KB);
    expect(f.arrived(load)).toBe(true);
  });
});

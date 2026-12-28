import * as THREE from 'three';

interface Load {
  of: THREE.BufferGeometry;
  /** What takes it over: a mesh that is met by the renderer and never drawn. */
  by: THREE.Mesh;
  left: [string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute][];
  /** On their way: put before the renderer, not yet taken. */
  out: (THREE.BufferAttribute | THREE.InterleavedBuffer)[];
  /** Frames those have waited. */
  waited: number;
}

/** Frames after which what is not taken is left to go over when it is first drawn (nothing is being drawn at all). */
const PATIENCE = 30;
const held = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute | THREE.InterleavedBuffer => (a instanceof THREE.InterleavedBufferAttribute ? a.data : a);

/**
 * GFX-MAP, step 747: takes the numbers of new blocks to the graphics card a little a frame. A block's went over all
 * together in the frame it was first drawn, 16 to 27 MB; the browser's way to the card holds some 16, and past that the
 * page stood still until the card had caught up: frames of 45 to 70 ms, every one of them such a block.
 * Only for geometries that have been told to `spend` their numbers: that is how it knows they have arrived.
 */
export class Freight {
  readonly root = new THREE.Group();
  /** What somebody waits for, and what can follow. */
  private readonly first = new Map<THREE.BufferGeometry, Load>();
  private readonly later = new Map<THREE.BufferGeometry, Load>();
  private readonly unseen = new THREE.MeshBasicMaterial({ visible: false });

  constructor() {
    this.root.name = 'freight';
  }

  /** These are to go, after all that was sent before; `later`: and after whatever is sent without it. */
  send(geometries: readonly THREE.BufferGeometry[], later = false): void {
    for (const of of geometries) {
      const left = Object.entries(of.attributes).filter(([, a]) => !(a instanceof THREE.InstancedBufferAttribute) && held(a).array.byteLength > 0);
      if (!left.length) continue;
      const g = new THREE.BufferGeometry();
      g.boundingSphere = new THREE.Sphere();
      const by = new THREE.Mesh(g, this.unseen);
      by.frustumCulled = false;
      by.matrixAutoUpdate = false;
      (later ? this.later : this.first).set(of, { of, by, left, out: [], waited: 0 });
      // What went over for a block that was never drawn is known to the card by this mesh only: they go together.
      of.addEventListener('dispose', () => {
        this.done(of);
        g.dispose();
      });
    }
  }

  /** Is all of it there? */
  arrived(geometries: readonly THREE.BufferGeometry[]): boolean {
    return !geometries.some((g) => this.first.has(g) || this.later.has(g));
  }

  /** Once a frame, before it is drawn: puts up to `most` bytes before the renderer (one that is bigger goes alone). */
  tick(most: number): void {
    let sum = 0;
    for (const l of [...this.first.values(), ...this.later.values()]) {
      if (l.out.length) {
        l.out = l.out.filter((a) => a.array.byteLength > 0);
        if (!l.out.length) l.waited = 0;
        else if (++l.waited > PATIENCE) {
          this.done(l.of);
          continue;
        } else for (const a of l.out) sum += a.array.byteLength;
      }
      while (l.left.length) {
        const [name, a] = l.left[0]!;
        const h = held(a);
        const size = l.out.includes(h) ? 0 : h.array.byteLength;
        if (sum && sum + size > most) return;
        l.left.shift();
        l.by.geometry.setAttribute(name, a);
        if (size) l.out.push(h);
        sum += size;
        if (!l.by.parent) this.root.add(l.by);
      }
      if (!l.left.length && !l.out.length) this.done(l.of);
    }
  }

  private done(of: THREE.BufferGeometry): void {
    const l = this.first.get(of) ?? this.later.get(of);
    if (!l) return;
    this.root.remove(l.by);
    this.first.delete(of);
    this.later.delete(of);
  }
}

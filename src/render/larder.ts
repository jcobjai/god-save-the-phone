import * as THREE from 'three';
import { GFX } from '../config';
import { giveBack } from '../core/giveBack';
import { spendOrder, willSpend } from '../slice/slim';
import { Sender } from './rations';

type Numbers = Float32Array | Uint32Array | Uint16Array | Int8Array;
/** Whatever holds a list of numbers for the card: an attribute, what several share, or the order corners are drawn in. */
type Holder = { array: Numbers; needsUpdate: boolean };

/** Some shapes that come and go together. */
interface Shelf {
  meshes: { o: THREE.Object3D; mask: number }[];
  shapes: THREE.BufferGeometry[];
  /** How far the camera is from it (m). */
  far: (at: THREE.Vector3) => number;
  /** From how near it is drawn (m). */
  reach: () => number;
  holders: { by: Holder; make: new (b: ArrayBuffer) => Numbers; bytes: number }[];
  bytes: number;
  put: Blob;
  state: 'away' | 'coming' | 'here';
  /** Unpacked, and not on the card yet. */
  got: Numbers[] | null;
}

/**
 * MOBILE (D-057): the far end of the map, put away. Everything built once was on the graphics card for the whole of a ride, two
 * thirds of it beyond 350 m, where the haze has it. On a phone it is squeezed as soon as it is built, kept outside the page (a
 * `Blob`), and unpacked `GFX.larder.ahead` m before it would first be drawn; `keep` m further off the card lets go of it again.
 * Only for what `lean` has been over: nobody reads its numbers here again.
 */
export class Larder {
  private readonly shelves: Shelf[] = [];
  private coming = 0;
  /** How much of what should be drawn from here is not on the card yet (shelves). */
  waiting = 0;

  constructor(private readonly send: (some: THREE.BufferGeometry[]) => void, private readonly at: { readonly [K in keyof typeof GFX.larder]: number } = GFX.larder) {}

  /** What an old browser cannot do: everything then goes up to the card, as before. */
  static able(): boolean {
    return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof Blob !== 'undefined';
  }

  /**
   * Put these away, each `root` as one, `streams` at a time. What it shares with anything else in the scene stays, and so does what
   * is too small to be worth it. `far`: from the camera to it, if not to the edge of its own ball.
   */
  async put(roots: readonly THREE.Object3D[], reach: (root: THREE.Object3D) => number, far?: (root: THREE.Object3D, at: THREE.Vector3) => number): Promise<void> {
    if (!roots.length) return;
    const uses = new Map<Numbers, number>();
    let top = roots[0]!;
    while (top.parent) top = top.parent;
    const seen = new Set<THREE.BufferGeometry>();
    const count = (o: THREE.Object3D): void => {
      const g = shapeOf(o);
      if (!g || seen.has(g)) return;
      seen.add(g);
      for (const h of holders(g)) uses.set(h.array, (uses.get(h.array) ?? 0) + 1);
    };
    top.traverse(count);
    for (const r of roots) r.traverse(count);
    const queue = [...roots];
    const one = async (): Promise<void> => {
      for (let root = queue.shift(); root; root = queue.shift()) await this.shelve(root, uses, reach, far);
    };
    await Promise.all(Array.from({ length: this.at.streams }, one));
  }

  private async shelve(root: THREE.Object3D, uses: ReadonlyMap<Numbers, number>, reach: (root: THREE.Object3D) => number, far?: (root: THREE.Object3D, at: THREE.Vector3) => number): Promise<void> {
    const meshes: Shelf['meshes'] = [];
    const shapes = new Set<THREE.BufferGeometry>();
    const ball = new THREE.Sphere().makeEmpty();
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      const g = shapeOf(o);
      if (!g || !willSpend(g) || (o as THREE.InstancedMesh).isInstancedMesh) return;
      const all = holders(g);
      if (all.some((h) => h.array.byteLength === 0 || h.array.byteLength !== h.array.buffer.byteLength || uses.get(h.array) !== 1)) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      ball.union(g.boundingSphere!.clone().applyMatrix4(o.matrixWorld));
      meshes.push({ o, mask: o.layers.mask });
      shapes.add(g);
    });
    const held = [...shapes].flatMap(holders).map((by) => ({ by, make: by.array.constructor as new (b: ArrayBuffer) => Numbers, bytes: by.array.byteLength }));
    const bytes = held.reduce((n, h) => n + h.bytes, 0);
    if (bytes < this.at.least) return;
    const put = await squeeze(held.map((h) => h.by.array));
    for (const { by, make } of held) {
      const was = by.array;
      by.array = new make(new ArrayBuffer(0));
      giveBack(was);
    }
    for (const g of shapes) spendOrder(g);
    for (const m of meshes) m.o.layers.mask = 0;
    this.shelves.push({
      meshes, shapes: [...shapes], holders: held, bytes, put, state: 'away', got: null,
      far: far ? (at) => far(root, at) : (at) => ball.center.distanceTo(at) - ball.radius,
      reach: () => reach(root),
    });
  }

  /** Once a frame, before it is drawn: what is coming near is unpacked, some of it goes up to the card, and what is far off leaves it. */
  tick(at: THREE.Vector3): void {
    this.waiting = 0;
    const [next, ready]: [[Shelf, number][], [Shelf, number][]] = [[], []];
    for (const s of this.shelves) {
      const past = s.far(at) - s.reach();
      if (past < 0 && s.state !== 'here') this.waiting++;
      if (past > this.at.ahead + this.at.keep) {
        if (s.got || s.state === 'here') this.away(s);
      } else if (s.got) ready.push([s, past]);
      else if (s.state === 'away' && past < this.at.ahead) next.push([s, past]);
    }
    const nearest = (a: [Shelf, number], b: [Shelf, number]): number => a[1] - b[1];
    let sum = 0;
    for (const [s] of ready.sort(nearest)) {
      if (sum > 0 && sum + s.bytes > this.at.most) break;
      sum += s.bytes;
      this.up(s);
    }
    for (const [s] of next.sort(nearest)) {
      if (this.coming >= this.at.streams) break;
      void this.fetch(s);
    }
  }

  private async fetch(s: Shelf): Promise<void> {
    s.state = 'coming';
    this.coming++;
    try {
      const all = await unsqueeze(s.put);
      let from = 0;
      s.got = s.holders.map((h) => new h.make(all.slice(from, (from += h.bytes))));
      giveBack(new Uint8Array(all));
    } catch (err) {
      // (It is asked for again: a street is better late than never.)
      console.warn('larder:', err);
      s.state = 'away';
    } finally {
      this.coming--;
    }
  }

  private up(s: Shelf): void {
    s.holders.forEach((h, i) => {
      h.by.array = s.got![i]!;
      h.by.needsUpdate = true;
    });
    s.got = null;
    // (Were an empty shell ever on the card, it could not be filled.)
    for (const g of s.shapes) g.dispose();
    this.send(s.shapes);
    for (const { o, mask } of s.meshes) o.layers.mask = mask;
    s.state = 'here';
  }

  private away(s: Shelf): void {
    if (s.got) giveBack(...s.got);
    s.got = null;
    for (const { o } of s.meshes) o.layers.mask = 0;
    for (const g of s.shapes) g.dispose();
    s.state = 'away';
  }

  /** For the debug overlay and the tests: shelves on the card of all there are, and what they weigh (bytes); squeezed. */
  get told(): { here: number; of: number; card: number; all: number; squeezed: number } {
    const here = this.shelves.filter((s) => s.state === 'here');
    const sum = (l: readonly Shelf[], of: (s: Shelf) => number): number => l.reduce((n, s) => n + of(s), 0);
    return { here: here.length, of: this.shelves.length, card: sum(here, (s) => s.bytes), all: sum(this.shelves, (s) => s.bytes), squeezed: sum(this.shelves, (s) => s.put.size) };
  }
}

export const larderFor = (renderer: THREE.WebGLRenderer): Larder => {
  const sender = new Sender(renderer);
  return new Larder((some) => sender.send(some));
};

function shapeOf(o: THREE.Object3D): THREE.BufferGeometry | null {
  const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
  return g?.attributes?.position && !(o as THREE.BatchedMesh).isBatchedMesh ? g : null;
}

/** Everything of a shape's that is let go of once the card has it (its one number for the whole of it, `dissolveWhole`, stays). */
function holders(g: THREE.BufferGeometry): Holder[] {
  const all = new Set<Holder>();
  for (const a of Object.values(g.attributes)) {
    if (a instanceof THREE.InstancedBufferAttribute) continue;
    all.add((a instanceof THREE.InterleavedBufferAttribute ? a.data : a) as unknown as Holder);
  }
  if (g.index) all.add(g.index as unknown as Holder);
  return [...all];
}

async function squeeze(lists: readonly Numbers[]): Promise<Blob> {
  const through = new CompressionStream('deflate-raw');
  const out = new Response(through.readable).blob();
  const into = through.writable.getWriter();
  for (const a of lists) await into.write(new Uint8Array(a.buffer as ArrayBuffer, a.byteOffset, a.byteLength));
  await into.close();
  return out;
}

const unsqueeze = (b: Blob): Promise<ArrayBuffer> => new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();

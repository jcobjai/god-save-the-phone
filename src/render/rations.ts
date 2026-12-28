import * as THREE from 'three';
import { GFX } from '../config';
import { TOUCH } from '../core/device';
import { willSpend } from '../slice/slim';

/**
 * MOBILE (D-055): what goes up to the graphics card, a little at a time. While a thing is on its way a phone has it three times
 * over (here, on the way and there), so a street seen for the first time, sent in one frame, was several hundred MB for a moment:
 * that is where Safari put the page down. What has not gone up yet waits its turn, the nearest first, and is not drawn until then.
 */
export class Rations {
  private readonly sent = new WeakSet<THREE.BufferGeometry>();
  private readonly held: [THREE.Object3D, number][] = [];
  private readonly view = new THREE.Frustum();
  private readonly at = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  /** How many things in sight are waiting still. */
  waiting = 0;

  constructor(private readonly most: number, private readonly near: number) {}

  /** Before a frame: `most` bytes of what it shows may go up (and always one thing); `none`: nothing may. Then `release`. */
  hold(scene: THREE.Object3D, camera: THREE.Camera, none = false): void {
    this.release();
    this.view.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const queue: { o: THREE.Object3D; g: THREE.BufferGeometry; far: number }[] = [];
    scene.traverseVisible((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g?.attributes || this.sent.has(g)) return;
      if (!weight(g)) return void this.sent.add(g);
      this.held.push([o, o.layers.mask]);
      if (none) return;
      const far = this.at.setFromMatrixPosition(o.matrixWorld).add(g.boundingSphere?.center ?? ZERO).distanceTo(camera.position) - (g.boundingSphere?.radius ?? 0);
      if (!o.frustumCulled || far < this.near || this.view.intersectsObject(o)) queue.push({ o, g, far: o.frustumCulled ? far : -1 });
    });
    queue.sort((a, b) => a.far - b.far);
    const goes = new Set<THREE.BufferGeometry>();
    let sum = 0;
    for (const q of queue) {
      if (goes.has(q.g)) continue;
      const w = weight(q.g);
      if (sum > 0 && sum + w > this.most) continue;
      sum += w;
      goes.add(q.g);
      this.sent.add(q.g);
    }
    this.waiting = queue.reduce((n, q) => n + (goes.has(q.g) ? 0 : 1), 0);
    for (const [o] of this.held) if (!goes.has((o as THREE.Mesh).geometry)) o.layers.mask = 0;
  }

  /** After it: everything as it was. */
  release(): void {
    for (const [o, mask] of this.held) o.layers.mask = mask;
    this.held.length = 0;
  }
}

const ZERO = new THREE.Vector3();

/** What is still here of it, in bytes. */
function weight(g: THREE.BufferGeometry): number {
  let sum = g.index?.array.byteLength ?? 0;
  for (const a of Object.values(g.attributes)) sum += (a instanceof THREE.InterleavedBufferAttribute ? a.data.array : (a as THREE.BufferAttribute).array).byteLength;
  return sum;
}

export const rations = TOUCH ? new Rations(GFX.rations.most, GFX.rations.near) : null;

/**
 * MOBILE (D-055): the shapes under `root` that let go of their numbers once the card has them (`spend`) go up now, drawn or not,
 * `most` bytes and then `rest`. Kept here until somebody rode past them they cost a phone more than on the card: Safari holds
 * about twice what a page really keeps, and puts the page down at 2,048 MB (measured on an iPhone, 27 December 2026).
 */
export async function sendShapes(renderer: THREE.WebGLRenderer, root: THREE.Object3D, most: number, rest: () => Promise<unknown>): Promise<void> {
  const list = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    // (What is put away, `Larder`, is an empty shell.)
    if (g?.attributes?.position && o.layers.mask && willSpend(g) && weight(g)) list.add(g);
  });
  if (!list.size) return;
  const sender = new Sender(renderer);
  let [some, sum]: [THREE.BufferGeometry[], number] = [[], 0];
  for (const g of list) {
    some.push(g);
    sum += weight(g);
    if (sum < most) continue;
    sender.send(some);
    [some, sum] = [[], 0];
    await rest();
  }
  sender.send(some);
  sender.dispose();
}

/** Shapes sent up to the card without being seen: one triangle of each, in the plainest paint, on a picture of one point. */
export class Sender {
  private readonly paint = new THREE.MeshBasicMaterial();
  private readonly spot = new THREE.WebGLRenderTarget(1, 1);
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.Camera();

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  send(some: readonly THREE.BufferGeometry[]): void {
    const { renderer, scene } = this;
    const drawn = some.map((g) => ({ g, start: g.drawRange.start, count: g.drawRange.count }));
    for (const { g } of drawn) {
      g.setDrawRange(0, 3);
      const m = new THREE.Mesh(g, this.paint);
      m.frustumCulled = false;
      scene.add(m);
    }
    const [was, shadows] = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate];
    const due = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(this.spot);
    renderer.render(scene, this.eye);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = shadows;
    renderer.shadowMap.needsUpdate = due;
    for (const { g, start, count } of drawn) g.setDrawRange(start, count);
    scene.clear();
  }

  dispose(): void {
    this.paint.dispose();
    this.spot.dispose();
  }
}

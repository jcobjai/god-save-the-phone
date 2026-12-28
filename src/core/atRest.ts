import * as THREE from 'three';

/**
 * GFX-MAP, step 635. Three works out where every object is each time a scene is drawn, whether or not it has moved: with three
 * thousand things in the streets and two drawings a frame (the wet ground's and the street's) that was a sixth of the frame.
 * Here an object is only worked out again when its position, turn, size or parent is not what it was; whatever moves is as before.
 * And when the whole scene is walked, what is hidden is passed over, with a note to do it when it is shown.
 * (A matrix written by hand needs `matrixAutoUpdate = false`, as it always did.)
 */
interface Rest {
  parent: THREE.Object3D | null;
  n: Float64Array;
}
type Settled = THREE.Object3D & { atRest?: Rest };

function moved(o: Settled): boolean {
  const { position: p, quaternion: q, scale: s } = o;
  const r = o.atRest;
  if (!r) {
    // (Not one of its own properties to whoever copies or lists them.)
    Object.defineProperty(o, 'atRest', { value: { parent: o.parent, n: Float64Array.of(p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z) }, enumerable: false });
    return true;
  }
  const n = r.n;
  if (r.parent === o.parent && n[0] === p.x && n[1] === p.y && n[2] === p.z && n[3] === q.x && n[4] === q.y && n[5] === q.z && n[6] === q.w && n[7] === s.x && n[8] === s.y && n[9] === s.z) return false;
  r.parent = o.parent;
  n[0] = p.x; n[1] = p.y; n[2] = p.z;
  n[3] = q.x; n[4] = q.y; n[5] = q.z; n[6] = q.w;
  n[7] = s.x; n[8] = s.y; n[9] = s.z;
  return true;
}

/** The whole scene is being walked. */
let whole = false;

THREE.Object3D.prototype.updateMatrixWorld = function (this: Settled, force?: boolean): void {
  if (this.matrixAutoUpdate && (this.pivot || moved(this))) this.updateMatrix();
  if (this.matrixWorldNeedsUpdate || force) {
    if (this.matrixWorldAutoUpdate) {
      if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      else this.matrixWorld.copy(this.matrix);
    }
    this.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const children = this.children;
  const first = !whole && (this as THREE.Object3D & { isScene?: boolean }).isScene === true;
  if (first) whole = true;
  for (let i = 0, l = children.length; i < l; i++) {
    const c = children[i]!;
    if (!whole || c.visible) c.updateMatrixWorld(force);
    else if (force) c.matrixWorldNeedsUpdate = true;
  }
  if (first) whole = false;
};

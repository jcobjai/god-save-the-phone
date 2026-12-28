import * as THREE from 'three';
import { DISSOLVE, GFX } from '../config';
import { dissolveTime, dissolveWhole, setDissolve } from '../render/dissolve';
import { Kit } from './kit';
import { type MergePlan } from './merge';
import type { Piece } from './signature';

/**
 * GFX-MAP, step 204: a piece that stands by itself (`Piece`) in the two forms a street front has (GFX-FRONTS): everything within
 * `GFX.fronts.full` m, the lighter set beyond `lite`, one giving way to the other a pixel at a time. Both throw shadows: no baked
 * block does it for them. `k` must have been filled with `lite` set; `far`: how far the camera is from it (m).
 */
export function twoForms(k: Kit, mats: ReadonlyMap<string, THREE.Material>, plan: MergePlan | undefined, far: (at: THREE.Vector3) => number): { group: THREE.Group; tick: (at: THREE.Vector3) => void } {
  // (MOBILE: where nothing is ever shown in full, that form is not made either.)
  const never = GFX.fronts.full < 0 && GFX.fronts.lite < 0;
  const forms = [never ? [] : k.pack(false, plan), k.pack(true, plan)].map((p) => {
    const g = Kit.meshes(p, mats, true);
    for (const o of g.children) (o as THREE.Mesh).geometry = dissolveWhole((o as THREE.Mesh).geometry);
    return g;
  });
  const group = new THREE.Group();
  group.add(...forms);
  return { group, tick: turner(forms, far) };
}

/**
 * Two forms of a thing (in full, and lighter), the one its distance asks for shown, giving way to each other a pixel at a time. Step 723:
 * `reach`: from and to how far from the lens (m) both melt away; `born`: it comes in a pixel at a time from its first tick on.
 */
export function turner(forms: readonly THREE.Group[], far: (at: THREE.Vector3) => number, reach: readonly [number, number] = [0, 0], born = false): (at: THREE.Vector3) => void {
  let shown = -1;
  let turned = -Infinity;
  const turn = (i: number, start: number, way: number): void => {
    for (const o of forms[i]!.children) setDissolve((o as THREE.Mesh).geometry, start, way, ...reach);
  };
  return (at) => {
    const d = far(at);
    const want = d < GFX.fronts.full ? 0 : d > GFX.fronts.lite ? 1 : Math.max(0, shown);
    const now = dissolveTime.value;
    if (shown < 0) {
      shown = want;
      forms.forEach((f, i) => (f.visible = i === want));
      if (born) {
        turn(want, now, 1);
        turned = now;
      }
      return;
    }
    if (now < turned + DISSOLVE.town) return;
    forms[1 - shown]!.visible = false;
    if (want === shown) return;
    turn(shown, now, -1);
    turn(want, now, 1);
    forms[want]!.visible = true;
    shown = want;
    turned = now;
  };
}

/** Step 393: a piece with a reach of its own (`see`) melts away over the last seventh of it, its nearest end gone before the whole of it is put out (`showPieces`). */
export function farFade(p: Pick<Piece, 'x' | 'z' | 'group' | 'see'>): void {
  if (p.see === undefined) return;
  const meshes: THREE.Mesh[] = [];
  p.group.traverse((o) => void (o instanceof THREE.Mesh && meshes.push(o)));
  let r = 0;
  const v = new THREE.Vector3();
  p.group.updateMatrixWorld(true);
  for (const m of meshes) {
    const at = m.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld);
      r = Math.max(r, Math.hypot(v.x - p.x, v.z - p.z));
    }
  }
  const to = p.see - r;
  for (const m of meshes) setDissolve((m.geometry = dissolveWhole(m.geometry)), 0, 0, to * 0.86, to);
}

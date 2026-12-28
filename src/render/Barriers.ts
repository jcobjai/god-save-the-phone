import * as THREE from 'three';
import { EDGE } from '../config';
import type { Area } from '../map/areas';
import { EDGE_PLAN, type EdgePanel } from '../map/edge';
import { lampLit, lampLitAll } from './lampMap';
import { applyLook } from './look';
import { TileSoup } from './tileSoup';

interface Rocking {
  mesh: THREE.InstancedMesh;
  i: number;
  panel: EdgePanel;
  /** Lean away from the rider (rad) and how fast it is going. */
  a: number;
  v: number;
}

/** The City Works barriers round the edge of the map. They rock when ridden into, and settle again. */
export class Barriers {
  readonly root = new THREE.Group();
  private readonly where: { mesh: THREE.InstancedMesh; i: number; panel: EdgePanel }[] = [];
  private readonly rocking: Rocking[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  /** The panel as it was before `fine`, and that one. */
  private forms: Record<'plain' | 'fine', { geometry: THREE.BufferGeometry; material: THREE.Material }> | null = null;

  constructor() {
    this.root.name = 'barriers';
    const geometry = panel();
    const material = lampLit(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true }), { tiled: true }));
    // In stretches, so the far side of the map is not drawn.
    const stretches = new Map<string, EdgePanel[]>();
    for (const p of EDGE_PLAN.panels) {
      const key = `${p.side}_${Math.floor((p.side === 'north' || p.side === 'south' ? p.x : p.z) / EDGE.stretch)}`;
      const list = stretches.get(key);
      if (list) list.push(p);
      else stretches.set(key, [p]);
    }
    for (const [key, list] of stretches) {
      this.put(`barriers_${key}`, list, geometry, material);
    }
  }

  private put(name: string, list: readonly EdgePanel[], geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
    const tint = new THREE.Color();
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.name = name;
    list.forEach((p, i) => {
      this.pose(mesh, i, p, 0);
      // Some have been out longer than others.
      mesh.setColorAt(i, tint.setScalar(0.82 + 0.18 * Math.abs(Math.sin(i * 12.9898))));
      this.where.push({ mesh, i, panel: p });
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 1; // room to rock
    this.root.add(mesh);
    return mesh;
  }

  /** VERSUS: those round the streets of the match that is on (null: none is). Like the others in every way. */
  private near: THREE.InstancedMesh | null = null;
  round(area: Area | null): void {
    const was = this.near;
    if (was) {
      this.root.remove(was);
      was.dispose();
      for (const list of [this.where, this.rocking]) for (let i = list.length - 1; i >= 0; i--) if (list[i]!.mesh === was) list.splice(i, 1);
      this.near = null;
    }
    const like = this.root.children[0];
    if (!area || !(like instanceof THREE.InstancedMesh)) return;
    this.near = this.put('barriers_match', area.panels, like.geometry, like.material as THREE.Material);
    this.near.castShadow = like.castShadow;
    this.near.receiveShadow = like.receiveShadow;
  }

  /** Draw every panel with this model instead (the detailed one, when the slice is on). */
  fine(geometry: THREE.BufferGeometry, material: THREE.Material): void {
    for (const o of this.root.children) {
      if (!(o instanceof THREE.InstancedMesh)) continue;
      this.forms ??= { plain: { geometry: o.geometry, material: o.material as THREE.Material }, fine: { geometry, material } };
      o.geometry = geometry;
      o.material = material;
      o.castShadow = true;
      o.receiveShadow = true;
    }
    lampLitAll(this.root);
  }

  /** Step 157: the plain ones for now (on), as the wet ground's mirror has them, or the fine ones again. */
  plain(on: boolean): void {
    if (!this.forms) return;
    const { geometry, material } = this.forms[on ? 'plain' : 'fine'];
    for (const o of this.root.children) if (o instanceof THREE.InstancedMesh) [o.geometry, o.material] = [geometry, material];
  }

  /** Somebody rode into them here. */
  hit(x: number, z: number, speed: number): void {
    for (const w of this.where) {
      const d = Math.hypot(w.panel.x - x, w.panel.z - z);
      if (d > EDGE.rock.reach) continue;
      const push = Math.min(EDGE.rock.max, speed * EDGE.rock.gain) * (1 - d / EDGE.rock.reach);
      const at = this.rocking.find((r) => r.mesh === w.mesh && r.i === w.i);
      if (at) at.v += push;
      else this.rocking.push({ ...w, a: 0, v: push });
    }
  }

  update(dt: number): void {
    const R = EDGE.rock;
    const h = Math.min(dt, 1 / 30);
    for (let k = this.rocking.length - 1; k >= 0; k--) {
      const r = this.rocking[k]!;
      r.v += (-R.stiff * r.a - R.damp * r.v) * h;
      r.a += r.v * h;
      const still = Math.abs(r.a) < 0.002 && Math.abs(r.v) < 0.02;
      if (still) r.a = 0;
      this.pose(r.mesh, r.i, r.panel, Math.max(-R.back, r.a));
      if (still) this.rocking.splice(k, 1);
    }
  }

  private pose(mesh: THREE.InstancedMesh, i: number, p: EdgePanel, lean: number): void {
    // Compass bearing -> three's yaw; leaning back is away from the map.
    this.e.set(lean, -p.h, 0);
    this.m.compose(this.p.set(p.x, p.y, p.z), this.q.setFromEuler(this.e), this.s.set(p.w / EDGE.panel, 1, 1));
    mesh.setMatrixAt(i, this.m);
    mesh.instanceMatrix.needsUpdate = true;
  }
}

/** One water-filled panel: splayed foot, body, recessed stripes, top rail. Faces -z, `EDGE.panel` long. */
function panel(): THREE.BufferGeometry {
  const s = new TileSoup();
  const L = EDGE.panel;
  s.frame(0, 0, 0, 0);
  s.box(0, 0, 0, L, 0.2, 0.46, 0xb8501f);
  s.box(0, 0.2, 0, L * 0.985, 0.74, 0.22, 0xe06a28);
  s.box(0, 0.94, 0, L, 0.14, 0.3, 0xd05e22);
  for (let k = 0; k < 4; k++) s.box((k - 1.5) * L * 0.245, 0.42, 0, L * 0.13, 0.34, 0.25, k % 2 ? 0xc03020 : 0xf2efe6);
  return s.geometry();
}

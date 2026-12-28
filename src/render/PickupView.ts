import * as THREE from 'three';
import { EFFECTS, PICKUP_LOOK } from '../config';
import type { Pickup } from '../sim/Pickups';
import type { MovingCoronas } from './Effects';
import { lampLitAll } from './lampMap';
import { applyLook } from './look';
import { TileSoup } from './tileSoup';

/** Battery packs bobbing in alleys and parks. */
export class PickupView {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  /** The model that takes its place (`dress`), one mesh a material; its charge lights. */
  private fine: THREE.InstancedMesh[] = [];
  private charge: THREE.MeshStandardMaterial | null = null;
  private readonly m = new THREE.Matrix4();
  private readonly r = new THREE.Matrix4();
  private time = 0;

  constructor(count: number, private readonly coronas: MovingCoronas) {
    const s = new TileSoup();
    s.frame(0, 0, 0);
    s.tube(0, 0, 8, 0, 0.2, 0.52, 0.2, 0x2f6b4f, 'prop_white', 1, true);
    s.tube(0, 0, 8, 0.12, 0.208, 0.34, 0.208, 0xe8c531);
    s.tube(0, 0, 8, 0.52, 0.09, 0.6, 0.09, 0xd6dade, 'prop_white', 1, true);
    s.tri([-0.06, 0.14, -0.212], [0.05, 0.22, -0.212], [-0.02, 0.23, -0.212], [0, 0], [1, 0], [1, 1], 'prop_white', 0x17181a);
    s.tri([0.06, 0.32, -0.212], [-0.05, 0.22, -0.212], [0.02, 0.21, -0.212], [0, 0], [1, 0], [1, 1], 'prop_white', 0x17181a);
    this.mesh = new THREE.InstancedMesh(s.geometry(), applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true }), Math.max(1, count));
    this.mesh.frustumCulled = false;
    this.root.name = 'pickups';
    this.root.add(this.mesh);
    lampLitAll(this.root);
  }

  /** GFX-MAP, step 173: the detailed model, in the street's own materials. */
  dress(parts: THREE.Group, charge: THREE.MeshStandardMaterial): void {
    this.charge = charge;
    this.root.remove(this.mesh);
    this.fine = parts.children.map((o) => {
      const { geometry, material } = o as THREE.Mesh;
      const m = new THREE.InstancedMesh(geometry, material, this.mesh.instanceMatrix.count);
      m.instanceMatrix = this.mesh.instanceMatrix;
      m.frustumCulled = false;
      m.castShadow = true;
      this.root.add(m);
      return m;
    });
    lampLitAll(this.root);
  }

  update(list: readonly Pickup[], frameDt: number, x: number, z: number): void {
    this.time += frameDt;
    let n = 0;
    for (const p of list) {
      if (p.wait > 0 || Math.hypot(p.x - x, p.z - z) > 110) continue;
      const y = p.y + 0.35 + Math.sin(this.time * 2.4 + p.x) * 0.1;
      this.m.makeTranslation(p.x, y, p.z).multiply(this.r.makeRotationY(this.time * 1.6 + p.z));
      this.mesh.setMatrixAt(n++, this.m);
      this.coronas.add(p.x, y + 0.3, p.z, 0x7dffb0, EFFECTS.corona.tail, 0, 0);
    }
    this.root.visible = n > 0;
    for (const m of this.fine.length ? this.fine : [this.mesh]) m.count = n;
    if (this.charge) this.charge.emissiveIntensity = PICKUP_LOOK.charge * (0.75 + 0.25 * Math.sin(this.time * 5));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

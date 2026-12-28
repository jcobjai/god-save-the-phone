import * as THREE from 'three';
import { LANDMARKS } from '../config';
import { lonLatToLocal } from '../map/projection';
import { applyLook } from './look';
import { farShape, skyline } from './skyline';
import { TileSoup } from './tileSoup';

interface Card {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  width: number;
  height: number;
}

/**
 * What stands beyond the fog: the BT Tower as a real (simple) model at its real spot, and far landmarks as
 * shapes carried around the camera at their true bearing. Centre Point is part of city.glb.
 */
export class Landmarks {
  readonly root = new THREE.Group();
  private readonly cards: Card[] = [];
  private readonly ring = new THREE.Group();
  private readonly cardMaterial: THREE.MeshBasicMaterial;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly windows: THREE.Mesh;

  constructor() {
    this.root.name = 'landmarks';
    const solid = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true }), { tiled: true, landmark: true });
    this.root.add(new THREE.Mesh(this.tower(), solid));

    // They sit in front of the sky and behind everything else, with no depth of their own.
    const paint = (): THREE.MeshBasicMaterial => applyLook(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    this.cardMaterial = paint();
    this.ringMaterial = paint();
    const flat = (s: { position: Float32Array; shade: Float32Array }, material: THREE.Material, order: number): THREE.Mesh => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(s.position, 3));
      g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: s.shade.length * 3 }, (_, i) => s.shade[Math.floor(i / 3)]!), 3));
      const mesh = new THREE.Mesh(g, material);
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      return mesh;
    };
    // A low, anonymous roofline all the way round.
    const town = skyline();
    this.ring.add(flat(town, this.ringMaterial, -6));
    const windows = new THREE.BufferGeometry();
    windows.setAttribute('position', new THREE.BufferAttribute(town.lights, 3));
    this.windows = new THREE.Mesh(windows, applyLook(new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending })));
    this.windows.renderOrder = -4;
    this.windows.frustumCulled = false;
    this.windows.visible = false;
    this.ring.add(this.windows);
    for (const f of LANDMARKS.far) {
      const p = lonLatToLocal(f.lon, f.lat);
      const mesh = flat(farShape(f.shape), this.cardMaterial, -5);
      this.cards.push({ mesh, x: p.x, z: p.z, width: f.width, height: f.height });
      this.root.add(mesh);
    }
    this.root.add(this.ring);
  }

  /** All of it is flat paint of the haze's own colour, darker by its vertices, whatever the hour; its windows come on with the lamps. */
  setHaze(fog: THREE.Color, lamps: number): void {
    this.ringMaterial.color.copy(fog);
    this.cardMaterial.color.copy(fog);
    this.windows.visible = lamps > 0.02;
    (this.windows.material as THREE.MeshBasicMaterial).color.setRGB(1, 0.66, 0.34).multiplyScalar(LANDMARKS.skyline.lights * lamps);
  }

  update(camera: THREE.Vector3): void {
    this.ring.position.set(camera.x, 0, camera.z);
    for (const c of this.cards) {
      const dx = c.x - camera.x;
      const dz = c.z - camera.z;
      const d = Math.hypot(dx, dz) || 1;
      const R = LANDMARKS.ringRadius * 0.98;
      // Same angular size as the real thing, times a little poster exaggeration.
      const k = (R / d) * LANDMARKS.exaggerate;
      c.mesh.position.set(camera.x + (dx / d) * R, 0, camera.z + (dz / d) * R);
      c.mesh.scale.set(c.width * k, c.height * k, 1);
      c.mesh.rotation.y = Math.atan2(-dx, -dz);
    }
  }

  private tower(): THREE.BufferGeometry {
    const t = LANDMARKS.btTower;
    const p = lonLatToLocal(t.lon, t.lat);
    const s = new TileSoup();
    s.frame(p.x, 0, p.z);
    const n = 12;
    const part = (y0: number, r0: number, y1: number, r1: number, color: number, tile = 'tower_ring', cap = false, storeys = 0): void =>
      s.tube(0, 0, n, y0, r0, y1, r1, color, tile, 4, cap, [0, storeys > 0 ? storeys : (y1 - y0) / 14]);
    s.box(0, 0, 0, 46, 22, 40, 0x8f8c84, 'concrete_a');
    part(22, 8, 108, 8, 0x8fa5a4);
    // Aerial galleries: a slim core with stacked rings.
    part(108, 4.5, 146, 4.5, 0x8f999b, 'trim_dark');
    for (let k = 0; k < 5; k++) {
      const y = 109 + k * 7.6;
      part(y, 9.5, y + 2.4, 9.5, 0x9aa5a4, 'prop_white', true);
      part(y - 0.02, 4.5, y, 9.5, 0x6d7577, 'trim_dark');
    }
    part(146, 8, 148, 11, 0x9aa5a6, 'prop_white');
    part(148, 11, 157, 11, 0x9db0b0);
    part(157, 11.1, 164, 11.1, 0xffffff, 'tower_band');
    part(164, 11, 168, 9, 0x8a9c9c, 'prop_white', true);
    part(168, 6, 177, 6, 0x8fa5a4, 'tower_ring', true);
    s.tube(0, 0, 4, 177, 1, 191, 0.3, 0x9a9a98);
    return s.geometry();
  }
}

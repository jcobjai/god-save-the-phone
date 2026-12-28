import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DRESSING, EFFECTS, LIGHTS as K } from '../config';
import type { LightHead } from '../sim/lights';
import type { MovingCoronas } from './Effects';
import { applyLook } from './look';

const C = DRESSING.colors;
/** How high the middle of each lamp is on the models (m over the pavement), and how far before the pole. */
const LAMPS = { red: 3.5, amber: 3.15, green: 2.8 } as const;
const FRONT = 0.342;
type Lamp = keyof typeof LAMPS;
const LIT: Record<LightHead['state'], readonly Lamp[]> = { red: ['red'], ready: ['red', 'amber'], green: ['green'], amber: ['amber'] };
const GLOW: Record<Lamp, number> = { red: C.signalRed, amber: C.signalAmber, green: C.signalGreen };

const shown = (h: LightHead): string => (h.man ? 'man' : h.state);

/** Step 228: the two men, as strokes (m) from the middle of the lens: standing, and walking. Our own. */
const MEN: Record<'red' | 'green', readonly (readonly [number, number, number, number, number])[]> = {
  red: [[0, 0.032, 0, -0.008, 0.042], [-0.028, 0.03, -0.028, -0.012, 0.013], [0.028, 0.03, 0.028, -0.012, 0.013], [-0.011, -0.005, -0.011, -0.075, 0.018], [0.011, -0.005, 0.011, -0.075, 0.018]],
  green: [[0.004, 0.032, 0, -0.008, 0.03], [0.004, 0.03, 0.034, -0.002, 0.012], [0.002, 0.03, -0.032, 0.004, 0.012], [0.002, -0.006, 0.03, -0.04, 0.018], [0.03, -0.04, 0.034, -0.075, 0.015], [-0.002, -0.006, -0.018, -0.04, 0.018], [-0.018, -0.04, -0.045, -0.07, 0.015]],
};
function man(kind: 'red' | 'green'): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.CircleGeometry(0.015, 12).translate(kind === 'red' ? 0 : 0.008, 0.058, 0)];
  for (const [ax, ay, bx, by, w] of MEN[kind])
    parts.push(new THREE.PlaneGeometry(w, Math.hypot(bx - ax, by - ay) + w * 0.4).rotateZ(-Math.atan2(bx - ax, by - ay)).translate((ax + bx) / 2, (ay + by) / 2, 0));
  return mergeGeometries(parts)!.scale(K.man.size, K.man.size, 1).rotateY(Math.PI);
}

/** GFX-MAP, step 217: the lit lamps of the traffic signals: the posts themselves (`Dressing`, `slice/props`) have dark ones. One draw for the town. */
export class SignalView {
  readonly mesh: THREE.InstancedMesh;
  /** Step 228: for people crossing. */
  readonly men: Record<'red' | 'green', THREE.InstancedMesh>;
  private readonly was: string[];

  constructor(private readonly heads: readonly LightHead[], private readonly ground: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 16).rotateY(Math.PI), applyLook(new THREE.MeshBasicMaterial({ color: 0xffffff })), Math.max(1, heads.length * 3));
    this.mesh.name = 'signals';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color());
    const men = (kind: 'red' | 'green'): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(man(kind), applyLook(new THREE.MeshBasicMaterial({ color: new THREE.Color(...K.man.lens[kind]) })), Math.max(1, heads.length));
      m.name = 'signals';
      m.frustumCulled = false;
      m.count = 0;
      this.mesh.add(m);
      return m;
    };
    this.men = { red: men('red'), green: men('green') };
    this.was = heads.map(() => '');
  }

  /** Call between the coronas' `begin` and `end`, with the camera at (x, z). */
  update(coronas: MovingCoronas, x: number, z: number): void {
    const { heads, mesh, was, men } = this;
    if (heads.some((h, i) => shown(h) !== was[i])) {
      const m = new THREE.Matrix4();
      const c = new THREE.Color();
      const small = new THREE.Vector3(K.wait.size, K.wait.size, 1);
      mesh.count = men.red.count = men.green.count = 0;
      heads.forEach((h, i) => {
        was[i] = shown(h);
        // Over the road, which is to the right of the traffic it stops.
        const kind = h.man ? 'green' : 'red';
        m.makeRotationY(Math.atan2(h.fz, -h.fx)).setPosition(h.x - h.fz * K.man.out, this.ground + K.man[kind], h.z + h.fx * K.man.out);
        men[kind].setMatrixAt(men[kind].count++, m);
        // Step 231: WAIT, on the button box.
        if (!h.man) {
          m.makeRotationY(-Math.atan2(-h.fx, h.fz)).scale(small).setPosition(h.x - h.fx * K.wait.out, this.ground + K.wait.high, h.z - h.fz * K.wait.out);
          mesh.setMatrixAt(mesh.count, m);
          mesh.setColorAt(mesh.count++, c.setRGB(...K.lens.amber));
        }
        for (const lamp of LIT[h.state]) {
          // It looks at who it stops: against the way they go.
          m.makeRotationY(-Math.atan2(-h.fx, h.fz)).setPosition(h.x - h.fx * FRONT, this.ground + LAMPS[lamp], h.z - h.fz * FRONT);
          mesh.setMatrixAt(mesh.count, m);
          mesh.setColorAt(mesh.count++, c.setRGB(...K.lens[lamp]));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      men.red.instanceMatrix.needsUpdate = men.green.instanceMatrix.needsUpdate = true;
    }
    for (const h of heads) {
      if (Math.abs(h.x - x) > K.glow || Math.abs(h.z - z) > K.glow || (h.x - x) * h.fx + (h.z - z) * h.fz < 0) continue;
      for (const lamp of LIT[h.state]) coronas.add(h.x - h.fx * FRONT, this.ground + LAMPS[lamp], h.z - h.fz * FRONT, GLOW[lamp], EFFECTS.corona.signal, -h.fx, -h.fz, EFFECTS.corona.dayLevel);
    }
  }
}

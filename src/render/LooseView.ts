import * as THREE from 'three';
import { EFFECTS, PED_MODEL, STUNTS } from '../config';
import { hash01 } from '../map/geom2d';
import type { PhoneTier } from '../sim/carry';
import type { Loose } from '../sim/loose';
import type { MovingCoronas } from './Effects';
import { onePhone, phoneGlow } from './phone';

const K = STUNTS.look;

/** STUNTS: phones on the road after a fall, on their backs, still lit, with a glow in the colour of what each is worth. */
export class LooseView {
  readonly root = new THREE.Group();
  private readonly glow: Record<PhoneTier, THREE.Material>;
  /** Made as they are needed, and kept. */
  private readonly phones: { mesh: THREE.Mesh; screen: THREE.Mesh }[] = [];
  private time = 0;

  constructor(private readonly coronas: MovingCoronas) {
    const C = PED_MODEL.tierColors;
    this.glow = { battered: phoneGlow(C.battered), standard: phoneGlow(C.standard), flagship: phoneGlow(C.flagship) };
    this.root.name = 'loose';
  }

  /** `ground`: how high the road is at a place. */
  update(list: readonly Loose[], frameDt: number, ground: (x: number, z: number) => number): void {
    this.time += frameDt;
    while (this.phones.length < list.length) {
      const mesh = onePhone(this.glow.standard);
      mesh.castShadow = true;
      this.phones.push({ mesh, screen: mesh.children[0] as THREE.Mesh });
      this.root.add(mesh);
    }
    this.phones.forEach(({ mesh, screen }, i) => {
      const p = list[i];
      // The last few seconds it comes and goes.
      mesh.visible = p !== undefined && (p.left > K.blinkFrom || Math.sin(p.left * K.blink) > -0.4);
      if (!p || !mesh.visible) return;
      const y = ground(p.x, p.z);
      mesh.position.set(p.x, y + 0.02, p.z);
      // Larger than life, or nobody would find it from the saddle.
      mesh.scale.setScalar(K.phone);
      mesh.rotation.set(-Math.PI / 2, 0, hash01(Math.round(p.x * 100), 7) * Math.PI * 2);
      screen.material = this.glow[p.tier];
      this.coronas.add(p.x, y + 0.25, p.z, PED_MODEL.tierColors[p.tier], EFFECTS.corona.tail * (0.9 + 0.25 * Math.sin(this.time * 5 + i)), 0, 0);
    });
  }
}

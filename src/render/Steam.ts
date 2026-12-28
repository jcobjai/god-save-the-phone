import type * as THREE from 'three';
import { LONDON, STEAM } from '../config';
import type { XZ } from '../map/types';
import type { Vent } from '../slice/kit';
import { PuffView } from './PuffView';

/** GFX-MAP, step 372: steam out of the manholes near the camera, each by turns more and less, carried off by the wind. */
export class SteamView {
  private readonly puff = new PuffView(STEAM.puff);
  /** Step 439: and out of the kitchens' fans, wherever the town has some now. */
  readonly kitchens = new PuffView(STEAM.fan.puff);
  fans: readonly Vent[] = [];
  private readonly owed: Float32Array;
  private time = 0;

  constructor(private readonly vents: readonly XZ[]) {
    // (Out of step, or they would all breathe out together.)
    this.owed = Float32Array.from(vents, (_, i) => (i * 0.618) % 1);
  }

  get mesh(): THREE.InstancedMesh {
    return this.puff.mesh;
  }

  update(x: number, z: number, dt: number): void {
    this.time += dt;
    const [quick, fall] = STEAM.breath;
    for (let i = 0; i < this.vents.length; i++) {
      const [vx, vz] = this.vents[i]!;
      const near = Math.min(1, (STEAM.reach - Math.hypot(vx - x, vz - z)) / STEAM.fade);
      if (near <= 0) continue;
      const breath = 1 - fall * (0.5 + 0.5 * Math.sin(this.time * quick + i * 2.4));
      this.owed[i]! += dt * STEAM.rate * near * breath;
      // (After a long frame, one: not all that were missed at once.)
      if (this.owed[i]! < 1) continue;
      this.owed[i]! %= 1;
      this.puff.burst(vx, LONDON.markingHeight + 0.05, vz, 1);
    }
    this.puff.update(dt);
    const F = STEAM.fan;
    this.fans.forEach(([fx, fy, fz, dx, dz], i) => {
      const near = Math.min(1, (F.reach - Math.hypot(fx - x, fz - z)) / F.fade);
      if (near > 0) this.kitchens.jet(fx, fy, fz, dx, dz, dt * near * (1 - fall * (0.5 + 0.5 * Math.sin(this.time * quick * 1.7 + i * 2.4))));
    });
    this.kitchens.update(dt);
  }
}

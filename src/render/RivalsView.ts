import * as THREE from 'three';
import { EFFECTS, BLOW, LOOK, VERSUS, type VehicleId } from '../config';
import type { BikeSnapshot } from '../sim/Bike';
import type { Entrant } from '../sim/versus';
import { BikeView } from './BikeView';
import type { Shadows } from './Effects';

type Parts = { frame: THREE.Group; fork: THREE.Group; wheels: [THREE.Group, THREE.Group]; crank?: THREE.Group; crankAt?: readonly [number, number, number] };

/** D-058: off they go, as far as there is room for. */
export function knocked(v: BikeView, by: Entrant['rules']['struck'], at: { x: number; z: number }, clear: (ax: number, az: number, bx: number, bz: number) => boolean): void {
  const { far, high, round } = BLOW[by.how];
  const room = far + 0.9;
  v.thrown(by.x, by.z, clear(at.x, at.z, at.x + by.x * room, at.z + by.z * room) ? far : 0.35, high, round);
}

/** VERSUS: the others in a match, each on the player's own model of rider and ride, in a colour of their own. */
export class RivalsView {
  readonly root = new THREE.Group();
  readonly views: BikeView[] = [];
  private readonly at: BikeSnapshot[] = [];
  private readonly shown: (Entrant | null)[] = [];

  private readonly struck: number[] = [];

  /** `clear`: whether there is a clear way from one place to another. */
  constructor(private readonly clear: (ax: number, az: number, bx: number, bz: number) => boolean = () => true) {
    this.root.name = 'rivals';
    for (let i = 0; i < VERSUS.rivals; i++) {
      const v = new BikeView();
      v.root.visible = false;
      this.root.add(v.root);
      this.views.push(v);
      this.at.push({ x: 0, y: 0, z: 0, heading: 0, lean: 0, steer: 0, odometer: 0 });
      this.shown.push(null);
      this.struck.push(0);
    }
  }

  /** The detailed rides: copies that share the shape of `parts`, with paint of their own. */
  fine(parts: (id: VehicleId) => Parts, paint: THREE.Material): void {
    this.views.forEach((v) => {
      const own = paint.clone() as THREE.MeshPhysicalMaterial;
      const copy = (g: THREE.Group): THREE.Group => {
        const c = g.clone(true);
        c.traverse((o) => {
          if (o instanceof THREE.Mesh && o.material === paint) o.material = own;
        });
        return c;
      };
      const made = new Map<VehicleId, Parts>();
      v.fineRides = {
        parts: (id) => {
          let p = made.get(id);
          if (!p) {
            const q = parts(id);
            made.set(id, (p = { frame: copy(q.frame), fork: copy(q.fork), wheels: [copy(q.wheels[0]), copy(q.wheels[1])], ...(q.crank ? { crank: copy(q.crank) } : {}), ...(q.crankAt ? { crankAt: q.crankAt } : {}) }));
          }
          return p;
        },
        tint: (c) => void own.color.set(c),
        brake: () => undefined,
      };
      if (v.vehicle) v.setVehicle(v.vehicle, true);
    });
  }

  /** `entrants`: all in the match; the first is the player, who is drawn elsewhere. */
  update(entrants: readonly Entrant[], alpha: number, frameDt: number, shadows: Shadows, eye: THREE.Vector3): void {
    this.views.forEach((v, i) => {
      const e = entrants[i + 1];
      const fresh = this.shown[i] !== (e ?? null);
      this.shown[i] = e ?? null;
      if (!e || e.rules.out !== null || e.rules.passage) {
        v.root.visible = false;
        return;
      }
      // (In the vest it is the vest that is seen.)
      v.setOutfit(e.rules.items.vest > 0 ? VERSUS.items.vest.color : new THREE.Color(e.color).getHex());
      if (fresh) {
        v.setVehicle(e.rules.vehicleId);
        v.setTint(new THREE.Color(e.color).getHex(), 0xffffff);
      } else v.setVehicle(e.rules.vehicleId);
      const { struck } = e.rules;
      const hit = struck.count !== this.struck[i] && !fresh;
      this.struck[i] = struck.count;
      const s = e.bike.sample(alpha, this.at[i]!);
      if (hit) knocked(v, struck, s, this.clear);
      const back = !v.root.visible;
      v.root.visible = Math.hypot(s.x - eye.x, s.z - eye.z) < LOOK.figureFade.to + 40;
      if (!v.root.visible) return;
      v.update(s, frameDt, fresh || back || e.bike.teleported);
      shadows.add(s.x, v.y, s.z, s.heading, EFFECTS.shadow.moped * 0.62, EFFECTS.shadow.moped * 1.5);
    });
  }

  /** The view of this entrant, while they are drawn. */
  of(e: Entrant): BikeView | null {
    const i = this.shown.indexOf(e);
    return i >= 0 && this.views[i]!.root.visible ? this.views[i]! : null;
  }
}

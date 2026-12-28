import * as THREE from 'three';
import { GFX, type VehicleId } from '../config';
import { dissolvable, dissolveWhole, setDissolve } from '../render/dissolve';
import { lampLit } from '../render/lampMap';
import { type ParkedSpot, standFoot } from '../render/parked';
import type { Ride } from '../render/rides';
import { fineBand } from './fineList';
import { Kit } from './kit';
import { mergeStill } from './still';
import type { RideParts } from './rides';

/**
 * GFX-MAP, step 17: what the ride shops have lined up outside, in the plainer form of the models the player rides (`playerRides.ts`), near the
 * camera. Each gives way to the far one (`Dressing.ts`) a pixel at a time over the
 * props' own band, and a shop's row is only in the scene within the props' reach.
 */
export class ParkedRides {
  readonly root = new THREE.Group();
  private readonly shops: { x: number; z: number; group: THREE.Group }[] = [];

  constructor(spots: readonly ParkedSpot[], kerb: number, parts: (id: VehicleId) => RideParts, rides: Record<VehicleId, Ride>, paint: THREE.Material, materials: ReadonlyMap<string, THREE.Material>, unlit?: ReadonlyMap<THREE.Material, THREE.Material>) {
    this.root.name = 'parkedRides';
    const band = fineBand(GFX.props);
    // Its paint is its own: the player's changes colour with what they buy. Its lamps are out (`unlit`, step 64).
    const own = new Map<THREE.Material, THREE.Material>();
    const material = (m: THREE.Material): THREE.Material => {
      let o = own.get(m);
      if (!o) {
        o = m === paint ? m.clone() : unlit?.get(m) ?? m;
        dissolvable(o);
        if (o instanceof THREE.MeshStandardMaterial) lampLit(o);
        own.set(m, o);
      }
      return o;
    };
    // Every shop has the same row, only elsewhere: it is made once, at the first shop, and its shapes are shared.
    const rows = new Map<number, ParkedSpot[]>();
    for (const s of spots) rows.set(s.shop, [...(rows.get(s.shop) ?? []), s]);
    const first = [...rows.values()][0] ?? [];
    const row = new THREE.Group();
    for (const s of first) {
      const ride = rides[s.id];
      const p = parts(s.id);
      const at = new THREE.Group();
      const whole = at;
      // Left as somebody leaves one: leant on its stand, the front wheel turned that way.
      at.rotation.order = 'YZX';
      at.rotation.y = -s.turn;
      at.rotation.z = -GFX.parked.lean;
      at.position.set(s.x - first[0]!.x, kerb, s.z - first[0]!.z);
      const steered = new THREE.Group();
      steered.position.set(0, 0, ride.forkZ);
      steered.rotation.y = -GFX.parked.steer;
      at.add(steered);
      const put = (from: THREE.Group, x: number, y: number, z: number, at: THREE.Group = whole): void => {
        for (const o of from.children) {
          if (!(o instanceof THREE.Mesh)) continue;
          const m = new THREE.Mesh(o.geometry as THREE.BufferGeometry, material(o.material as THREE.Material));
          m.position.set(x, y, z);
          m.castShadow = o.castShadow;
          at.add(m);
        }
      };
      put(p.frame, 0, 0, 0);
      put(p.fork, 0, 0, 0, steered);
      put(p.wheels[0], 0, ride.wheelRadius, ride.axleZ, steered);
      put(p.wheels[1], 0, ride.wheelRadius, ride.rearZ);
      if (p.crank && p.crankAt) put(p.crank, ...p.crankAt);
      const stand = GFX.parked.stand[s.id];
      if (stand) {
        const k = new Kit();
        const [fx, fy] = standFoot(stand.out, GFX.parked.lean);
        k.rod('iron', [0.04, stand.y, stand.z], [fx, fy + 0.012, stand.z + 0.05], 0.011, 0x1b1c1e, 8);
        k.box('iron', fx, fy, stand.z + 0.05, 0.05, 0.012, 0.035, 0x1b1c1e, 0.003);
        const g = k.build(materials as Map<string, THREE.Material>);
        for (const o of g.children) o.castShadow = true;
        put(g, 0, 0, 0);
      }
      row.add(at);
    }
    // Step 26: a row never moves, so it is one mesh a material (three rides were 56 meshes, each drawn in every pass).
    const joined = mergeStill(row);
    for (const m of joined) {
      m.geometry = dissolveWhole(m.geometry);
      setDissolve(m.geometry, 0, 0, band.from, band.to);
      m.receiveShadow = true;
    }
    for (const [s] of rows.values()) {
      const group = new THREE.Group();
      group.visible = false;
      group.position.set(s!.x, 0, s!.z);
      group.rotation.y = first[0]!.turn - s!.turn;
      for (const m of joined) group.add(m.clone());
      this.shops.push({ x: s!.x, z: s!.z, group });
      this.root.add(group);
    }
  }

  update(at: THREE.Vector3): void {
    // (A row is 6 m long: its first ride stands for it.)
    for (const s of this.shops) s.group.visible = Math.hypot(s.x - at.x, s.z - at.z) < GFX.props.reach + GFX.props.size;
  }
}

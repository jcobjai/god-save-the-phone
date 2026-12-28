import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EFFECTS, GFX } from '../src/config';
import { FleetFine } from '../src/slice/fleet';
import { MovingCoronas } from '../src/render/Effects';
import { riderBrakes } from '../src/sim/brakes';
import { NEUTRAL_INPUT } from '../src/sim/bikeModel';

// GFX-MAP, step 67: only the traffic's glow grew on braking; the player's, the Patrol car's and the Patrol moped's did not.
describe('brake lamps for everybody', () => {
  it('the player\'s are on when either brake slows them, not when they push it backwards', () => {
    expect(riderBrakes({ ...NEUTRAL_INPUT, brake: 1 }, 6)).toBe(true);
    expect(riderBrakes({ ...NEUTRAL_INPUT, handbrake: true }, 6)).toBe(true);
    expect(riderBrakes(NEUTRAL_INPUT, 6)).toBe(false);
    expect(riderBrakes({ ...NEUTRAL_INPUT, brake: 1 }, 0)).toBe(false);
    expect(riderBrakes({ ...NEUTRAL_INPUT, brake: 1 }, -2)).toBe(false);
  });
  it('the glow at the back is wider by the same measure for all', () => {
    const c = new MovingCoronas(8);
    const size = (brake: boolean): number => {
      c.begin();
      c.tail(0, 1, 0, 0, 1, brake);
      return (c.points.geometry.getAttribute('aSize') as THREE.BufferAttribute).getX(0);
    };
    expect(size(false)).toBeCloseTo(EFFECTS.corona.tail, 5);
    expect(size(true)).toBeCloseTo(EFFECTS.corona.tail * GFX.brake.glow, 5);
  });
  it('the Patrol moped\'s lens brightens, each on its own', () => {
    const f = Object.create(FleetFine.prototype) as FleetFine;
    Object.assign(f, { moped: null, root: new THREE.Group(), m: new THREE.Matrix4(), t: new THREE.Matrix4(), color: new THREE.Color(), bodies: new Map(), wheels: new Map() });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    lens.name = 'slice_taillamp';
    const g = new THREE.Group().add(lens);
    f.setMoped(g, new THREE.Group(), new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())), 0, 0.2, [0], 3);
    f.putMoped(new THREE.Matrix4(), 0, true);
    f.putMoped(new THREE.Matrix4(), 0, false);
    const mesh = f.root.children[0] as THREE.InstancedMesh;
    const at = (i: number): number => {
      const c = new THREE.Color();
      mesh.getColorAt(i, c);
      return c.r;
    };
    expect(at(0)).toBeCloseTo(GFX.brake.lens[0], 5);
    expect(at(1)).toBe(1);
  });
});

import RAPIER from '@dimforge/rapier3d-compat';
import { PHYSICS } from '../config';

/**
 * Thin wrapper around a Rapier world. Phase 0: empty world stepped at the
 * fixed sim rate so later phases can attach bodies and colliders.
 */
export class PhysicsWorld {
  readonly world: RAPIER.World;
  /** Wall-clock cost of the last step (ms), for the debug overlay. */
  lastStepMs = 0;

  private constructor(stepDt: number) {
    this.world = new RAPIER.World(PHYSICS.gravity);
    this.world.timestep = stepDt;
  }

  /** Loads the Rapier WASM (inlined in the -compat build, no network fetch) and creates the world. */
  static async create(stepDt: number): Promise<PhysicsWorld> {
    await RAPIER.init();
    return new PhysicsWorld(stepDt);
  }

  step(): void {
    const t0 = performance.now();
    this.world.step();
    this.lastStepMs = performance.now() - t0;
  }

  get bodyCount(): number {
    return this.world.bodies.len();
  }

  get colliderCount(): number {
    return this.world.colliders.len();
  }

  dispose(): void {
    this.world.free();
  }
}

export { RAPIER };

import { readFileSync } from 'node:fs';
import { type Habit, POLICE, SIM, SOLIDS, type VehicleId, HABITS } from '../../src/config';
import { Rng } from '../../src/core/rng';
import { CityMap } from '../../src/map/CityMap';
import { AREAS, type Area } from '../../src/map/areas';
import { startOn } from '../../src/map/starts';
import { STAGE } from '../../src/map/stage';
import type { CollisionData, NavData } from '../../src/map/types';
import { PhysicsWorld, RAPIER } from '../../src/physics/PhysicsWorld';
import { Bike } from '../../src/sim/Bike';
import { Gameplay } from '../../src/sim/Gameplay';
import { newProfile } from '../../src/sim/profile';
import { Rival } from '../../src/sim/Rival';
import { Versus } from '../../src/sim/versus';

export const DT = 1 / SIM.hz;
const read = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../../public/${STAGE.mapDir}/${f}`, import.meta.url), 'utf8')) as T;

/** The whole map as it is ridden, with nothing drawn: real walls, real bikes. */
export class Arena {
  readonly match: Versus;
  readonly host: Gameplay;
  readonly bike: Bike;
  private constructor(readonly physics: PhysicsWorld, readonly city: CityMap) {
    const { nav } = city;
    const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
    const F = RAPIER.QueryFilterFlags;
    // As `Game.lineOfSight`.
    const los = (ax: number, az: number, bx: number, bz: number): boolean => {
      const d = Math.hypot(bx - ax, bz - az);
      if (d < 0.5) return true;
      ray.origin = { x: ax, y: POLICE.eyeHeight, z: az };
      ray.dir = { x: (bx - ax) / d, y: 0, z: (bz - az) / d };
      return physics.world.castRay(ray, d - 0.3, true, F.EXCLUDE_KINEMATIC | F.EXCLUDE_DYNAMIC | F.EXCLUDE_SENSORS, (0xffff << 16) | (0xffff & ~SOLIDS.group)) === null;
    };
    this.los = los;
    const spawn = this.start;
    this.bike = new Bike(physics, nav.bounds, spawn);
    this.host = new Gameplay(nav, this.bike, los, newProfile());
    this.match = new Versus(nav, this.host, this.bike, () => new Bike(physics, nav.bounds, spawn), los, (a) => {
      city.fence(physics, a?.panels ?? null);
      physics.step();
    });
  }
  private readonly los: (ax: number, az: number, bx: number, bz: number) => boolean;

  get start(): { x: number; z: number; heading: number } {
    return this.match?.area?.start ?? startOn(this.city.nav, STAGE.starts.free!) ?? this.city.nav.spawns[0]!;
  }

  static async open(): Promise<Arena> {
    const physics = await PhysicsWorld.create(DT);
    const city = CityMap.bare(read<NavData>('nav.json'), read<CollisionData>('collision.json'));
    city.addColliders(physics);
    return new Arena(physics, city);
  }

  /** A match with somebody in the player's place who rides as `habit` does; `seed` makes it a different one. */
  begin(rivals: number, habit: Habit, ride: VehicleId, seed: number, area: Area = AREAS[seed % AREAS.length]!): void {
    this.host.profile.vehicle = ride;
    const rng = (this.host as unknown as { rng: Rng }).rng;
    for (let i = 0; i < seed * 7; i++) rng.next();
    this.match.start(rivals, area);
    this.match.entrants[0]!.brain = new Rival(this.host, habit, this.los, new Rng(900 + seed));
  }

  tick(): void {
    this.match.step(DT, { snatch: false, use: false, vape: false, throw: false });
    this.physics.step();
  }
}

/** Stand-ins for people playing: slower off the mark, and wary at different points. */
export const PEOPLE: Record<string, Habit> = {
  beginner: { ...HABITS[1]!, name: 'Beginner', fear: 14, react: [0.7, 0.7], gap: [4, 4], pair: [0, 0], crowd: 0, pace: 0.7, ram: Infinity },
  experienced: { ...HABITS[2]!, name: 'Experienced', fear: 14, react: [0.25, 0.25], gap: [1.5, 1.5], pair: [0.8, 0.8], ram: 9, wheelie: 0.4, turn: 0.15, pace: 1 },
  /** As Leo rode on 26 December 2026: 41 phones in 58 seconds, five stars, caught. */
  leo: { ...HABITS[0]!, name: 'Leo', fear: 0, react: [0.08, 0.08], gap: [0.35, 0.35], pair: [1, 1], crowd: 0.9, ram: 12, wheelie: 0.4, turn: 0.3, pace: 1 },
};

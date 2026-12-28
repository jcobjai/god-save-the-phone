import { readFileSync } from 'node:fs';
import { BIKE } from '../src/config';
import type { NavData } from '../src/map/types';
import { createMotion, forwardSpeed } from '../src/sim/bikeModel';
import { Gameplay, type GameBike } from '../src/sim/Gameplay';
import type { GameEvent } from '../src/sim/events';
import type { LosTest } from '../src/sim/RoadMover';
import { STAGE } from '../src/map/stage';

export const DT = 1 / 60;
export const NAV = JSON.parse(readFileSync(`public/${STAGE.mapDir}/nav.json`, 'utf8')) as NavData;

/** A bike that goes where it is told, for rules tests without physics. */
export function fakeBike(x = 0, z = 0): GameBike & { to(x: number, z: number): void } {
  const snap = { x, y: 0, z, heading: 0, lean: 0, steer: 0, odometer: 0 };
  const motion = createMotion();
  return {
    curr: snap,
    motion,
    get speed() {
      return forwardSpeed(motion);
    },
    tuning: BIKE,
    placeAt(s: { x: number; z: number; heading: number }) {
      snap.x = s.x;
      snap.z = s.z;
      Object.assign(motion, createMotion(s.heading));
    },
    shove(c: { nx: number; nz: number; depth: number }) {
      snap.x += c.nx * c.depth;
      snap.z += c.nz * c.depth;
    },
    to(nx, nz) {
      snap.x = nx;
      snap.z = nz;
    },
  } as GameBike & { to(x: number, z: number): void };
}

export function makeGame(los: LosTest = () => false, x?: number, z?: number): { g: Gameplay; bike: ReturnType<typeof fakeBike>; run: (seconds: number, use?: boolean) => GameEvent[] } {
  const bike = fakeBike(x ?? NAV.spawns[0]!.x, z ?? NAV.spawns[0]!.z);
  const g = new Gameplay(NAV, bike, los);
  const run = (seconds: number, use = false): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      g.step(DT, false, use);
      out.push(...g.events);
    }
    return out;
  };
  return { g, bike, run };
}

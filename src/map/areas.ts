import type { BikeSpawn } from '../sim/Bike';
import type { EdgePanel } from './edge';
import type { LocalRect } from './projection';
import data from './areaData.json';

/** VERSUS (D-043, D-048): a few streets that all lead round to one another, shut off from the rest, where one match is ridden. */
export interface Area {
  name: string;
  /** Which of `nav.roads.edges` it is ridden on. None is a dead end. */
  roads: readonly number[];
  /** D-047: one towards each corner, going round, so that the next but one is the furthest off. */
  starts: readonly BikeSpawn[];
  /** Its longest clear straight, near the middle: for tests and staged pictures. */
  start: BikeSpawn;
  /** Barriers wherever a bike could leave it (`src/map/streets.ts`). */
  panels: readonly EdgePanel[];
}

/** Where to look for the streets of each: the most that go round without leaving this. One after another, match by match. */
export const AREA_WITHIN: readonly { name: string; rect: LocalRect }[] = [
  { name: 'Old Compton Street', rect: { minX: 187, maxX: 416, minZ: -28, maxZ: 169 } },
  { name: 'Oxford Circus', rect: { minX: -487, maxX: -293, minZ: -322, maxZ: -135 } },
  { name: 'Seven Dials', rect: { minX: 389, maxX: 617, minZ: -61, maxZ: 151 } },
  { name: 'Berwick Street', rect: { minX: -168, maxX: 60, minZ: -231, maxZ: -39 } },
  { name: 'Cambridge Circus', rect: { minX: 329, maxX: 520, minZ: -61, maxZ: 141 } },
];

/** Planned by scripts/plan-areas.ts; tests/areas.test.ts fails if the map has moved on. */
export const AREAS: readonly Area[] = AREA_WITHIN.map(({ name }) => ({ name, ...(data as unknown as Record<string, Omit<Area, 'name'>>)[name]! }));

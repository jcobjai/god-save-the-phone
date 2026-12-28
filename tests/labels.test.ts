import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/sim/missions';
import { onAir } from '../src/ui/words';
import { Surface } from '../src/sim/surface';
import type { RoadEdge } from '../src/map/types';

describe('labels that agree (FB-1211-14)', () => {
  it('the running order is the hour each programme starts at', () => {
    expect(MISSIONS.map((m) => onAir(m.hour))).toEqual(['14.30', '15.00', '16.15']);
  });
  it('the street shown is a named road near the rider, or nothing', () => {
    const edge = (name: string | undefined, z: number): RoadEdge => ({ points: [[-50, z], [50, z]], width: 8, ...(name ? { name } : {}) }) as unknown as RoadEdge;
    const s = new Surface([edge('Regent Street', 0), edge(undefined, 30)]);
    expect(s.named(0, 2, 18)).toBe(0);
    // On the unnamed road, Regent Street is too far to claim.
    expect(s.named(0, 30, 18)).toBe(-1);
    expect(s.named(0, 15, 18)).toBe(0);
  });
});

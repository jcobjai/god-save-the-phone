import { describe, expect, it } from 'vitest';
import { LOOK_WORDS, PEOPLE_STREET } from '../src/config';
import { lookSpots } from '../src/map/lookSpots';
import type { NavData, RoadEdge } from '../src/map/types';
import { lookGeometry } from '../src/render/lookWords';
import { NAV } from './harness';

// GFX-MAP, step 227: what every London crossing has painted at the kerb, and none here had.
const street = (oneway: boolean, flip = false): NavData => {
  const points: [number, number][] = flip ? [[40, 0], [-40, 0]] : [[-40, 0], [40, 0]];
  const e = { a: 0, b: 1, points, width: 8, oneway, name: 'x', class: 'tertiary' } as unknown as RoadEdge;
  // On the south side, facing north: the road is to the left of the kerb's bearing.
  return { roads: { nodes: points, edges: [e] }, props: [], bounds: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }, tactile: [{ x: 0, z: 4.7, h: Math.PI / 2, w: 2.4, red: true, drop: true }] } as unknown as NavData;
};

describe('LOOK RIGHT, LOOK LEFT', () => {
  it('says where the nearest vehicle comes from: they keep to the left here', () => {
    expect(lookSpots(street(false))[0]!.right).toBe(true);
    // One way, eastward: from the left of somebody facing north.
    expect(lookSpots(street(true))[0]!.right).toBe(false);
    expect(lookSpots(street(true, true))[0]!.right).toBe(true);
  });
  it('lies on the road in front of the kerb, the right way up for whoever steps off it', () => {
    const [s] = lookSpots(street(false));
    expect(s!.fz).toBeCloseTo(-1, 6);
    const g = lookGeometry([s!]);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.max.z).toBeLessThan(3.8);
    expect(b.min.z).toBeGreaterThan(1.5);
    expect(b.max.x - b.min.x).toBeLessThan(2);
    expect((b.max.x + b.min.x) / 2).toBeCloseTo(0, 0);
  });
  it('is at many crossings of the map, not at zebras, nor where no vehicle goes', () => {
    const all = lookSpots(NAV);
    expect(all.length).toBeGreaterThan(80);
    expect(all.length).toBeLessThan(400);
    const b = NAV.bounds;
    for (const s of all) {
      expect(s.x > b.minX && s.x < b.maxX && s.z > b.minZ && s.z < b.maxZ).toBe(true);
      expect(NAV.props.some((p) => p.type === 'belisha' && Math.hypot(p.x - s.x, p.z - s.z) < LOOK_WORDS.zebra)).toBe(false);
      expect(PEOPLE_STREET.names).not.toContain(s.street);
    }
    expect(all.some((s) => !s.right)).toBe(true);
    expect(lookGeometry(all).index!.count / 3).toBeLessThan(60000);
  });
});

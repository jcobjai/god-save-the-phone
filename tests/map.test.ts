import { describe, expect, it } from 'vitest';
import { MAP } from '../src/config';
import { centroid, hash01, pointInRing, signedArea, simplifyRing, type Pt } from '../src/map/geom2d';
import { DEFAULT_BUILDING_HEIGHT, estimateHeight, parseLength } from '../src/map/heights';
import { bboxLocal, insetRect, localToLonLat, lonLatToLocal } from '../src/map/projection';

describe('projection', () => {
  it('maps the origin to (0, 0)', () => {
    const p = lonLatToLocal(MAP.origin.lon, MAP.origin.lat);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.z).toBeCloseTo(0, 9);
  });

  it('puts east on +X and north on -Z', () => {
    expect(lonLatToLocal(MAP.origin.lon + 0.001, MAP.origin.lat).x).toBeGreaterThan(0);
    expect(lonLatToLocal(MAP.origin.lon, MAP.origin.lat + 0.001).z).toBeLessThan(0);
  });

  it('uses true metres: 0.001° of latitude is ~110.5 m and longitude shrinks by cos(lat)', () => {
    expect(-lonLatToLocal(MAP.origin.lon, MAP.origin.lat + 0.001).z).toBeCloseTo(110.54, 2);
    // cos(51.514°) ≈ 0.6224, so ~69.3 m per 0.001° of longitude (Web Mercator would give ~111 m).
    expect(lonLatToLocal(MAP.origin.lon + 0.001, MAP.origin.lat).x).toBeCloseTo(69.28, 1);
  });

  it('gives a ~1.5 km x 0.7 km playable box', () => {
    const b = bboxLocal();
    expect(b.maxX - b.minX).toBeGreaterThan(1460);
    expect(b.maxX - b.minX).toBeLessThan(1490);
    expect(b.maxZ - b.minZ).toBeGreaterThan(700);
    expect(b.maxZ - b.minZ).toBeLessThan(745);
    expect(b.minX).toBeLessThan(0);
    expect(b.maxX).toBeGreaterThan(900);
    // North edge is the smaller Z.
    expect(lonLatToLocal(MAP.origin.lon, MAP.bbox.north).z).toBeCloseTo(b.minZ, 6);
  });

  it('round-trips', () => {
    const ll = localToLonLat(123.4, -56.7);
    const p = lonLatToLocal(ll.lon, ll.lat);
    expect(p.x).toBeCloseTo(123.4, 6);
    expect(p.z).toBeCloseTo(-56.7, 6);
  });

  it('insets a rect on every side', () => {
    expect(insetRect({ minX: -10, maxX: 10, minZ: -5, maxZ: 5 }, 2)).toEqual({ minX: -8, maxX: 8, minZ: -3, maxZ: 3 });
  });
});

describe('height estimation', () => {
  it('parses lengths with and without units', () => {
    expect(parseLength('12')).toBe(12);
    expect(parseLength('12.5 m')).toBe(12.5);
    expect(parseLength('12,5m')).toBe(12.5);
    expect(parseLength('100 ft')).toBeCloseTo(30.48);
    expect(parseLength("100'")).toBeCloseTo(30.48);
    expect(parseLength('tall')).toBeNull();
    expect(parseLength(undefined)).toBeNull();
  });

  it('prefers height=* over levels', () => {
    expect(estimateHeight({ height: '117', 'building:levels': '5' })).toEqual({ height: 117, minHeight: 0, source: 'height' });
  });

  it('falls back to building:levels * 3, adding roof:levels', () => {
    expect(estimateHeight({ 'building:levels': '6' })).toEqual({ height: 18, minHeight: 0, source: 'levels' });
    expect(estimateHeight({ 'building:levels': '6', 'roof:levels': '1' }).height).toBe(21);
  });

  it('falls back to the 10 m default', () => {
    expect(estimateHeight({})).toEqual({ height: DEFAULT_BUILDING_HEIGHT, minHeight: 0, source: 'default' });
    expect(estimateHeight({ height: 'unknown', 'building:levels': '0' }).source).toBe('default');
    expect(DEFAULT_BUILDING_HEIGHT).toBe(10);
  });

  it('honours min_height and building:min_level for raised parts', () => {
    expect(estimateHeight({ height: '30', min_height: '12' }).minHeight).toBe(12);
    expect(estimateHeight({ 'building:levels': '10', 'building:min_level': '4' })).toEqual({ height: 30, minHeight: 12, source: 'levels' });
  });

  it('ignores a base at or above the top', () => {
    expect(estimateHeight({ height: '10', min_height: '10' }).minHeight).toBe(0);
    expect(estimateHeight({ height: '10', min_height: '-3' }).minHeight).toBe(0);
  });

  it('makes tagged tall buildings taller than the default', () => {
    expect(estimateHeight({ 'building:levels': '12' }).height).toBeGreaterThan(estimateHeight({}).height);
  });
});

describe('geom2d', () => {
  const square: Pt[] = [
    [0, 0],
    [4, 0],
    [4, 4],
    [0, 4],
  ];

  it('computes signed area, centroid and containment', () => {
    expect(signedArea(square)).toBe(16);
    expect(signedArea([...square].reverse())).toBe(-16);
    expect(centroid(square)).toEqual([2, 2]);
    expect(pointInRing([1, 1], square)).toBe(true);
    expect(pointInRing([5, 1], square)).toBe(false);
  });

  it('drops near-collinear ring vertices but keeps corners', () => {
    const noisy: Pt[] = [[0, 0], [2, 0.01], [4, 0], [4, 2], [4, 4], [2, 4.01], [0, 4], [0, 2]];
    const s = simplifyRing(noisy, 0.1);
    expect(s).toHaveLength(4);
    expect(Math.abs(signedArea(s))).toBeCloseTo(16, 5);
  });

  it('hashes deterministically into [0, 1)', () => {
    expect(hash01(42, 1)).toBe(hash01(42, 1));
    expect(hash01(42, 1)).not.toBe(hash01(42, 2));
    for (let i = 0; i < 500; i++) {
      const v = hash01(i * 7919, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

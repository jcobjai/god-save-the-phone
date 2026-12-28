import { MAP } from '../config';

/**
 * WGS84 <-> local metres. Equirectangular about the bbox centre, which is
 * accurate to well under a metre over this ~1 km slice. Not Web Mercator.
 *
 * Axis convention (see config.ts): +X = east, +Y = up, -Z = north.
 */

const COS_LAT0 = Math.cos((MAP.origin.lat * Math.PI) / 180);
const M_PER_DEG_LON = MAP.metresPerDegLon * COS_LAT0;
const M_PER_DEG_LAT = MAP.metresPerDegLat;

export interface LocalXZ {
  x: number;
  z: number;
}

export interface LocalRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function lonLatToLocal(lon: number, lat: number): LocalXZ {
  return {
    x: (lon - MAP.origin.lon) * M_PER_DEG_LON,
    z: -(lat - MAP.origin.lat) * M_PER_DEG_LAT,
  };
}

export function localToLonLat(x: number, z: number): { lon: number; lat: number } {
  return {
    lon: MAP.origin.lon + x / M_PER_DEG_LON,
    lat: MAP.origin.lat - z / M_PER_DEG_LAT,
  };
}

/** The playable bbox in local metres. North edge is minZ. */
export function bboxLocal(): LocalRect {
  const sw = lonLatToLocal(MAP.bbox.west, MAP.bbox.south);
  const ne = lonLatToLocal(MAP.bbox.east, MAP.bbox.north);
  return { minX: sw.x, maxX: ne.x, minZ: ne.z, maxZ: sw.z };
}

/** Shrink (positive) or grow (negative) a rect by `inset` metres on every side. */
export function insetRect(r: LocalRect, inset: number): LocalRect {
  return { minX: r.minX + inset, maxX: r.maxX - inset, minZ: r.minZ + inset, maxZ: r.maxZ - inset };
}

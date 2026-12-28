/**
 * Building height estimation from OSM tags, following Simple 3D Buildings:
 * https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings
 */

export const METRES_PER_LEVEL = 3;
export const DEFAULT_BUILDING_HEIGHT = 10;

export type Tags = Readonly<Record<string, string | undefined>>;

export interface HeightEstimate {
  /** Top of the volume above ground (m). */
  height: number;
  /** Bottom of the volume above ground (m); > 0 for raised building parts. */
  minHeight: number;
  /** Where `height` came from. */
  source: 'height' | 'levels' | 'default';
}

/** Parse an OSM length ("12", "12.5 m", "40 ft", "40'") to metres. Returns null if unusable. */
export function parseLength(value: string | undefined): number | null {
  if (!value) return null;
  const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*(m|metres?|meters?|ft|feet|')?\s*$/i.exec(value);
  if (!m || m[1] === undefined) return null;
  const n = Number.parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const unit = (m[2] ?? 'm').toLowerCase();
  return unit === 'ft' || unit === 'feet' || unit === "'" ? n * 0.3048 : n;
}

function parseCount(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number.parseFloat(value.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * height=* (metres) when present; else building:levels * 3 (+ roof:levels);
 * else the default. min_height / building:min_level raise the base.
 */
export function estimateHeight(tags: Tags, defaultHeight: number = DEFAULT_BUILDING_HEIGHT): HeightEstimate {
  let height: number;
  let source: HeightEstimate['source'];

  const tagged = parseLength(tags.height ?? tags['building:height']);
  const levels = parseCount(tags['building:levels']);
  if (tagged !== null && tagged > 0) {
    height = tagged;
    source = 'height';
  } else if (levels !== null && levels > 0) {
    const roofLevels = Math.max(parseCount(tags['roof:levels']) ?? 0, 0);
    height = (levels + roofLevels) * METRES_PER_LEVEL;
    source = 'levels';
  } else {
    height = defaultHeight;
    source = 'default';
  }

  let minHeight = parseLength(tags.min_height) ?? 0;
  if (minHeight <= 0) {
    const minLevel = parseCount(tags['building:min_level']);
    minHeight = minLevel !== null && minLevel > 0 ? minLevel * METRES_PER_LEVEL : 0;
  }
  // A base at or above the top is bad data; fall back to a ground-standing volume.
  if (minHeight < 0 || minHeight >= height) minHeight = 0;

  return { height, minHeight, source };
}

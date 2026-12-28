/**
 * Build-time only: fetch the Soho / Oxford Street extract from the Overpass API
 * and cache it under data/ (ODbL, © OpenStreetMap contributors).
 * The game itself never calls Overpass or any other map API at runtime.
 *
 *   npm run fetch-map            # uses the cache if present
 *   npm run fetch-map -- --force # refetch
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { BAKE } from '../src/config';
import { OSM_EXTRACTS } from './lib/paths';

type Extract = (typeof OSM_EXTRACTS)[number];

const ENDPOINT = 'https://overpass-api.de/api/interpreter';
const RETRY_STATUSES = new Set([429, 502, 503, 504]);
const MAX_ATTEMPTS = 4;

/** Distinctive UA as the Overpass usage policy asks. Set OSM_CONTACT to append a contact (email or URL). */
function userAgent(): string {
  const contact = process.env.OSM_CONTACT?.trim();
  return `PhoneSnatcherMapBake/0.1 (one-off build-time fetch${contact ? `; ${contact}` : ''})`;
}

function buildQuery(extract: Extract): string {
  const { south, west, north, east } = extract.bbox;
  const m = BAKE.fetchMarginDeg;
  const bbox = [south - m.lat, west - m.lon, north + m.lat, east + m.lon].map((v) => v.toFixed(5)).join(',');
  return `
[out:json][timeout:120][bbox:${bbox}];
(
  way["building"];
  relation["building"];
  way["building:part"];
  relation["building:part"];
  way["highway"];
  way["landuse"];
  relation["landuse"];
  way["leisure"~"^(park|garden|playground|pitch)$"];
  relation["leisure"~"^(park|garden|playground|pitch)$"];
  way["natural"~"^(water|wood|scrub|grassland)$"];
  relation["natural"="water"];
  node["highway"~"^(traffic_signals|street_lamp|crossing|bus_stop)$"];
  node["amenity"~"^(bench|post_box|waste_basket|telephone|bicycle_parking)$"];
  node["natural"="tree"];
  node["railway"~"^(station|subway_entrance)$"];
  node["place"];
);
out geom;
`.trim();
}

function printFallback(OSM_CACHE_PATH: string): void {
  console.error(`
Overpass fetch failed. Geofabrik fallback (do NOT invent footprints):

  1. Download https://download.geofabrik.de/europe/united-kingdom/england/greater-london-latest.osm.pbf
  2. Clip it with osmium:
       osmium extract --strategy complete_ways --bbox -0.1425,51.5108,-0.1280,51.5172 \\
         greater-london-latest.osm.pbf -o data/soho.osm.pbf
  3. Export it in the same shape Overpass gives (ways with inline geometry), e.g.
       osmium export data/soho.osm.pbf -f geojson -o data/soho.geojson
     and convert to ${OSM_CACHE_PATH} (elements[] with type/id/tags/geometry/nodes),
     or just retry "npm run fetch-map" later — public Overpass instances are rate-limited.
`);
}

async function fetchOne(extract: Extract): Promise<void> {
  const OSM_CACHE_PATH = extract.file;
  const force = process.argv.includes('--force');
  if (existsSync(OSM_CACHE_PATH) && !force) {
    const kb = (statSync(OSM_CACHE_PATH).size / 1024).toFixed(0);
    console.log(`fetch-map: using cached ${OSM_CACHE_PATH} (${kb} kB). Pass --force to refetch.`);
    return;
  }

  const query = buildQuery(extract);
  let lastError = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    console.log(`fetch-map: POST ${ENDPOINT} (attempt ${attempt}/${MAX_ATTEMPTS})`);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': userAgent(), Accept: 'application/json' },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (res.ok) {
        const text = await res.text();
        const json = JSON.parse(text) as { elements?: unknown[]; remark?: string };
        if (!Array.isArray(json.elements) || json.elements.length === 0) {
          throw new Error(`Overpass returned no elements${json.remark ? ` (${json.remark})` : ''}`);
        }
        mkdirSync(dirname(OSM_CACHE_PATH), { recursive: true });
        writeFileSync(OSM_CACHE_PATH, JSON.stringify(json));
        console.log(`fetch-map: wrote ${OSM_CACHE_PATH} — ${json.elements.length} elements, ${(text.length / 1024).toFixed(0)} kB.`);
        console.log('fetch-map: data © OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright');
        return;
      }
      lastError = `HTTP ${res.status} ${res.statusText}`;
      if (!RETRY_STATUSES.has(res.status)) break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    if (attempt < MAX_ATTEMPTS) {
      const waitS = 15 * attempt;
      console.warn(`fetch-map: ${lastError}; waiting ${waitS}s before retrying…`);
      await new Promise((r) => setTimeout(r, waitS * 1000));
    }
  }
  console.error(`fetch-map: giving up — ${lastError}`);
  printFallback(OSM_CACHE_PATH);
  process.exitCode = 1;
}

async function main(): Promise<void> {
  for (const e of OSM_EXTRACTS) await fetchOne(e);
}

void main();

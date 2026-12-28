/** Paths are relative to the repo root; run the scripts through the npm scripts. */
import { STAGE } from '../../src/map/stage';

export const OSM_EXTRACTS = STAGE.osm;
export const MAP_OUT_DIR = `public/${STAGE.mapDir}`;
/** Where the plan scripts write their JSON. */
export const PLAN_DIR = 'src/map';
export const CITY_GLB_PATH = `${MAP_OUT_DIR}/city.glb`;
export const COLLISION_PATH = `${MAP_OUT_DIR}/collision.json`;
export const NAV_PATH = `${MAP_OUT_DIR}/nav.json`;
export const TEX_OUT_DIR = 'public/assets/tex';
export const ATLAS_ALBEDO_PATH = `${TEX_OUT_DIR}/city-albedo.png`;
export const ATLAS_GLOW_PATH = `${TEX_OUT_DIR}/city-glow.png`;

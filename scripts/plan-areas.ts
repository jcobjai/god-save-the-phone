/** VERSUS: where each area's match starts, and the barriers round it. Writes src/map/areaData.json; run after a re-bake, or after changing AREA_WITHIN. */
import { readFileSync, writeFileSync } from 'node:fs';
import { drawnRoad } from './lib/drawnRoad';
import { CITY_GLB_PATH, COLLISION_PATH, NAV_PATH, PLAN_DIR } from './lib/paths';
import { planAreas } from './lib/areaPlan';
import type { CollisionData, NavData } from '../src/map/types';

const nav = JSON.parse(readFileSync(NAV_PATH, 'utf8')) as NavData;
const collision = JSON.parse(readFileSync(COLLISION_PATH, 'utf8')) as CollisionData;
const plan = planAreas(nav, collision, drawnRoad(CITY_GLB_PATH).at);
writeFileSync(`${PLAN_DIR}/areaData.json`, `{\n${Object.entries(plan).map(([k, a]) => `${JSON.stringify(k)}: {"roads":${JSON.stringify(a.roads)},"start":${JSON.stringify(a.start)},"starts":${JSON.stringify(a.starts)},"panels":[\n${a.panels.map((p) => JSON.stringify(p)).join(',\n')}\n]}`).join(',\n')}\n}\n`);
for (const [k, a] of Object.entries(plan)) console.log(`plan-areas: ${k}: ${a.panels.length} panels, ${a.roads.length} roads, from ${a.starts.map((s) => `${s.x}, ${s.z}`).join(' / ')}`);

/** Barriers, boards and works along the edge of the map. Writes src/map/edgeData.json; run after a re-bake, after plan-radar. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { drawnRoad } from './lib/drawnRoad';
import { CITY_GLB_PATH, COLLISION_PATH, NAV_PATH, PLAN_DIR } from './lib/paths';
import { planEdge } from '../src/map/edge';
import type { CollisionData, NavData } from '../src/map/types';

const nav = JSON.parse(readFileSync(NAV_PATH, 'utf8')) as NavData;
const collision = JSON.parse(readFileSync(COLLISION_PATH, 'utf8')) as CollisionData;
const p = planEdge(nav, collision, undefined, undefined, drawnRoad(CITY_GLB_PATH).at);
const rows = (a: readonly unknown[]): string => `[\n${a.map((v) => JSON.stringify(v)).join(',\n')}\n]`;
mkdirSync(PLAN_DIR, { recursive: true });
writeFileSync(`${PLAN_DIR}/edgeData.json`, `{"panels":${rows(p.panels)},"signs":${rows(p.signs)},"works":${rows(p.works)}}\n`);
console.log(`plan-edge: ${p.panels.length} panels (${p.panels.reduce((s, q) => s + q.w, 0).toFixed(0)} m), ${p.signs.length} boards, ${p.works.length} works`);

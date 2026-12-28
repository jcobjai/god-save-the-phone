/** Works out which roads lead nowhere and where each stops, for the radar. Writes src/map/radarData.json; run after a re-bake. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { COLLISION_PATH, NAV_PATH, PLAN_DIR } from './lib/paths';
import { planRadar } from '../src/map/radarPlan';
import type { CollisionData, NavData } from '../src/map/types';

const nav = JSON.parse(readFileSync(NAV_PATH, 'utf8')) as NavData;
const collision = JSON.parse(readFileSync(COLLISION_PATH, 'utf8')) as CollisionData;
const t = Date.now();
const plan = planRadar(nav, collision);
const metres = plan.shut.reduce((s, r) => s + r.points.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - r.points[i]![0], p[1] - r.points[i]![1]), 0), 0);
mkdirSync(PLAN_DIR, { recursive: true });
writeFileSync(`${PLAN_DIR}/radarData.json`, `{"shut":[\n${plan.shut.map((s) => JSON.stringify(s)).join(',\n')}\n],"bars":[\n${plan.bars.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`);
console.log(`plan-radar: ${plan.shut.length} stretches (${metres.toFixed(0)} m) lead nowhere, ${plan.bars.filter((b) => b.kind === 'edge').length} bars at the map edge, ${plan.bars.filter((b) => b.kind === 'end').length} dead ends, ${Date.now() - t} ms`);

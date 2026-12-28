import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { startOn } from '../src/map/starts';
import { STAGES } from '../src/map/stage';
import type { NavData } from '../src/map/types';
import { shutToTraffic } from '../src/map/peopleStreet';

/** FB-1211-5: every named mission start is on its road, with the traffic, and facing into the map, not its edge. */
describe('mission starts (FB-1211-5)', () => {
  for (const stage of Object.values(STAGES)) {
    const nav = JSON.parse(readFileSync(`public/${stage.mapDir}/nav.json`, 'utf8')) as NavData;
    const B = nav.bounds;
    for (const [mission, spec] of Object.entries(stage.starts)) {
      it(`${stage.id} ${mission} starts on ${spec.road}`, () => {
        const s = startOn(nav, spec);
        expect(s).not.toBeNull();
        expect(s!.road).toBe(spec.road);
        // Somewhere near the place it is named after.
        const from = nav.places.find((p) => p.name === spec.from)!;
        expect(Math.hypot(s!.x - from.x, s!.z - from.z)).toBeLessThan(spec.ahead + 10);
        // At least 80 m of map ahead before the edge.
        const fx = Math.sin(s!.heading);
        const fz = -Math.cos(s!.heading);
        const ax = s!.x + fx * 80;
        const az = s!.z + fz * 80;
        expect(ax > B.minX && ax < B.maxX && az > B.minZ && az < B.maxZ).toBe(true);
        // A one-way street is joined with the traffic.
        const shut = shutToTraffic(nav.roads);
        let onOneWay = false;
        nav.roads.edges.forEach((e, i) => {
          if (e.name !== spec.road || !e.oneway || shut[i]) return;
          for (let k = 0; k + 1 < e.points.length; k++) {
            const [px, pz] = e.points[k]!;
            const [qx, qz] = e.points[k + 1]!;
            const L = Math.hypot(qx - px, qz - pz);
            const t = Math.max(0, Math.min(1, ((s!.x - px) * (qx - px) + (s!.z - pz) * (qz - pz)) / (L * L)));
            if (Math.hypot(px + (qx - px) * t - s!.x, pz + (qz - pz) * t - s!.z) < 0.5) {
              onOneWay = true;
              expect(((qx - px) * fx + (qz - pz) * fz) / L).toBeGreaterThan(0.9);
            }
          }
        });
        if (spec.road === 'Golden Square') expect(onOneWay).toBe(true);
      });
    }
  }
});

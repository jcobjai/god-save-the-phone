import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bodyRect } from '../src/map/fitRect';
import type { NavData } from '../src/map/types';
import { Kit } from '../src/slice/kit';
import { churchFlights } from '../src/map/steps';
import { church } from '../src/slice/landmarks';

// GFX-MAP, step 353: St Paul's was drawn as wide as its two small side rooms all along, 4 m past its own walls on both sides:
// whoever rode beside it was in it, and so were the churchyard's lamps and railings.
const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
// (Step 724: the steps round its portico and up to its door are ground, not wall.)
const onSteps = (x: number, z: number, y: number): boolean => Object.values(churchFlights(r.L, r.W, nav.kerbHeight)).some((f) => f.some((t) => y < t.y + 0.02 && x > t.x0 - 0.02 && x < t.x1 + 0.02 && z > t.z0 - 0.02 && z < t.z1 + 0.02));
const at = (id: string): NonNullable<NavData['landmarks']>[number] => nav.landmarks!.find((l) => l.id === id)!;
const market = at('market');
const r = bodyRect(at('church').ring!, [market.x, market.z]);

describe("St Paul's body", () => {
  it('is its outline without the side rooms, which are told apart', () => {
    expect(r.L).toBeGreaterThan(42);
    expect(r.W).toBeGreaterThan(21);
    expect(r.W).toBeLessThan(22.5);
    expect(r.wings.map((w) => w.side).sort()).toEqual([-1, 1]);
    for (const w of r.wings) {
      expect(w.out).toBeGreaterThan(3.7);
      expect(w.out).toBeLessThan(4.6);
      expect(w.x1 - w.x0).toBeGreaterThan(6);
      expect(w.x1 - w.x0).toBeLessThan(7.6);
      expect(w.x0).toBeLessThan(-r.L / 2 + 4);
    }
  });
  it('is what is built: no wall of it stands outside the outline', () => {
    const k = new Kit();
    church(k, new Map(['lmk:clock', 'lmk:leadSq', 'lmk:leadSqLit'].map((n) => [n, new THREE.MeshBasicMaterial()])), r.L, r.W, r.wings);
    const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
    let rooms = 0;
    for (const l of parts.values())
      for (const g of l) {
        const p = g.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
          if (y > 4 || onSteps(x, z, y) || Math.abs(z) < r.W / 2 + 0.5 || Math.abs(x) > r.L / 2) continue;
          const w = r.wings.find((q) => q.side === Math.sign(z) && x > q.x0 - 0.5 && x < q.x1 + 0.5);
          expect(w, `${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeDefined();
          expect(Math.abs(z)).toBeLessThan(r.W / 2 + w!.out + 0.5);
          rooms++;
        }
      }
    expect(rooms).toBeGreaterThan(20);
  });
});

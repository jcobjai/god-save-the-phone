import * as THREE from 'three';
import { BAKE } from '../src/config';
import { describe, expect, it } from 'vitest';
import { marketLamps } from '../src/map/marketPlan';
import { marketLights } from '../src/map/porticoLights';
import { lightBelow } from '../src/render/Dressing';
import { Kit } from '../src/slice/kit';
import { market } from '../src/slice/hall';

// GFX-MAP, step 204: Covent Garden's market was solid boxes: a black shape for each lodge's window, a plain panel for each
// shop, a brown one for each way in. Something is behind them all now.
describe('the market hall', () => {
  const L = 82;
  const W = 62;
  const k = new Kit();
  k.lean = true;
  market(k, (t) => `sg:${t}`, L, W);
  const names = new Set(k.pack(false).map((p) => p.name));
  const g = k.build(new Map([...names].map((n) => [n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
  g.updateMatrixWorld(true);
  /** What a look from `a` towards `b` meets, in order, with how far off. */
  const look = (a: readonly [number, number, number], b: readonly [number, number, number], only?: readonly string[]): { name: string; far: number }[] => {
    const from = new THREE.Vector3(...a);
    const ray = new THREE.Raycaster(from, new THREE.Vector3(...b).sub(from).normalize());
    return ray.intersectObjects(g.children.filter((o) => !only || only.includes(o.name.slice(6)))).map((h) => ({ name: h.object.name.slice(6), far: h.distance }));
  };
  const walls = (h: { name: string }): boolean => !['glass', 'paneGlass'].includes(h.name);

  it('is open under the portico by all three arches', () => {
    for (const s of [-1, 1])
      for (const z of [-16.4 / 3 - 1, 0.9, 16.4 / 3 + 1]) {
        const first = look([(s * L) / 2 - s * 1.5, 2.5, z], [0, 2.5, z]).find(walls);
        expect(first?.far ?? Infinity, `${s} ${z}`).toBeGreaterThan(12);
      }
  });
  it('has a room behind the glass of every lodge, on both streets', () => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const [x, z] = [sx * (L / 2 - 4.5), sz * (W / 2 - 4.5)];
        for (const [a, wall] of [[[(sx * L) / 2 + sx * 4, 3.55, z + 0.33], L / 2], [[x + 0.33, 3.55, (sz * W) / 2 + sz * 4], W / 2]] as const) {
          const hits = look(a as [number, number, number], a[2] === z + 0.33 ? [0, 3.55, z + 0.33] : [x + 0.33, 3.55, 0]);
          expect(wall).toBeGreaterThan(0);
          expect(hits[0]!.name).toBe('paneGlass');
          expect(hits.find(walls)!.far - 4).toBeGreaterThan(1.2);
        }
      }
  });
  it('has a shop in each bay, with something to sell', () => {
    // Between two columns of the long side, through a light of the window.
    const seen = [];
    for (let x = -L / 2 + 10; x < L / 2 - 10; x += 0.77) {
      const hits = look([x, 1.5, W / 2 + 0.2], [x, 1.5, 0]);
      const i = hits.findIndex((h) => h.name === 'glass');
      if (i === 0 && hits[1]) seen.push(hits[1].name);
    }
    expect(seen.length).toBeGreaterThan(20);
    expect(seen.filter((n) => n === 'shop').length / seen.length).toBeGreaterThan(0.6);
  });
  it('still keeps the rain out of what is behind the ranges', () => {
    // Nothing is seen through the building from one side to the other but by the avenue.
    for (let x = -L / 2 + 1; x < L / 2; x += 2.3) expect(look([x, 3.5, W / 2 + 6], [x, 3.5, 0]).find(walls)!.far).toBeLessThan(6 + 9.2);
  });
  // Step 330: a plain wall with square holes, on a flat beam, on pipes; a pediment as flat as a card.
  it('has an open balustrade along the top, and brackets under its cornice', () => {
    const through = (y: number): number[] => { const l: number[] = []; for (let x = -3.5; x < 3.5; x += 0.09) l.push(look([x, y, W / 2 + 10], [x, y, W / 2 - 4])[0]?.far ?? 99); return l; };
    const open = through(9.45);
    const gaps = open.filter((f) => f > 14).length / open.length;
    expect(gaps).toBeGreaterThan(0.2);
    expect(gaps).toBeLessThan(0.9);
    const under = through(8.15);
    expect(Math.max(...under) - Math.min(...under)).toBeGreaterThan(0.12);
  }, 20000);
  it('has a pediment that stands back under its eaves', () => {
    const eaves = look([L / 2 + 10, 9.0, 5], [0, 9.0, 5])[0]!.far;
    expect(look([L / 2 + 10, 10, 2.5], [0, 10, 2.5])[0]!.far - eaves).toBeGreaterThan(0.4);
  });
  // Step 331: its lamps were lit by night and lit nothing.
  it('has a light for each of its lamps, where the lamp is', () => {
    const ring = [-L / 2, -W / 2, L / 2, -W / 2, L / 2, W / 2, -L / 2, W / 2];
    // (Turned about, as it is built: -x towards the church.)
    const lights = marketLights({ landmarks: [{ id: 'market', x: 0, z: 0, ring }, { id: 'church', x: -90, z: 0 }] } as never);
    expect(lights.filter((l) => l.s === 1).length).toBeGreaterThan(9);
    expect(lights.filter((l) => l.s === 2).length).toBeGreaterThan(20);
    // (The lodges' are on brackets, and drawn with the lanes': step 527.)
    for (const l of lights) {
      if (l.type === 'wall_lamp') continue;
      const lamp = look([l.x + 0.01, l.y! - 1, l.z + 0.01], [l.x + 0.01, l.y! + 1, l.z + 0.01]).find((h) => h.name === 'lamp');
      expect(lamp, `${l.x} ${l.z}`).toBeDefined();
      expect(lightBelow(l.type, l.s, l.x, l.z, 0)!.r).toBeGreaterThan(5);
    }
  });
  // Step 533: either side of the avenue the halls were black by night.
  it('has lamps down the side halls as well', () => {
    const { side } = marketLamps(L, W);
    expect(side.length).toBeGreaterThanOrEqual(12);
    for (const s of [-1, 1]) for (let x = -L / 2 + 14; x < L / 2 - 14; x += 2) expect(Math.min(...side.filter((l) => l.z * s > 0).map((l) => Math.abs(l.x - x)))).toBeLessThan(5.5);
  });
  it('has barrows down the avenue, and the way between them clear', () => {
    const under = (z: number): number => { let n = 0; for (let x = -30; x < 30; x += 0.5) if (look([x, 2.3, z], [x, 0, z], ['shop', 'timber']).length) n++; return n; };
    expect(under(5.5)).toBeGreaterThan(20);
    expect(under(0)).toBe(0);
  }, 20000);
  // Step 730: its shops and barrows stood on the road's level, 14 cm under the ground there: cobbles in every doorway.
  it('has every shop, and every barrow, on the ground and not in it', () => {
    const at = BAKE.kerbHeight;
    // The tiles of a lobby, straight down through the open door's recess, all along one side.
    const floors: number[] = [];
    for (let x = -L / 2 + 14; x < L / 2 - 14; x += 0.5) {
      const down = look([x, 2, W / 2 - 2.95], [x, 0, W / 2 - 2.95], ['mosaic']);
      if (down.length) floors.push(2 - down[0]!.far);
    }
    expect(floors.length).toBeGreaterThan(5);
    for (const y of floors) expect(y).toBeGreaterThan(at);
    for (const p of k.people) expect(p.at.elements[13]!).toBeGreaterThanOrEqual(at - 1e-6);
  });
});

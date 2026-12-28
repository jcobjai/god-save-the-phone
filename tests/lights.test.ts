import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIGHTS, PEDS, SIM, TRAFFIC, TRAFFIC_MODEL } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavData, NavGraph, PavementEdge, RoadEdge } from '../src/map/types';
import { edgeDepth } from '../src/map/edge';
import { shutToTraffic } from '../src/map/peopleStreet';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians, inHurry } from '../src/sim/Pedestrians';
import { Lights } from '../src/sim/lights';
import { Matrix4, Vector3 } from 'three';
import { SignalView } from '../src/render/SignalView';
import type { MovingCoronas } from '../src/render/Effects';
import { Traffic } from '../src/sim/Traffic';

// GFX-MAP, step 217: every traffic signal in London showed red, always, and nobody stopped for one.
const DT = 1 / SIM.hz;
const head = (x: number, z: number, h: number) => ({ type: 'signal', x, z, h });
/** Traffic going east is faced by a signal looking west (heading -90 degrees). */
const EASTBOUND = -Math.PI / 2;
const run = (l: Lights, s: number, each: () => void): void => {
  for (let i = 0; i < s / DT; i++) {
    l.step(DT);
    each();
  }
};

describe('traffic signals', () => {
  it('go round red, red and amber, green, amber, and red again', () => {
    const l = new Lights([head(0, -6.5, EASTBOUND)]);
    const seen: string[] = [];
    run(l, 90, () => {
      if (seen.at(-1) !== l.heads[0]!.state) seen.push(l.heads[0]!.state);
    });
    const order = ['red', 'ready', 'green', 'amber'];
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBe(order[(order.indexOf(seen[i - 1]!) + 1) % 4]);
    expect(new Set(seen).size).toBe(4);
  });
  it('never let two roads that cross go at once, and let both sides of one road go together', () => {
    const l = new Lights([head(-8, -6, EASTBOUND), head(8, 6, Math.PI / 2), head(6, -8, Math.PI), head(-6, 8, 0)]);
    let [ew, ns] = [0, 0];
    run(l, 120, () => {
      const [a, b, c, d] = l.heads.map((h) => h.state);
      expect(a).toBe(b);
      expect(c).toBe(d);
      expect(a === 'red' || c === 'red').toBe(true);
      if (a === 'green') ew++;
      if (c === 'green') ns++;
    });
    expect(ew).toBeGreaterThan(600);
    expect(ns).toBeGreaterThan(600);
  });
  // Step 228: people waited for lights that had nothing to say to them.
  it('show a green man only while their traffic is held, and take it back in time to finish crossing', () => {
    const l = new Lights([head(-8, -6, EASTBOUND), head(6, -8, Math.PI), head(200, -6, EASTBOUND)]);
    const turns = [0, 0, 0];
    const was = [false, false, false];
    const since = [99, 99, 99];
    run(l, 180, () =>
      l.heads.forEach((h, i) => {
        if (h.man) expect(h.state).toBe('red');
        if (h.man && !was[i]) turns[i]!++;
        since[i] = h.man ? 0 : since[i]! + DT;
        if (h.state === 'ready') expect(since[i]).toBeGreaterThan(LIGHTS.man.clear - 0.1);
        was[i] = h.man;
      }));
    for (const n of turns) expect(n).toBeGreaterThan(3);
  });
  it('light the man that goes with it, facing over the road', () => {
    const l = new Lights([head(0, -6.5, EASTBOUND)]);
    const v = new SignalView(l.heads, 0.14);
    const none = { add: () => undefined } as unknown as MovingCoronas;
    const at = new Matrix4();
    const seen = new Set<string>();
    run(l, 60, () => {
      v.update(none, 0, 0);
      // Step 231: WAIT on the button box, while the man is red.
      let waits = 0;
      for (let i = 0; i < v.mesh.count; i++) {
        v.mesh.getMatrixAt(i, at);
        if (at.elements[13]! < 1.6) waits++;
      }
      expect(waits).toBe(l.heads[0]!.man ? 0 : 1);
      const [green, red] = [v.men.green.count, v.men.red.count];
      expect(green + red).toBe(1);
      expect(green === 1).toBe(l.heads[0]!.man);
      seen.add(green ? 'green' : 'red');
      v.men[green ? 'green' : 'red'].getMatrixAt(0, at);
      // The road is south of a post on its north side.
      expect(new Vector3(0, 0, -1).transformDirection(at).z).toBeCloseTo(1, 5);
    });
    expect(seen.size).toBe(2);
  });
  it('are not all in step across the town', () => {
    const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
    const l = new Lights(nav.props);
    expect(l.heads.length).toBe(152);
    l.step(DT);
    const red = l.heads.filter((h) => h.state === 'red').length;
    expect(red).toBeGreaterThan(20);
    expect(red).toBeLessThan(95);
  });
});

describe('a car and a signal', () => {
  const graph: NavGraph<RoadEdge> = { nodes: [[-400, 0], [400, 0]], edges: [{ a: 0, b: 1, points: [[-400, 0], [400, 0]], name: 'r', class: 'primary', width: 12, oneway: false }] };
  const drive = (state: 'red' | 'green', from: number, h = EASTBOUND) => {
    const t = new Traffic(graph, new Rng(2), 1);
    const l = new Lights([head(0, -6.55, h)]);
    t.lights = l;
    Object.assign(t.cars[0]!, { active: true, kind: 'car', edge: 0, dist: 400 + from, dir: 1, speed: TRAFFIC.speed, heading: Math.PI / 2, x: from, z: -TRAFFIC.laneOffset, px: from, pz: -TRAFFIC.laneOffset, pheading: Math.PI / 2 });
    let hard = 0;
    for (let i = 0; i < 10 / DT; i++) {
      l.heads[0]!.state = state;
      const was = t.cars[0]!.speed;
      t.step(DT, { x: 0, z: 90, vx: 0, vz: 0 });
      hard = Math.max(hard, (was - t.cars[0]!.speed) / DT);
    }
    return { car: t.cars[0]!, hard };
  };
  it('stops at the line on red, gently, with its brake lamps on', () => {
    const { car, hard } = drive('red', -50);
    const nose = car.x + TRAFFIC_MODEL.kinds.car.length / 2;
    expect(car.speed).toBeLessThan(0.05);
    expect(nose).toBeLessThan(-LIGHTS.line + 0.1);
    expect(nose).toBeGreaterThan(-LIGHTS.line - 2);
    expect(hard).toBeLessThan(6);
    expect(car.braking).toBe(true);
  });
  it('drives on at green, past one it has already crossed, and past the back of the other side\'s', () => {
    expect(drive('green', -50).car.x).toBeGreaterThan(15);
    expect(drive('red', 1).car.x).toBeGreaterThan(40);
    expect(drive('red', -50, Math.PI / 2).car.x).toBeGreaterThan(15);
  });
});

describe('traffic on the real map', () => {
  it('queues at signals without driving into each other as it turns, and nobody waits for ever', () => {
    const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
    let [inside, longest, moving, of] = [0, 0, 0, 0];
    for (const seed of [3, 4]) {
      const t = new Traffic(nav.roads, new Rng(seed), undefined, nav.bounds, shutToTraffic(nav.roads));
      t.lights = new Lights(nav.props);
      const still = t.cars.map(() => 0);
      const places = nav.places.filter((p) => ['Oxford Circus', 'Great Marlborough Street', 'Seven Dials'].includes(p.name));
      for (let i = 0; i < 60 * 240; i++) {
        t.lights.step(DT);
        // Looked on from the pavement by somebody who gets about.
        const p = places[Math.floor(i / 1800) % places.length]!;
        t.step(DT, { x: p.x + 14, z: p.z + 14, vx: 0, vz: 0 });
        t.cars.forEach((c, a) => {
          if (!c.active) return void (still[a] = 0);
          // (Beyond the barriers nobody sees them.)
          if (edgeDepth(nav.bounds, c.x, c.z) < 0) return;
          of++;
          if (c.speed > 0.1) moving++;
          still[a] = c.speed > 0.1 ? 0 : still[a]! + DT;
          longest = Math.max(longest, still[a]!);
          for (const o of t.cars) {
            if (o === c || !o.active || Math.cos(o.heading - c.heading) < 0.9) continue;
            const [dx, dz] = [o.x - c.x, o.z - c.z];
            const long = (TRAFFIC_MODEL.kinds[c.kind].length + TRAFFIC_MODEL.kinds[o.kind].length) / 2 - 0.3;
            if (Math.hypot(dx, dz) < long && Math.abs(dz * Math.sin(c.heading) + dx * Math.cos(c.heading)) < 1.5) inside++;
          }
        });
      }
    }
    expect(inside / of).toBeLessThan(0.0006);
    expect(longest).toBeLessThan(75);
    expect(moving / of).toBeGreaterThan(0.6);
  }, 30000);
});

// Step 218: and people wait for them.
describe('people at a signalled crossing', () => {
  const world = () => {
    const l = new Lights([head(-2, -6.5, EASTBOUND)]);
    const nodes: [number, number][] = [[0, -60], [0, -7], [0, 7], [0, 60]];
    const line = (a: number, b: number, kind: string) => ({ a, b, points: [nodes[a]!, nodes[b]!], kind }) as PavementEdge;
    const p = new Pedestrians(new PavementPaths({ nodes, edges: [line(0, 1, 'sidewalk'), line(1, 2, 'crossing'), line(2, 3, 'sidewalk')] } as NavGraph<PavementEdge>, PEDS.sampleSpacing, PEDS.cellSize), new Rng(4), 0.14, 40);
    p.lights = l;
    return { l, p };
  };
  it('is one the traffic it stops would drive over, and near it', () => {
    const { l } = world();
    expect(l.over([0, -7], [0, 7])).toEqual([0]);
    expect(l.over([-7, -8], [7, -8])).toEqual([]);
    expect(l.over([60, -7], [60, 7])).toEqual([]);
  });
  it('they stand at the kerb while traffic may go, most of them, and are over before it may again', () => {
    const { l, p } = world();
    let [stood, stepped, late] = [0, 0, 0];
    const was = p.peds.map(() => -1);
    for (let i = 0; i < 60 * 480; i++) {
      l.step(DT);
      p.step(DT, { x: 40, z: 0, vx: 0, vz: 0 });
      p.peds.forEach((q, k) => {
        if (!q.active) return void (was[k] = -1);
        if (q.waitFor >= 0) {
          if (q.speed < 0.05) stood++;
          expect(Math.abs(q.z)).toBeGreaterThan(5);
        }
        if (q.edge === 1 && was[k] !== 1 && was[k] !== -1 && !inHurry(q.look)) {
          stepped++;
          // Step 231: by the man, not only by the traffic's light.
          if (!l.heads[0]!.man) late++;
        }
        was[k] = q.edge;
      });
    }
    expect(stood).toBeGreaterThan(500);
    expect(stepped).toBeGreaterThan(8);
    expect(late).toBe(0);
  });
  it('and they run from trouble whatever it shows', () => {
    const { l, p } = world();
    for (let i = 0; i < 60 * 90; i++) {
      l.step(DT);
      p.step(DT, { x: 40, z: 0, vx: 0, vz: 0 });
      const k = p.peds.findIndex((q) => q.active && q.waitFor >= 0);
      if (k < 0) continue;
      p.spook(k, 40, 0);
      p.step(DT, { x: 40, z: 0, vx: 0, vz: 0 });
      expect(p.peds[k]!.waitFor).toBe(-1);
      return;
    }
    expect.unreachable();
  });
});

// Step 219: a vehicle drove on through anybody crossing the road.
describe('a car and somebody in the road', () => {
  const graph: NavGraph<RoadEdge> = { nodes: [[-400, 0], [400, 0]], edges: [{ a: 0, b: 1, points: [[-400, 0], [400, 0]], name: 'r', class: 'primary', width: 12, oneway: false }] };
  const L = TRAFFIC.laneOffset;
  /** Over the road from the left kerb at `speed`, from `z`. */
  const drive = (z: number, speed: number, y = 0, seconds = 12) => {
    const t = new Traffic(graph, new Rng(2), 1);
    const p = { active: true, x: 0, z, y, heading: Math.PI, speed };
    t.people = [p];
    const c = t.cars[0]!;
    Object.assign(c, { active: true, kind: 'car', edge: 0, dist: 350, dir: 1, speed: TRAFFIC.speed, heading: Math.PI / 2, x: -50, z: -L, px: -50, pz: -L, pheading: Math.PI / 2 });
    let [near, slowest, hard] = [99, 99, 0];
    for (let i = 0; i < seconds / DT; i++) {
      p.z += speed * DT;
      const was = c.speed;
      t.step(DT, { x: 0, z: 90, vx: 0, vz: 0 });
      hard = Math.max(hard, (was - c.speed) / DT);
      slowest = Math.min(slowest, c.speed);
      if (Math.abs(p.z - c.z) < TRAFFIC_MODEL.kinds.car.width / 2 + 0.2) near = Math.min(near, Math.abs(c.x) - TRAFFIC_MODEL.kinds.car.length / 2);
    }
    return { c, near, slowest, hard };
  };
  it('lets them over, slowing gently, and drives on', () => {
    // In front of it as it gets there.
    const { c, near, hard } = drive(-L - 7.4, 1.3);
    expect(near).toBeGreaterThan(0.5);
    expect(hard).toBeLessThan(6);
    expect(c.x).toBeGreaterThan(8);
  });
  it('pays no heed to somebody on the pavement beside it', () => {
    expect(drive(-L - 1.4, 0, 0.14).slowest).toBeGreaterThan(TRAFFIC.speed - 0.5);
  });
  it('stops for one who stands in its way, but not for ever', () => {
    const { slowest, near } = drive(-L, 0, 0, 10);
    expect(slowest).toBeLessThan(0.05);
    expect(near).toBeGreaterThan(0.5);
    expect(drive(-L, 0, 0, 40).c.x).toBeGreaterThan(10);
  });
});

import { describe, expect, it } from 'vitest';
import { CARRY, STUNTS, TRAFFIC_MODEL } from '../src/config';
import { Rng } from '../src/core/rng';
import type { GameEvent } from '../src/sim/events';
import { Impacts } from '../src/sim/impacts';
import { gather, scatter } from '../src/sim/loose';
import { DT, NAV, makeGame } from './harness';

const phone = (value: number) => ({ tier: 'standard' as const, value });
type Rig = ReturnType<typeof makeGame>;

function withBag(n: number): Rig {
  const rig = makeGame(() => true);
  rig.g.score.bag.push(...Array.from({ length: n }, (_, i) => phone(100 + i)));
  rig.g.score.phonesHeld = n;
  return rig;
}
/** The tick on which the bike says the rider came off. */
function fall({ g, bike }: Rig): GameEvent[] {
  bike.motion.stunt.note = { what: 'fell', from: 'air' };
  g.step(DT, false, false);
  bike.motion.stunt.note = null;
  return [...g.events];
}

describe('falling off a stunt', () => {
  it('puts half the bag on the road, rounded up, and hurts nobody', () => {
    for (const [n, out] of [[0, 0], [1, 1], [2, 1], [5, 3]] as const) {
      const rig = withBag(n);
      const before = rig.g.condition.value;
      const e = fall(rig).find((x) => x.type === 'fell');
      expect(e, `${n}`).toMatchObject({ phones: out });
      expect(rig.g.score.phonesHeld).toBe(n - out);
      expect(rig.g.score.bag).toHaveLength(n - out);
      expect(rig.g.loose).toHaveLength(out);
      expect(rig.g.condition.value).toBe(before);
      expect(rig.g.score.combo).toBe(0);
      expect(rig.bike.motion.stun).toBeGreaterThan(CARRY.knockTime - 2 * DT);
    }
  });

  it('they lie within reach of the bike: near, and with nothing in between', () => {
    // A wall all along x = 1.
    const clear = (ax: number, _az: number, bx: number): boolean => bx < 1 && ax < 1;
    for (const p of scatter(Array.from({ length: 200 }, () => phone(1)), 0, 0, new Rng(5), clear)) {
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(STUNTS.spill.far);
      expect(p.x).toBeLessThan(1);
    }
    // Walled in on all sides: at the rider's feet.
    expect(scatter([phone(1)], 3, 4, new Rng(5), () => false)[0]).toMatchObject({ x: 3, z: 4 });
  });

  it('ridden over, they go back in the bag for what they were worth, and are not counted as taken again', () => {
    const rig = withBag(4);
    const taken = rig.g.score.phonesSnatched;
    const total = rig.g.score.bag.reduce((s, p) => s + p.value, 0);
    fall(rig);
    rig.run(STUNTS.spill.wait);
    rig.bike.motion.stun = 0;
    const events: GameEvent[] = [];
    while (rig.g.loose.length > 0) {
      rig.bike.to(rig.g.loose[0]!.x, rig.g.loose[0]!.z);
      rig.g.step(DT, false, false);
      events.push(...rig.g.events);
    }
    expect(events.filter((e) => e.type === 'gathered').reduce((s, e) => s + (e.type === 'gathered' ? e.phones : 0), 0)).toBe(2);
    expect(rig.g.score.phonesHeld).toBe(4);
    expect(rig.g.score.bag.reduce((s, p) => s + p.value, 0)).toBe(total);
    expect(rig.g.score.phonesSnatched).toBe(taken);
  });

  it('left there, they are gone after twenty seconds', () => {
    const list = scatter([phone(1), phone(2)], 0, 0, new Rng(1), () => true);
    let gone = 0;
    let t = 0;
    while (list.length > 0) {
      gone += gather(list, DT, 500, 500, true).gone;
      t += DT;
    }
    expect(gone).toBe(2);
    expect(t).toBeCloseTo(STUNTS.spill.lies, 1);
  });

  it('nobody picks up from the floor, and a new programme sweeps the road', () => {
    const list = scatter([phone(1)], 0, 0, new Rng(1), () => false);
    for (let i = 0; i < 180; i++) expect(gather(list, DT, 0, 0, false).got).toEqual([]);
    expect(gather(list, DT, 0, 0, true).got).toHaveLength(1);
    const rig = withBag(4);
    fall(rig);
    rig.g.reset();
    expect(rig.g.loose).toEqual([]);
  });

  it('is told of the rest', () => {
    const rig = withBag(0);
    rig.bike.motion.stunt.note = { what: 'landed', trick: 'backflip', turns: 2 };
    rig.g.step(DT, false, false);
    expect(rig.g.events).toContainEqual({ type: 'landed', trick: 'backflip', turns: 2 });
  });
});

describe('phones on one wheel', () => {
  /** What the nearest phone goes for with the bike in this state, or null. */
  const take = (set: (b: Rig['bike']) => void): number | null => {
    const { g, bike, run } = makeGame(() => true, -440, -135);
    run(1);
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone')!;
    p.tier = 'standard';
    bike.to(p.x + 0.9, p.z);
    set(bike);
    g.step(DT, true, false);
    const e = g.events.find((x) => x.type === 'snatch');
    return e?.type === 'snatch' ? e.gain : null;
  };
  it('are worth more, up to double; and nobody takes one upside down', () => {
    const plain = take(() => undefined)!;
    expect(plain).toBeGreaterThan(0);
    expect(take((b) => Object.assign(b.motion.stunt, { mode: 'wheelie', time: 60 }))).toBe(plain * 2);
    expect(take((b) => Object.assign(b.motion.stunt, { mode: 'air', air: 1, axis: 'flip', turned: Math.PI }))).toBeNull();
    const { g, bike, run } = makeGame(() => true, -440, -135);
    run(1);
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone')!;
    bike.to(p.x + 0.9, p.z);
    g.step(DT, false, false);
    expect(g.canSnatchNow).toBe(true);
    Object.assign(bike.motion.stunt, { mode: 'air', air: 1, axis: 'flip', turned: Math.PI });
    expect(g.canSnatchNow).toBe(false);
  });
});

describe('over the top', () => {
  /** Ride into something with the wheels this high. */
  const at = (air: number, put: (r: Rig) => void): Rig => {
    const rig = makeGame(() => true);
    rig.run(0.5);
    rig.bike.motion.vz = -9;
    rig.bike.motion.stunt.air = air;
    put(rig);
    rig.g.step(DT, false, false);
    return rig;
  };
  it('of a car, but not into the side of one, nor of a bus', () => {
    const beside = (kind: 'car' | 'bus') => ({ g, bike }: Rig): void => {
      const c = g.traffic.cars.find((q) => q.active)!;
      for (const q of g.traffic.cars) if (q !== c) q.active = false;
      c.kind = kind;
      c.touching = false;
      bike.to(c.x, c.z);
    };
    const roof = TRAFFIC_MODEL.kinds.car.height;
    expect(at(roof, beside('car')).g.traffic.crashes).toHaveLength(0);
    expect(at(roof, beside('car')).g.traffic.contact).toBeNull();
    expect(at(roof - 0.4, beside('car')).g.traffic.crashes).toHaveLength(1);
    expect(at(roof, beside('bus')).g.traffic.crashes).toHaveLength(1);
  });

  it('of people, who are knocked down only from below', () => {
    const under = ({ g, bike }: Rig): void => {
      const p = g.peds.peds.find((q) => q.active && q.state === 'walk')!;
      bike.to(p.x, p.z);
    };
    expect(at(0, under).g.peds.hits.length).toBeGreaterThan(0);
    expect(at(STUNTS.over.people + 0.1, under).g.peds.hits).toHaveLength(0);
  });

  it('of a bin', () => {
    const hits = (air: number): number => {
      const i = new Impacts({ props: [{ type: 'bin', x: 0, z: 0 }] }, []);
      i.step(DT, { x: 0, y: 0, z: 0, speed: 9, lost: 0, edge: 0, shops: false, air });
      return i.out.length;
    };
    expect([hits(0), hits(0.7)]).toEqual([1, 0]);
  });
});


describe('what the review found', () => {
  it('a fall indoors spills nothing, and nothing is picked up from the air', () => {
    const rig = withBag(4);
    const [from, to] = NAV.venues!.filter((v) => v.kind === 'arcade');
    rig.g.passage = { from: from!, to: to!, left: 2, speed: 5 };
    expect(fall(rig).some((e) => e.type === 'fell')).toBe(false);
    expect(rig.g.loose).toEqual([]);
    expect(rig.g.score.phonesHeld).toBe(4);
    const other = withBag(4);
    fall(other);
    other.run(STUNTS.spill.wait);
    other.bike.motion.stun = 0;
    other.bike.motion.stunt.air = 1;
    other.bike.to(other.g.loose[0]!.x, other.g.loose[0]!.z);
    other.g.step(DT, false, false);
    expect(other.g.loose).toHaveLength(2);
  });

  it('a landed turn pays on the next phone and no other', () => {
    const { g, bike, run } = makeGame(() => true, -440, -135);
    run(1);
    const p = g.peds.peds.find((q) => q.active && q.state === 'using_phone')!;
    bike.to(p.x + 0.9, p.z);
    bike.motion.stunt.style = 4;
    g.step(DT, true, false);
    expect(g.events.some((e) => e.type === 'snatch')).toBe(true);
    expect(bike.motion.stunt.style).toBe(0);
  });

  it('nobody running catches a rider overhead', () => {
    const caught = (air: number): number => {
      const { g, bike, run } = makeGame(() => true);
      run(0.5);
      const p = g.peds.peds.find((q) => q.active && q.state === 'walk')!;
      Object.assign(p, { state: 'chase', react: 'chaser', timer: 1 });
      bike.to(p.x + 0.3, p.z);
      bike.motion.stunt.air = air;
      g.step(DT, false, false);
      return p.state === 'chase' ? 0 : 1;
    };
    expect([caught(0), caught(1.5)]).toEqual([1, 0]);
  });
});

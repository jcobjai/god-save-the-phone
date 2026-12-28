import { describe, expect, it } from 'vitest';
import { BUYERS, COURIER, INTERACT, SHOPS } from '../src/config';
import { Rng } from '../src/core/rng';
import { STAGE } from '../src/map/stage';
import { registerSnatch } from '../src/sim/score';
import { pickBuyer } from '../src/sim/shop';
import { DT, NAV, makeGame } from './harness';

describe('the courier mate', () => {
  it('has a loop of four to six points, taken from the stage', () => {
    expect(COURIER.loop).toBe(STAGE.courierLoop);
    expect(COURIER.loop.length).toBeGreaterThanOrEqual(4);
    expect(COURIER.loop.length).toBeLessThanOrEqual(6);
    expect(COURIER.speed).toBe(4.5);
    expect(COURIER.radius).toBe(3);
    expect(COURIER.hold).toBe(0.8);
  });

  it('gives up on a leg it cannot finish after the route timer, and takes the next', () => {
    const { g } = makeGame();
    const c = g.courier as unknown as { leg: number; routeTimer: number; step(dt: number): void };
    expect(COURIER.routeTimer).toBe(90);
    const leg = c.leg;
    c.routeTimer = DT / 2;
    c.step(DT);
    expect(c.leg).toBe((leg + 1) % COURIER.loop.length);
    expect(c.routeTimer).toBe(COURIER.routeTimer);
  });

  it('is one stash of kind courier, whose point follows the courier', () => {
    const { g } = makeGame();
    const list = g.stashes.filter((s) => s.kind === 'courier');
    expect(list).toHaveLength(1);
    const i = g.stashes.indexOf(list[0]!);
    for (let k = 0; k < 600; k++) g.courier.step(DT);
    expect(g.stashes[i]!.x).toBe(g.courier.x);
    expect(g.stashes[i]!.z).toBe(g.courier.z);
  });

  it('rides round its loop at its own speed, visiting every point', () => {
    const { g } = makeGame();
    const c = g.courier;
    const start = { x: c.x, z: c.z };
    const seen = COURIER.loop.map(() => Infinity);
    let travelled = 0;
    let px = c.x;
    let pz = c.z;
    let maxStep = 0;
    for (let k = 0; k < 60 * 1500; k++) {
      c.step(DT);
      const d = Math.hypot(c.x - px, c.z - pz);
      travelled += d;
      maxStep = Math.max(maxStep, d / DT);
      px = c.x;
      pz = c.z;
      COURIER.loop.forEach(([x, z], j) => (seen[j] = Math.min(seen[j]!, Math.hypot(c.x - x, c.z - z))));
    }
    expect(travelled).toBeGreaterThan(1000);
    expect(start.x).not.toBe(c.x);
    seen.forEach((d, j) => expect(d, `point ${j}`).toBeLessThan(30));
    // Its own pace on the whole (the lane settles at corners), and never a jump of a metre.
    expect(travelled / 1500).toBeGreaterThan(COURIER.speed * 0.9);
    expect(travelled / 1500).toBeLessThan(COURIER.speed * 1.1);
    expect(maxStep * DT).toBeLessThan(1);
  });

  it('is never closed: stashing with it leaves it open, with no stocktake and no watch', () => {
    const m = makeGame();
    const { g, bike } = m;
    const i = g.stashes.findIndex((s) => s.kind === 'courier');
    registerSnatch(g.score, 0, 0);
    registerSnatch(g.score, 0, 0);
    g.wanted.seen = false;
    g.wanted.stars = 3;
    bike.to(g.courier.x, g.courier.z);
    bike.motion.vz = -COURIER.speed;
    for (let k = 0; k < 120; k++) {
      bike.to(g.courier.x, g.courier.z);
      g.step(DT, false, true);
    }
    expect(g.score.phonesHeld).toBe(0);
    expect(g.profile.cash).toBeGreaterThan(0);
    expect(g.flow.closedUntil[i]).toBe(0);
    expect(g.flow.sweptUntil[i]).toBe(0);
    expect(g.flow.last).toBe(-1);
  });

  it('takes a bag from a rider alongside at 5 m/s, but not above its limit, and nothing else is loosened', () => {
    const m = makeGame();
    const { g, bike } = m;
    registerSnatch(g.score, 0, 0);
    g.wanted.seen = false;
    bike.to(g.courier.x, g.courier.z);
    bike.motion.vz = -5;
    g.step(DT, false, false);
    expect(g.interaction.offer?.label).toMatch(/^STASH 1 PHONE: /);
    expect(g.interaction.offer?.blocked).toBeUndefined();
    bike.motion.vz = -(COURIER.speed + 1.5 + 0.5);
    g.step(DT, false, false);
    expect(g.interaction.offer?.label ?? '').not.toMatch(/^STASH/);
    // A fixed stash at 5 m/s is still out of reach of the use key.
    const bin = g.stashes.find((s) => s.kind === 'bin')!;
    bike.to(bin.x, bin.z);
    bike.motion.vz = -5;
    expect(5).toBeGreaterThan(INTERACT.maxSpeed);
    g.step(DT, false, false);
    expect(g.interaction.offer?.label ?? '').not.toMatch(/^STASH/);
  });

  it('is out of reach beyond its radius', () => {
    const { g, bike } = makeGame();
    registerSnatch(g.score, 0, 0);
    g.wanted.seen = false;
    bike.to(g.courier.x + COURIER.radius + 1, g.courier.z);
    bike.motion.vz = -3;
    g.step(DT, false, false);
    expect(g.interaction.offer?.label ?? '').not.toMatch(/MATE/);
  });
});

describe('buyers who pay well', () => {
  const fences = NAV.venues.filter((v) => v.kind === 'candy' || v.kind === 'repair').map((v) => v.id);

  it('rotates among fences, never the same twice running', () => {
    expect(fences.length).toBeGreaterThan(2);
    const rng = new Rng(7);
    let now = fences[0]!;
    const seen = new Set<number>();
    for (let k = 0; k < 400; k++) {
      const next = pickBuyer(rng, fences, now);
      expect(next).not.toBe(now);
      expect(fences).toContain(next);
      seen.add(next);
      now = next;
    }
    expect(seen.size).toBe(fences.length);
  });

  it('starts with one fence paying well and changes it every five minutes, with an event', () => {
    expect(BUYERS.every).toBe(300);
    expect(BUYERS.bonus).toBe(1.5);
    const { g, run } = makeGame();
    const first = g.favoured;
    expect(fences).toContain(first);
    expect(g.favouredVenue()?.id).toBe(first);
    expect(run(BUYERS.every - 5).filter((e) => e.type === 'buyer_changed')).toHaveLength(0);
    expect(g.favoured).toBe(first);
    const ev = run(10).filter((e) => e.type === 'buyer_changed');
    expect(ev).toHaveLength(1);
    expect(g.favoured).not.toBe(first);
    expect(ev[0]).toEqual({ type: 'buyer_changed', venue: g.favoured });
  }, 120_000);

  it('the favoured fence pays 1.5 times the usual for every tier, and others pay as now', () => {
    const { g } = makeGame();
    const venues = NAV.venues.filter((v) => v.kind === 'candy' || v.kind === 'repair');
    const good = venues.find((v) => v.id === g.favoured)!;
    const plain = venues.find((v) => v.id !== g.favoured && v.kind === good.kind)!;
    const take = (venue: typeof good): { paid: number; usual: number } => {
      for (const t of ['battered', 'standard', 'flagship'] as const) registerSnatch(g.score, 0, 0, t);
      const usual = g.score.bag.reduce((n, p) => n + Math.round(p.value * SHOPS.fences[venue.kind as 'candy' | 'repair'][p.tier]), 0);
      const before = g.profile.cash;
      expect(g.sell(venue.kind, venue.name, venue.id)).toBe('ok');
      return { paid: g.profile.cash - before, usual };
    };
    const a = take(plain);
    const b = take(good);
    // The same three phones, apart from the multiplier (the haul bonus is the same both times).
    const ra = a.paid / a.usual;
    const rb = b.paid / b.usual;
    expect(rb / ra).toBeGreaterThan(1.45);
    expect(rb / ra).toBeLessThan(1.55);
  });
});

describe('the stash count', () => {
  it('holds the courier among the others: 58 stashes on the one map (40 when it was Soho alone)', () => {
    const { g } = makeGame();
    expect(g.stashes).toHaveLength(58);
  });
});

describe('the buyer stream', () => {
  it('is not reseeded by a new ride, and is the same for a given seed and game', () => {
    const a = makeGame();
    const b = makeGame();
    expect(b.g.favoured).toBe(a.g.favoured);
    const seq = (g: typeof a.g): number[] => {
      const out: number[] = [];
      for (let k = 0; k < 6; k++) { g.reset(); out.push(g.favoured); }
      return out;
    };
    const s1 = seq(a.g);
    expect(seq(b.g)).toEqual(s1);
    expect(new Set(s1).size).toBeGreaterThan(1);
  });
});

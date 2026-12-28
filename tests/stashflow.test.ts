import { describe, expect, it } from 'vitest';
import { STASH, STASH_FLOW, TUBE } from '../src/config';
import { registerSnatch } from '../src/sim/score';
import { compass, createFlow, isOpen, isSwept, nearestOpen, useStashAt } from '../src/sim/stashState';
import { NAV, makeGame } from './harness';

/** Stashes placed before phone boxes, lockers and café doors (the Soho stage). */
const OLD_COUNT = 16;

describe('stash state', () => {
  it('using a stash closes it for the stocktake: shut at 239 s, open at 241 s', () => {
    const f = createFlow(3);
    useStashAt(f, 1, 100, 0);
    expect(isOpen(f, 1, 100 + STASH_FLOW.closed - 1)).toBe(false);
    expect(isOpen(f, 1, 100 + STASH_FLOW.closed + 1)).toBe(true);
    expect(isOpen(f, 0, 100)).toBe(true);
    expect(f.last).toBe(1);
  });
  it('at three stars a used stash is shut until 240 s, watched from 240 to 360 s, and using it then adds the heat', () => {
    const f = createFlow(2);
    expect(useStashAt(f, 1, 0, STASH_FLOW.sweepStars).heat).toBe(0);
    expect(isOpen(f, 1, 239)).toBe(false);
    expect(isSwept(f, 1, 239)).toBe(false);
    expect(isSwept(f, 1, 241)).toBe(true);
    expect(isSwept(f, 1, 359)).toBe(true);
    expect(isSwept(f, 1, 361)).toBe(false);
    expect(useStashAt(f, 1, 300, 0).heat).toBe(STASH_FLOW.sweptHeat);
    expect(useStashAt(f, 1, 700, 0).heat).toBe(0);
  });
  it('below three stars there is no watch', () => {
    const f = createFlow(1);
    useStashAt(f, 0, 0, STASH_FLOW.sweepStars - 1);
    for (const t of [10, 250, 300, 400]) expect(isSwept(f, 0, t)).toBe(false);
  });
  it('using a second stash at three stars or more clears the first one\'s watch', () => {
    const f = createFlow(2);
    useStashAt(f, 0, 0, STASH_FLOW.sweepStars);
    useStashAt(f, 1, 10, STASH_FLOW.sweepStars);
    expect(isSwept(f, 0, 300)).toBe(false);
    expect(isSwept(f, 1, 300)).toBe(true);
    // Even a second use below three stars clears it: only the last one used is looked at.
    useStashAt(f, 0, 20, 0);
    expect(isSwept(f, 1, 300)).toBe(false);
  });
  it('nearestOpen skips shut stashes and repair back rooms, and says -1 when none is left', () => {
    const list = [
      { kind: 'bin', name: 'A', x: 0, z: 0 },
      { kind: 'repair', name: 'B', x: 1, z: 0 },
      { kind: 'bin', name: 'C', x: 50, z: 0 },
    ] as const;
    const f = createFlow(3);
    expect(nearestOpen(f, list, 0, 0, 0)).toBe(0);
    useStashAt(f, 0, 0, 0);
    expect(nearestOpen(f, list, 0, 0, 1)).toBe(2);
    useStashAt(f, 2, 1, 0);
    expect(nearestOpen(f, list, 0, 0, 2)).toBe(-1);
    expect(nearestOpen(f, list, 0, 0, STASH_FLOW.closed + 5)).toBe(0);
  });
  it('compass: north is -z', () => {
    expect(compass(0, -10)).toBe('NORTH');
    expect(compass(10, 0)).toBe('EAST');
    expect(compass(0, 10)).toBe('SOUTH');
    expect(compass(-10, 0)).toBe('WEST');
  });
});

describe('placement', () => {
  it('adds phone boxes, lockers and café doors to what there was, all inside the bounds', () => {
    const { g } = makeGame();
    for (const kind of ['bin', 'kebab', 'bush', 'repair', 'phonebox', 'locker', 'cafe']) expect(g.stashes.some((s) => s.kind === kind), kind).toBe(true);
    expect(g.stashes.length).toBeGreaterThan(OLD_COUNT);
    const b = NAV.bounds;
    for (const s of g.stashes) expect(s.x > b.minX && s.x < b.maxX && s.z > b.minZ && s.z < b.maxZ, s.name).toBe(true);
    expect(g.stashes.filter((s) => s.kind === 'cafe')).toHaveLength(NAV.venues.filter((v) => v.kind === 'cafe').length);
  });
  it('phone boxes are at least 150 m apart', () => {
    const { g } = makeGame();
    const boxes = g.stashes.filter((s) => s.kind === 'phonebox');
    expect(boxes.length).toBeGreaterThan(3);
    for (const a of boxes) for (const c of boxes) if (a !== c) expect(Math.hypot(a.x - c.x, a.z - c.z)).toBeGreaterThanOrEqual(STASH_FLOW.phoneboxSpacing);
  });
  it('lockers leave the stairs their own prompt', () => {
    const { g } = makeGame();
    for (const l of g.stashes.filter((s) => s.kind === 'locker')) for (const d of g.tube) expect(Math.hypot(l.x - d.x, l.z - d.z)).toBeGreaterThanOrEqual(TUBE.radius + STASH.lockerStairsMargin);
  });
});

describe('stashes in play', () => {
  function withBag(m: ReturnType<typeof makeGame>, n = 2): void {
    for (let i = 0; i < n; i++) registerSnatch(m.g.score, 0, 0);
  }
  function stashUp(m: ReturnType<typeof makeGame>, i: number): void {
    const s = m.g.stashes[i]!;
    m.bike.to(s.x, s.z);
    m.g.wanted.seen = false;
    m.g.heli.sees = false;
    m.run(STASH.hold[s.kind] + 0.3, true);
  }

  it('a stash that has just been used is closed, with the stocktake notice, until the time is up', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'kebab');
    withBag(m);
    stashUp(m, i);
    expect(m.g.score.phonesHeld).toBe(0);
    withBag(m);
    m.bike.to(m.g.stashes[i]!.x, m.g.stashes[i]!.z);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.blocked).toMatch(/^CLOSED FOR STOCKTAKE\. NEAREST OPEN: /);
    // 239 s after use: still shut. 241 s: open.
    m.g.stashClock = m.g.flow.closedUntil[i]! - 1;
    m.run(0.1, false);
    expect(m.g.interaction.offer?.blocked).toBeDefined();
    m.g.stashClock = m.g.flow.closedUntil[i]! + 1;
    m.run(0.1, false);
    expect(m.g.interaction.offer?.blocked).toBeUndefined();
  });

  it('the pointer and the radar give the nearest open stash, not the shut one underfoot', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'kebab');
    withBag(m);
    stashUp(m, i);
    withBag(m);
    m.bike.to(m.g.stashes[i]!.x, m.g.stashes[i]!.z);
    m.run(0.1, false);
    const n = m.g.nearestStash();
    expect(n).not.toBeNull();
    expect(m.g.stashes.indexOf(n!)).not.toBe(i);
    expect(m.g.stashRadar.nearest).toBe(m.g.stashes.indexOf(n!));
  });

  it('with every stash shut the pointer goes and the prompt says so', () => {
    const m = makeGame();
    withBag(m);
    const i = m.g.stashes.findIndex((s) => s.kind === 'bin');
    for (let k = 0; k < m.g.stashes.length; k++) useStashAt(m.g.flow, k, m.g.stashClock, 0);
    m.bike.to(m.g.stashes[i]!.x, m.g.stashes[i]!.z);
    m.run(0.1, false);
    expect(m.g.nearestStash()).toBeNull();
    expect(m.g.interaction.offer?.blocked).toBe('EVERY STASH IS CLOSED FOR STOCKTAKE');
  });

  it('a stash used at three stars is watched afterwards, and using it again adds heat', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'bush');
    withBag(m);
    m.g.wanted.stars = STASH_FLOW.sweepStars;
    m.g.wanted.heat = 80;
    stashUp(m, i);
    expect(isSwept(m.g.flow, i, m.g.stashClock)).toBe(false);
    expect(m.g.flow.last).toBe(i);
    // The stocktake is over and the watch has begun: open, allowed, labelled.
    m.g.stashClock = m.g.flow.closedUntil[i]! + 1;
    withBag(m);
    m.g.wanted.stars = 1;
    m.g.wanted.heat = 20;
    m.bike.to(m.g.stashes[i]!.x, m.g.stashes[i]!.z);
    m.run(0.1, false);
    const offer = m.g.interaction.offer;
    expect(offer?.label).toMatch(/\(WATCHED\)$/);
    expect(offer?.blocked).toBeUndefined();
    const before = m.g.wanted.heat;
    m.run(STASH.hold.bush + 0.3, true);
    expect(m.g.wanted.heat).toBeGreaterThan(before + STASH_FLOW.sweptHeat * 0.6) // decay runs while the bag is put away;
  });

  it('the watch shows only while there are stars: at no stars, nothing costs heat and nothing says so', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'bush');
    withBag(m);
    m.g.wanted.stars = STASH_FLOW.sweepStars;
    m.g.wanted.heat = 80;
    stashUp(m, i);
    m.g.stashClock = m.g.flow.closedUntil[i]! + 1;
    expect(isSwept(m.g.flow, i, m.g.stashClock)).toBe(true);
    withBag(m);
    m.g.wanted.stars = 0;
    m.g.wanted.heat = 0;
    m.bike.to(m.g.stashes[i]!.x, m.g.stashes[i]!.z);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label).not.toMatch(/WATCHED/);
    expect(m.g.stashRadar.stars).toBe(0);
    m.g.wanted.stars = 1;
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label).toMatch(/\(WATCHED\)$/);
    expect(m.g.stashRadar.stars).toBe(1);
  });

  it('stashes that share a name close one at a time', () => {
    const m = makeGame();
    const bins = m.g.stashes.map((s, k) => [s, k] as const).filter(([s]) => s.name === 'A CERTAIN BIN');
    expect(bins.length).toBeGreaterThan(1);
    withBag(m);
    stashUp(m, bins[0]![1]);
    expect(isOpen(m.g.flow, bins[0]![1], m.g.stashClock)).toBe(false);
    expect(isOpen(m.g.flow, bins[1]![1], m.g.stashClock)).toBe(true);
  });

  it('a café is a stash while the bag is full, and a counter once it is empty', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'cafe');
    const s = m.g.stashes[i]!;
    m.bike.to(s.x, s.z);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label ?? '').not.toMatch(/^STASH/);
    withBag(m);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label).toMatch(/^STASH 2 PHONES/);
  });

  it('a shut café stash does not hide the food offer, and an open one still wins', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'cafe');
    const s = m.g.stashes[i]!;
    withBag(m);
    m.g.condition.value = 10;
    m.g.profile.cash = 500;
    m.g.wanted.seen = false;
    m.g.heli.sees = false;
    m.bike.to(s.x, s.z);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label).toMatch(/^STASH/);
    useStashAt(m.g.flow, i, m.g.stashClock, 0);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label).toMatch(/^EAT AT/);
    expect(m.g.interaction.offer?.blocked).toBeUndefined();
    // Open again, but the spotlight is on: still the counter, not the blocked stash.
    m.g.flow.closedUntil[i] = 0;
    m.g.heli.sees = true;
    m.g.heli.active = true;
    m.g.heli.x = m.g.heli.spotX = s.x;
    m.g.heli.z = m.g.heli.spotZ = s.z;
    m.g.wanted.stars = 5;
    m.g.wanted.heat = 190;
    m.run(0.1, false);
    // The kitchen will not serve at five stars either, so the stash's own reason is shown.
    expect(m.g.interaction.offer?.label).toMatch(/^STASH/);
    expect(m.g.interaction.offer?.blocked).toBe('NOT IN THE SPOTLIGHT');
  });

  it('a café with its stash shut and its kitchen refusing shows the stocktake notice, not the kitchen', () => {
    const m = makeGame();
    const i = m.g.stashes.findIndex((s) => s.kind === 'cafe');
    const s = m.g.stashes[i]!;
    withBag(m);
    m.g.wanted.seen = false;
    m.g.heli.sees = false;
    m.g.wanted.stars = 3;
    useStashAt(m.g.flow, i, m.g.stashClock, 0);
    m.bike.to(s.x, s.z);
    m.run(0.1, false);
    expect(m.g.interaction.offer?.label).toMatch(/^STASH/);
    expect(m.g.interaction.offer?.blocked).toMatch(/^CLOSED FOR STOCKTAKE/);
  });
});

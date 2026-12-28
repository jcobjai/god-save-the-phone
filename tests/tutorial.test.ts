import { describe, expect, it } from 'vitest';
import { TUTORIAL } from '../src/config';
import type { GameEvent } from '../src/sim/events';
import { MISSIONS, PROGRAMMES, missionDef, startMission } from '../src/sim/missions';
import { PARTS, type PartFacts, type PartId, begin, newTutorial, partOf, skipPart, tickTutorial } from '../src/sim/tutorial';
import { newRunStats } from '../src/sim/runStats';
import { onScreen } from '../src/ui/programme';
import { briefCard, partCard } from '../src/ui/tutorialWords';
import { type MenuActions, pauseScreen, resultScreen } from '../src/ui/screens';
import { demonstrate, shotOf, shotYaw } from '../src/render/lessonShot';
import type { BikeSnapshot } from '../src/sim/Bike';
import { STAGE } from '../src/map/stage';
import { startOn } from '../src/map/starts';
import { DT, NAV, makeGame } from './harness';

const facts = (over: Partial<PartFacts> = {}): PartFacts => ({ events: [], speed: 0, boosting: false, phones: 0, items: 0, ready: false, stars: 0, ...over });
const snatch = (double = false): GameEvent => ({ type: 'snatch', x: 0, z: 0, gain: 100, combo: 1, witnesses: 0, tier: 'standard', ...(double ? { double } : {}) });
const SHOWS: Partial<Record<PartId, GameEvent>> = {
  snatch: snatch(),
  double: snatch(true),
  stash: { type: 'banked', phones: 1, cash: 100, bonus: 0, where: 'A bin' },
  hop: { type: 'hop' },
  wheelie: { type: 'wheelie', seconds: 1 },
  item: { type: 'item_used', kind: 'banana', x: 0, z: 0 },
  throw: { type: 'thrown', x: 0, z: 0 },
  escape: { type: 'escaped' },
};
/** Seconds of the same. */
const go = (r: ReturnType<typeof newTutorial>, seconds: number, f: PartFacts = facts()): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) tickTutorial(r, DT, f);
};
const upTo = (part: PartId): ReturnType<typeof newTutorial> => {
  const r = newTutorial();
  while (partOf(r) !== part) skipPart(r);
  begin(r);
  return r;
};

describe('the tutorial', () => {
  it('asks for each thing in turn, and is over once all ten are done', () => {
    const r = newTutorial();
    const seen: PartId[] = [];
    while (partOf(r) !== null && seen.length < 20) {
      const part = partOf(r)!;
      seen.push(part);
      expect(r.brief).toBe(true);
      expect(briefCard(r, 'keys')!.text).not.toBe('');
      begin(r);
      // Nothing comes of waiting.
      go(r, 1);
      expect(partOf(r)).toBe(part);
      if (part === 'ride') go(r, TUTORIAL.ride / 10 + 0.1, facts({ speed: 10 }));
      else if (part === 'boost') go(r, TUTORIAL.boost + 0.1, facts({ boosting: true }));
      else tickTutorial(r, DT, facts({ events: [SHOWS[part]!] }));
      // A word of thanks, and then the next.
      expect(partCard(r, 'keys', 0)!.done).toBe(true);
      go(r, TUTORIAL.rest + 0.1);
    }
    expect(seen).toEqual([...PARTS]);
  });

  it('counts nothing until it has been explained, nor what belongs to another part', () => {
    const r = newTutorial();
    while (partOf(r) !== 'hop') skipPart(r);
    tickTutorial(r, DT, facts({ events: [{ type: 'hop' }] }));
    expect(r.rest).toBe(0);
    begin(r);
    tickTutorial(r, DT, facts({ events: [{ type: 'wheelie', seconds: 2 }, snatch()] }));
    expect(r.rest).toBe(0);
    tickTutorial(r, DT, facts({ events: [{ type: 'hop' }] }));
    expect(r.rest).toBeGreaterThan(0);
    // The next one stops for its own instruction.
    go(r, TUTORIAL.rest + 0.1);
    expect(partOf(r)).toBe('wheelie');
    expect(r.brief).toBe(true);
  });

  it('says what is wanting, which keys to press on what is being held, and how to leave a part out', () => {
    const stash = upTo('stash');
    go(stash, 0.1);
    expect(partCard(stash, 'keys', 0)).toMatchObject({ keys: ['E'], goal: null });
    go(stash, 0.1, facts({ phones: 1 }));
    expect(partCard(stash, 'keys', 0)).toMatchObject({ keys: ['F'], goal: 'Stash', aside: '' });
    expect(partCard(stash, 'pad', 0)!.keys).toEqual(['LB']);
    go(stash, TUTORIAL.nudge, facts({ phones: 1 }));
    expect(partCard(stash, 'keys', 0)!.aside).toContain('Move on');

    const item = upTo('item');
    go(item, 0.1);
    expect(partCard(item, 'keys', 0)).toMatchObject({ keys: [], goal: 'Item' });
    go(item, 0.1, facts({ items: 1, ready: true }));
    expect(partCard(item, 'keys', 1)).toMatchObject({ keys: ['X'], goal: null });
    for (const part of PARTS) expect(partCard(upTo(part), 'keys', 0)!.text).not.toContain('!');
  });

  it('keeps the commentary, the ticker and the advice off the air', () => {
    const o = onScreen({ time: 60, brief: true, phones: 1, taken: 3, stars: 0, combo: 0, charge: 1, boosting: false, canBuy: false, hungry: false, moneyAge: 99, tutorial: true });
    expect(o).toMatchObject({ mission: true, ticker: false, comment: false, advice: false, rider: true });
  });

  it('leads to Free Roam, and nothing leads back to it', () => {
    const actions = {} as MenuActions;
    const next = (id: (typeof MISSIONS)[number]['id']): string => resultScreen(actions, missionDef(id), { ...startMission(id), status: 'won' }, 0, false, newRunStats()).items[0]!.label;
    expect(next('tutorial')).toBe('Next: Free Roam');
    for (const m of PROGRAMMES) expect(next(m.id)).not.toContain('Tutorial');
  });

  it('can be moved on from the pause screen, which no other programme can', () => {
    const labels = (id: 'tutorial' | 'free'): string[] => pauseScreen({ device: () => 'keys' } as unknown as MenuActions, missionDef(id), startMission(id)).items.map((i) => i.label);
    expect(labels('tutorial')).toContain('Move on to the next part');
    expect(labels('free')).not.toContain('Move on to the next part');
  });
});

describe('the tutorial in the street', () => {
  const at = (part: PartId): ReturnType<typeof makeGame> => {
    const r = makeGame(() => false);
    r.g.beginMission('tutorial');
    while (partOf(r.g.mission.tutorial!) !== part) r.g.skipPart();
    begin(r.g.mission.tutorial!);
    return r;
  };

  it('has no Patrol until it is asked for, however many phones go', () => {
    const { g, run } = at('stash');
    for (let i = 0; i < 20; i++) {
      g.emit(snatch());
      g.events.length = 0;
      (g as unknown as { goldenCount(x: number, z: number, k: string): void }).goldenCount(0, 0, 'snatch');
      run(5);
    }
    expect(g.wanted.golden).toBe(true);
    expect(g.wanted.stars).toBe(0);
    expect(g.pips().join()).not.toContain('GOLDEN');
  });

  it('then brings one star and an Anadroid, and is won by throwing the one and losing the other', () => {
    const { g, run } = at('throw');
    run(0.1);
    expect(g.wanted.stars).toBe(1);
    expect(g.score.bag.map((p) => p.tier)).toEqual(['battered']);
    // However long it takes to read.
    expect(run(40).some((e) => e.type === 'escaped')).toBe(false);
    expect(g.wanted.stars).toBe(1);
    g.step(DT, false, false, false, true);
    run(TUTORIAL.rest + 0.2);
    expect(partOf(g.mission.tutorial!)).toBe('escape');
    begin(g.mission.tutorial!);
    expect(g.wanted.stars).toBe(1);
    // No more Anadroids than were called for.
    expect(g.score.phonesHeld).toBe(0);
    const events = run(60);
    expect(events.some((e) => e.type === 'escaped')).toBe(true);
    expect(events.filter((e) => e.type === 'mission_won')).toHaveLength(1);
    expect(g.mission.status).toBe('won');
  });

  it('has an officer to show for it, from among those standing about', () => {
    const s = startOn(NAV, STAGE.starts.tutorial!)!;
    const { g, bike, run } = makeGame(() => true, s.x, s.z);
    g.beginMission('tutorial');
    run(2);
    while (partOf(g.mission.tutorial!) !== 'throw') g.skipPart();
    run(1);
    expect(shotOf('throw', g, bike.curr).rider).toBe(false);
  });

  it('an arrest is part of the exercise: they come back for another go', () => {
    const { g, run } = at('escape');
    run(0.1);
    (g as unknown as { bust(how: string): void }).bust('patrol');
    expect(g.wanted.stars).toBe(0);
    run(TUTORIAL.again - 0.5);
    expect(g.wanted.stars).toBe(0);
    run(1);
    expect(g.wanted.stars).toBe(1);
    expect(g.mission.status).toBe('active');
  });

  it('shows somebody or something for each part that has one, and otherwise the rider', () => {
    const { g, bike, run } = at('snatch');
    run(1);
    const user = g.peds.peds.find((p) => p.active && p.state === 'using_phone')!;
    bike.to(user.x + 3, user.z);
    expect(shotOf('snatch', g, bike.curr)).toMatchObject({ rider: false });
    expect(shotOf('stash', g, bike.curr).rider).toBe(false);
    expect(shotOf('item', g, bike.curr).rider).toBe(false);
    expect(shotOf('escape', g, bike.curr).rider).toBe(false);
    for (const part of ['ride', 'boost', 'hop', 'wheelie', 'throw'] as const) expect(shotOf(part, g, bike.curr)).toMatchObject({ rider: true, x: bike.curr.x });
    for (const part of PARTS) {
      const s = shotOf(part, g, bike.curr);
      expect(shotYaw(s, 0)).toBeCloseTo(s.from);
      expect(shotYaw(s, 60)).toBeCloseTo(s.to);
    }
  });

  it('the rider goes through a hop and a wheelie, and never past what is in the way', () => {
    const start: BikeSnapshot = { x: 0, y: 0, z: 0, heading: Math.PI / 2, lean: 0, steer: 0, odometer: 0 };
    let [high, up, along] = [0, 0, 0];
    for (let t = 0; t < 5; t += DT) {
      const [a, b] = [{ ...start }, { ...start }];
      demonstrate('hop', t, a, 4);
      demonstrate('wheelie', t, b, 0);
      high = Math.max(high, a.air ?? 0);
      up = Math.max(up, b.wheelie ?? 0);
      along = Math.max(along, a.x);
      expect(b.x).toBe(0);
    }
    expect(high).toBeCloseTo(TUTORIAL.shot.demo.high, 1);
    expect(up).toBeGreaterThan(0.6);
    expect(along).toBeLessThanOrEqual(4);
  });

  it('knows where the nearest thing in the road is', () => {
    const { g, bike } = at('item');
    const spot = g.items.spots[7]!;
    bike.to(spot.x + 1, spot.z);
    expect(g.nearestItem()).toBe(spot);
    spot.wait = 5;
    expect(g.nearestItem()).not.toBe(spot);
  });
});

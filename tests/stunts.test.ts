import { describe, expect, it } from 'vitest';
import { BIKE, SIM, STUNTS, TRAFFIC_MODEL, VEHICLES } from '../src/config';
import { type BikeInput, type BikeMotion, NEUTRAL_INPUT, createMotion, stepMotion } from '../src/sim/bikeModel';
import type { Input } from '../src/core/Input';
import { mapBikeInput, readBikeInput, readThrow, type RawControls } from '../src/sim/controls';
import { type StuntNote, rideInput, stepStunt, stuntBonus, upsideDown } from '../src/sim/stunts';

const DT = 1 / SIM.hz;
const W = { throttle: 1 };

/** A bike already rolling north at `speed`. */
function rolling(speed: number, charge?: number): BikeMotion {
  const m = createMotion(0, charge);
  m.vz = -speed;
  return m;
}

/** Ride for `seconds`, asking `hands` what is pressed; returns what was noted. Stops at the first fall, as the rules would. */
function ride(m: BikeMotion, seconds: number, hands: (t: number, m: BikeMotion) => Partial<BikeInput>, each: (m: BikeMotion) => void = () => undefined): StuntNote[] {
  const out: StuntNote[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const input = { ...NEUTRAL_INPUT, ...hands(i * DT, m) };
    stepStunt(m, input, DT, true, BIKE.boostTank);
    stepMotion(m, rideInput(m.stunt, input), DT, m.stunt.air <= 0);
    each(m);
    if (m.stunt.note) out.push(m.stunt.note);
    if (m.stunt.note?.what === 'fell') break;
  }
  return out;
}
const tap = (t: number): boolean => t < 0.1;

describe('the hop', () => {
  it('is a tap: up, and down again on both wheels', () => {
    const m = rolling(8);
    let top = 0;
    expect(ride(m, 2, (t) => ({ ...W, stunt: tap(t) }), () => (top = Math.max(top, m.stunt.air)))).toEqual([{ what: 'hop' }]);
    expect(top).toBeGreaterThan(0.8);
    expect(m.stunt).toMatchObject({ mode: 'ride', air: 0, turned: 0 });
  });

  it('hears a tap a little too soon, and does it as soon as it can (D-058); not one long before', () => {
    const down = (() => { const m = rolling(8); let t = 0; ride(m, 2, (s) => ({ ...W, stunt: tap(s) }), (q) => { if (q.stunt.air > 0) t += DT; }); return 0.1 + t; })();
    const again = (from: number): number => ride(rolling(8), 2.2, (t) => ({ ...W, stunt: tap(t) || (t >= from && t < from + 0.08) })).filter((n) => n.what === 'hop').length;
    // Just down, before the next one is possible.
    expect(again(down + 0.06)).toBe(2);
    expect(again(down - 0.5)).toBe(1);
  });

  it('goes higher the faster the bike is, and over a car flat out on every ride', () => {
    const top = (speed: number): number => {
      let h = 0;
      const m = rolling(speed);
      ride(m, 2, (t) => ({ ...W, stunt: tap(t) }), () => (h = Math.max(h, m.stunt.air)));
      return h;
    };
    expect(top(14)).toBeGreaterThan(top(6));
    for (const v of Object.values(VEHICLES)) expect(top(v.tuning.maxSpeed)).toBeGreaterThan(TRAFFIC_MODEL.kinds.car.height);
  });

  it('cut short by a bump in the ground, still comes down', () => {
    const m = rolling(14);
    ride(m, 0.5, (t) => ({ stunt: tap(t), brake: t > 0.2 && t < 0.3 ? 1 : 0 }));
    stepStunt(m, NEUTRAL_INPUT, DT, false, BIKE.boostTank);
    expect(m.stunt.air).toBeGreaterThan(0.5);
    ride(m, 1.5, () => W);
    expect(m.stunt).toMatchObject({ mode: 'ride', air: 0, turned: 0 });
  });

  it('is worth nothing by itself', () => {
    const m = rolling(14);
    ride(m, 0.5, (t) => ({ stunt: tap(t) }));
    expect(m.stunt.air).toBeGreaterThan(0.5);
    expect(stuntBonus(m.stunt)).toBe(0);
  });

  it('is there at any speed, standing still included, only lower', () => {
    let top = 0;
    const m = rolling(0);
    expect(ride(m, 1, (t) => ({ stunt: tap(t) }), () => (top = Math.max(top, m.stunt.air)))).toEqual([{ what: 'hop' }]);
    expect(top).toBeGreaterThan(0.3);
    expect(top).toBeLessThan(0.7);
  });
});

describe('turning over', () => {
  /** A hop, then `keys` between `from` and `to`. */
  const turn = (m: BikeMotion, keys: Partial<BikeInput>, from = 0.2, to = 0.35): StuntNote[] => ride(m, 2, (t) => ({ stunt: tap(t), ...(t >= from && t < to ? keys : {}) }));

  it('one fresh press is one whole turn, each way', () => {
    expect(turn(rolling(14), { brake: 1 })).toEqual([{ what: 'hop' }, { what: 'landed', trick: 'backflip', turns: 1 }]);
    expect(turn(rolling(14), W)[1]).toMatchObject({ trick: 'frontflip', turns: 1 });
    expect(turn(rolling(14), { steer: -1 })[1]).toMatchObject({ trick: 'spin', turns: 1 });
    expect(turn(rolling(14), { steer: 1 })[1]).toMatchObject({ trick: 'spin', turns: 1 });
  });

  it('S, A and D held from the ground count; W, which everybody is holding, does not', () => {
    const held = (keys: Partial<BikeInput>): StuntNote | undefined => ride(rolling(14), 2, (t) => ({ ...keys, stunt: tap(t) }))[1];
    expect(held(W)).toBeUndefined();
    expect(held({ ...W, brake: 1 })).toMatchObject({ trick: 'backflip', turns: 1 });
    expect(held({ ...W, steer: 1 })).toMatchObject({ trick: 'spin', turns: 1 });
    expect(held({ ...W, steer: -1 })).toMatchObject({ trick: 'spin', turns: 1 });
  });

  it('S and the button together, on the brakes, at the speed of a bicycle in a crowd', () => {
    for (const speed of [6, 8, 10]) expect(ride(rolling(speed), 2, (t) => ({ brake: 1, stunt: tap(t) }))[1], `${speed} m/s`).toMatchObject({ trick: 'backflip' });
  });

  it('held on without the time for another, it stops at one', () => {
    for (const speed of [5, 6, 8, 10, 12, 14]) expect(turn(rolling(speed + 0.2), { brake: 1 }, 0.15, 2)[1], `${speed} m/s`).toEqual({ what: 'landed', trick: 'backflip', turns: 1 });
  });

  it('begun too late, it is a fall; begun a little late, it is not', () => {
    expect(turn(rolling(14), { brake: 1 }, 0.75, 0.85)[1]).toEqual({ what: 'fell', from: 'air' });
    expect(turn(rolling(14), { brake: 1 }, 0.5, 0.6)[1]).toMatchObject({ what: 'landed' });
  });

  it('comes down a little out, and rides it straight without a jump', () => {
    const m = rolling(14);
    let last = 0;
    let most = 0;
    ride(m, 2, (t) => ({ stunt: tap(t), brake: t >= 0.5 && t < 0.6 ? 1 : 0 }), () => {
      const d = Math.abs(m.stunt.turned - last) % (Math.PI * 2);
      most = Math.max(most, Math.min(d, Math.PI * 2 - d));
      last = m.stunt.turned;
    });
    expect(most).toBeLessThan(0.2);
    expect(m.stunt.turned).toBe(0);
  });

  it('two turns can be had on boost, begun at once', () => {
    const m = rolling(19);
    expect(ride(m, 2, (t) => ({ boost: true, stunt: tap(t), ...(t >= 0.12 && t < 1 ? { brake: 1 } : {}) }))[1]).toEqual({ what: 'landed', trick: 'backflip', turns: 2 });
  });

  it('not when slow, nor without boost to spend', () => {
    expect(turn(rolling(3.5), { brake: 1 })).toEqual([{ what: 'hop' }]);
    expect(turn(rolling(14, 0), { brake: 1 })).toEqual([{ what: 'hop' }]);
  });

  it('gives its boost back and more, and the next phone is worth more for a while', () => {
    const m = rolling(14, 1);
    ride(m, 1.3, (t) => ({ ...(t > 0.2 && t < 0.3 ? { brake: 1 } : {}), stunt: tap(t) }));
    expect(m.charge).toBeGreaterThan(1 - STUNTS.turn.cost + STUNTS.turn.back);
    expect(stuntBonus(m.stunt)).toBe(STUNTS.turn.bonus);
    ride(m, STUNTS.turn.bonusTime, () => W);
    expect(stuntBonus(m.stunt)).toBe(0);
  });

  it('is upside down in the middle of it only', () => {
    const seen: boolean[] = [];
    const m = rolling(14);
    ride(m, 1.5, (t) => ({ stunt: tap(t), ...(t > 0.2 && t < 0.3 ? { brake: 1 } : {}) }), () => seen.push(upsideDown(m.stunt)));
    expect(seen[0]).toBe(false);
    expect(seen).toContain(true);
    expect(seen.at(-1)).toBe(false);
  });
});

describe('on one wheel', () => {
  it('held, the wheel comes up; with nothing else pressed it comes down again', () => {
    const m = rolling(10);
    let top = 0;
    const notes = ride(m, 4, () => ({ stunt: true }), () => (top = Math.max(top, m.stunt.pitch)));
    expect(top).toBeGreaterThan(0.25);
    expect(notes.some((n) => n.what === 'fell')).toBe(false);
    expect(m.stunt.pitch).toBe(0);
  });

  it('standing still, the button alone nods the front wheel, again and again, and earns nothing', () => {
    const m = rolling(0, 0);
    let top = 0;
    let ups = 0;
    let last = 0;
    const plain = rolling(0, 0);
    ride(plain, 2, () => ({}));
    const notes = ride(m, 2, () => ({ stunt: true }), () => {
      if (last === 0 && m.stunt.pitch > 0) ups++;
      last = m.stunt.pitch;
      top = Math.max(top, last);
    });
    expect(top).toBeGreaterThan(0.1);
    expect(ups).toBeGreaterThan(1);
    expect(notes).toEqual([]);
    expect(m.charge - plain.charge).toBeLessThan(0.05);
  });

  it('pulling away with the button down goes straight up on one wheel', () => {
    const m = rolling(0);
    ride(m, 1, (t) => ({ stunt: true, throttle: t > 0.4 ? 1 : 0 }));
    expect(m.stunt.mode).toBe('wheelie');
    expect(m.stunt.pitch).toBeGreaterThan(0.3);
  });

  it('W held right through goes over backwards, but not at once', () => {
    let t = 0;
    const notes = ride(rolling(10), 6, () => ({ ...W, stunt: true }), () => (t += DT));
    expect(notes).toEqual([{ what: 'fell', from: 'wheelie' }]);
    expect(t).toBeGreaterThan(2.3);
    expect(t).toBeLessThan(4);
  });

  it('can be held by somebody with two fifths of a second to think, two keys and no plan', () => {
    const m = rolling(10);
    const seen: { pitch: number; rate: number }[] = [];
    const notes = ride(m, 8, () => {
      const s = seen[Math.max(0, seen.length - 24)] ?? { pitch: 0, rate: 0 };
      return { stunt: true, throttle: s.pitch < 0.6 ? 1 : 0, brake: s.pitch > 1 ? 1 : 0 };
    }, () => seen.push({ pitch: m.stunt.pitch, rate: m.stunt.rate }));
    expect(notes).toEqual([]);
    expect(m.stunt).toMatchObject({ mode: 'wheelie' });
    expect(stuntBonus(m.stunt)).toBe(STUNTS.wheelie.bonus.most);
  });

  it('let go, it comes down safely and is told', () => {
    const notes = ride(rolling(10), 4, (t) => ({ throttle: t < 1 ? 1 : 0, stunt: t < 1.4 }));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ what: 'wheelie' });
  });

  it('brings boost back faster than riding', () => {
    const a = rolling(10, 0);
    const b = rolling(10, 0);
    ride(a, 1, () => ({ ...W, stunt: true }));
    ride(b, 1, () => W);
    expect(a.charge).toBeGreaterThan(b.charge * 2);
  });

  it('after a fall the button must be let go of first', () => {
    const m = rolling(10);
    ride(m, 6, () => ({ ...W, stunt: true }));
    m.stun = 1.7;
    ride(m, 1.7, () => ({ stunt: true }));
    m.vz = -10;
    ride(m, 1, () => ({ stunt: true }));
    expect(m.stunt).toMatchObject({ mode: 'ride', pitch: 0 });
    ride(m, 0.1, () => ({}));
    ride(m, 0.4, () => ({ stunt: true }));
    expect(m.stunt.mode).toBe('wheelie');
  });
});

describe('the button', () => {
  const raw: RawControls = { up: false, down: false, left: false, right: false, handbrake: false, shift: false, stickX: 0, rt: 0, lt: 0, padA: 0, padBoost: 0 };
  it('is Space on the keyboard; the handbrake is Q, and throwing X', () => {
    const only = (code: string): Input => ({ isDown: (c: string) => c === code, wasPressed: (c: string) => c === code, getLeftStick: () => ({ x: 0, y: 0 }), padButton: () => 0, padPressed: () => false }) as unknown as Input;
    expect(readBikeInput(only('Space'))).toMatchObject({ stunt: true, handbrake: false });
    expect(readBikeInput(only('KeyQ'))).toMatchObject({ handbrake: true });
    expect(readBikeInput(only('KeyQ')).stunt).toBeUndefined();
    expect(readThrow(only('KeyQ'))).toBe(false);
    expect(readThrow(only('KeyX'))).toBe(true);
    expect(readBikeInput(only('KeyX')).stunt).toBeUndefined();
  });
  it('is passed on when down, and never touched it changes nothing', () => {
    expect(mapBikeInput({ ...raw, stunt: true }).stunt).toBe(true);
    expect('stunt' in mapBikeInput(raw)).toBe(false);
    const m = rolling(5);
    const plain = rolling(5);
    for (let i = 0; i < 600; i++) {
      const input = { ...NEUTRAL_INPUT, throttle: 1, steer: Math.sin(i / 40), boost: i % 200 < 60 };
      stepStunt(m, input, DT, true, BIKE.boostTank);
      stepMotion(m, rideInput(m.stunt, input), DT, true);
      stepMotion(plain, input, DT, true);
    }
    expect({ ...m, stunt: null }).toEqual({ ...plain, stunt: null });
  });
});

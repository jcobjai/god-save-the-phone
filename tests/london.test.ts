import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAYNIGHT, TRAFFIC, TRAFFIC_MODEL } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavData } from '../src/map/types';
import { clockText, createClock, keyframeAt, setTimeMode, tickClock } from '../src/sim/clock';
import { Traffic } from '../src/sim/Traffic';
import { STAGE } from '../src/map/stage';

describe('clock', () => {
  it('cycles, wraps at midnight and formats 12-hour time', () => {
    const c = createClock();
    expect(c.hours).toBe(DAYNIGHT.startHour);
    tickClock(c, DAYNIGHT.secondsPerHour);
    expect(c.hours).toBeCloseTo(DAYNIGHT.startHour + 1);
    tickClock(c, DAYNIGHT.secondsPerHour * 20);
    expect(c.hours).toBeLessThan(24);
    expect(clockText(0.5)).toBe('12:30 AM');
    expect(clockText(12)).toBe('12:00 PM');
    expect(clockText(23.99)).toBe('11:59 PM');
  });
  it('holds at a preset', () => {
    const c = createClock();
    setTimeMode(c, 'night');
    tickClock(c, 500);
    expect(c.hours).toBe(DAYNIGHT.presets.night);
  });
  it('blends keyframes across midnight', () => {
    const keys = [2, 10, 20];
    expect(keyframeAt(keys, 6)).toEqual({ a: 0, b: 1, t: 0.5 });
    expect(keyframeAt(keys, 23)).toEqual({ a: 2, b: 0, t: 0.5 });
    expect(keyframeAt(keys, 1).t).toBeCloseTo(5 / 6);
    expect(keyframeAt(keys, 20).t).toBe(0);
  });
  it('is lit at night and dark by day', () => {
    const at = (h: number) => DAYNIGHT.keys[keyframeAt(DAYNIGHT.keys.map((k) => k.hour), h).a]!;
    expect(at(DAYNIGHT.presets.night).lamps).toBe(1);
    expect(at(DAYNIGHT.presets.day).glow).toBe(0);
  });
});

const line = (cls: string) => ({
  nodes: [[-300, 0], [300, 0]] as [number, number][],
  edges: [{ a: 0, b: 1, points: [[-300, 0], [300, 0]] as [number, number][], name: 'x', class: cls, width: 12, oneway: false }],
});
const far = { x: 0, z: 0, vx: 0, vz: 0 };

describe('traffic kinds', () => {
  it('runs buses on primary roads only', () => {
    const kinds = (cls: string): Set<string> => {
      const t = new Traffic(line(cls), new Rng(9), 40);
      for (let i = 0; i < 900; i++) t.step(1 / 60, far);
      return new Set(t.cars.filter((c) => c.active).map((c) => c.kind));
    };
    expect(kinds('primary').has('bus')).toBe(true);
    expect(kinds('tertiary').has('bus')).toBe(false);
  });
  it('makes a bus as long to hit as it looks, and no wider', () => {
    const t = new Traffic(line('primary'), new Rng(9), 1);
    const c = t.cars[0]!;
    const hit = (x: number, z: number): boolean => {
      Object.assign(c, { active: true, kind: 'bus', edge: 0, dist: 300, dir: 1, speed: 0, heading: Math.PI / 2, x: 0, z: -TRAFFIC.laneOffset });
      t.step(1 / 60, { x, z: -TRAFFIC.laneOffset + z, vx: 6, vz: 0 });
      return t.crashes.length > 0;
    };
    const { length, width } = TRAFFIC_MODEL.kinds.bus;
    expect(hit(-length / 2, 0)).toBe(true);
    expect(hit(-length / 2 - 2, 0)).toBe(false);
    expect(hit(0, width / 2 + 1.2)).toBe(false);
    expect(hit(0, width / 2)).toBe(true);
  });
});

const NAV = `public/${STAGE.mapDir}/nav.json`;
describe.skipIf(!existsSync(NAV))('London layer in nav.json', () => {
  const nav = JSON.parse(existsSync(NAV) ? readFileSync(NAV, 'utf8') : '{}') as NavData;
  const count = (type: string): number => nav.props.filter((p) => p.type === type).length;
  it('has the street furniture that says London', () => {
    for (const [type, min] of [['phone_box', 40], ['post_box', 20], ['belisha', 20], ['bollard', 50], ['station', 6], ['lamp', 200], ['tree', 150]] as const) expect(count(type), type).toBeGreaterThanOrEqual(min);
    expect(count('belisha') % 2).toBe(0);
  });
  it('stands station lanterns only near the three stations', () => {
    const places = nav.places.filter((p) => p.name === 'Oxford Circus' || p.name === 'Tottenham Court Road' || p.name === 'Covent Garden');
    for (const s of nav.props.filter((p) => p.type === 'station')) expect(Math.min(...places.map((p) => Math.hypot(p.x - s.x, p.z - s.z)))).toBeLessThan(115);
  });
});

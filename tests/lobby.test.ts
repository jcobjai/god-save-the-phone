import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { type Office, officeOf } from '../src/slice/office';
import { hallDepth, hallOver } from '../src/slice/rooms';

// GFX-MAP, step 309: the ground floor of an office was a row of dark cupboards 1.8 m deep, one to a bay.
const front = (w: number, hall?: number, more: Partial<Office> = {}): Building => ({
  a: [0, 0], b: [w, 0], h: 24, wall: 'concrete', wallColor: 0xffffff, bays: 5, storeys: 4, winW: 1.1,
  win: { dress: 'plain', panes: [2, 1], frame: 0x22262a, stone: 'concrete', stoneColor: 0xd8d6d0 },
  trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', caps: [true, true],
  shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 },
  office: { ...officeOf('concrete', 24, w, 5), hall, ...more },
});
const made = (w: number, hall?: number, more: Partial<Office> = {}): { k: Kit; low: THREE.Box3[] } => {
  const k = new Kit();
  building(k, w, front(w, hall, more), new Rng(3));
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  // (What is inside: behind the glass and under the first floor.)
  const low = ['room', 'workLit', 'strip'].flatMap((m) => parts.get(m) ?? []).map((g) => (g.computeBoundingBox(), g.boundingBox!)).filter((b) => b.max.y < 3.6 && b.max.z < 0.1);
  return { k, low };
};

describe('the hall of an office', () => {
  const { k, low } = made(12, 4);
  it('is one room behind all its glass, as deep as there is room for', () => {
    expect(Math.min(...low.map((b) => b.min.z))).toBeCloseTo(-4, 1);
    // One back wall, and nothing from floor to ceiling between the bays.
    expect(low.some((b) => b.max.x - b.min.x > 11 && b.max.y - b.min.y > 2.5)).toBe(true);
    expect(low.filter((b) => b.max.x - b.min.x < 0.05 && b.max.y - b.min.y > 2.5 && b.min.x > 1 && b.max.x < 11 && b.max.z > -0.5).length).toBe(0);
  });
  it('has somebody at the desk', () => {
    expect(k.standing().length).toBeGreaterThanOrEqual(1);
    expect(k.standing().length).toBeLessThanOrEqual(3);
  });
  it('stays as it was where there is no depth for it', () => {
    const { k: k2, low: l2 } = made(12);
    expect(Math.min(...l2.map((b) => b.min.z))).toBeGreaterThan(-1.95);
    expect(k2.standing().length).toBe(0);
  });
  it('at a corner is one hall behind both fronts: open at that end, and the other front keeps out of it', () => {
    const side = (b: THREE.Box3): boolean => b.max.x < 0.4 && b.max.y - b.min.y > 2.5 && b.max.z - b.min.z > 3;
    expect(made(12, 4).low.some(side)).toBe(true);
    expect(made(12, 4, { open: [true, false] }).low.some(side)).toBe(false);
    for (const b of made(12, 3, { given: [4, 0] }).low) expect(b.min.x).toBeGreaterThan(3.9);
    // Nothing left of it, or too little to furnish: only the glass.
    expect(made(5, undefined, { given: [4, 0] }).low.length).toBe(0);
    expect(made(5, undefined, { given: [4, 0] }).k.standing().length).toBe(0);
  });
  it('is made for a narrow front too', () => {
    expect(() => made(4, 3)).not.toThrow();
    for (const b of made(4, 3).low) expect(b.min.x > 0 && b.max.x < 4).toBe(true);
  });
});

describe('how deep it may be', () => {
  const f = { a: [0, 0] as const, b: [10, 0] as const };
  it('is all of it in the building and out of the shops', () => {
    // The street is at +z: the building goes back to -z.
    expect(hallDepth(f, 4.4, 1.8, (_x, z) => z > -20 && z < 0)).toBeCloseTo(4.4, 5);
    const d = hallDepth(f, 4.4, 1.8, (x, z) => z < 0 && z > (x > 7 ? -3 : -20));
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(3);
    expect(hallDepth(f, 4.4, 1.8, () => false)).toBeUndefined();
  });
});

describe('whose the corner is', () => {
  const f = { a: [0, 0] as const, b: [10, 0] as const };
  it('of a hall round a square corner, as much as it is deep', () => {
    // The other front comes down to this one's start, its building on the same side.
    const over = hallOver(f, { a: [0, -12], b: [0, 0] }, 4, 1.8);
    expect(over[0]).toBeCloseTo(4, 0);
    expect(over[1]).toBe(0);
  });
  it('of one round a blunt corner, less at the glass but no window of this one stands in it', () => {
    const [s] = hallOver(f, { a: [-8, -8], b: [0, 0] }, 4, 1.8);
    expect(s).toBeGreaterThan(1);
    expect(s).toBeLessThan(4);
    // In the other's hall is what lies within 4 m of its line and before its end.
    for (let x = s; x < 10; x += 0.2) for (let d = 0; d <= 1.8; d += 0.2) {
      const [into, along] = [(x * 1 - -d * 1) * Math.SQRT1_2, (x * 1 + -d * 1) * Math.SQRT1_2 + Math.hypot(8, 8)];
      expect(into < 4 && along < Math.hypot(8, 8)).toBe(false);
    }
  });
  it('of one somewhere else, nothing', () => expect(hallOver(f, { a: [30, -12], b: [30, 0] }, 4, 1.8)).toEqual([0, 0]));
});

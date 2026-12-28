import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { dining, lookOf, planDining, tableShare, wallOf, whoSits } from '../src/slice/dining';
import { shopType } from '../src/map/shops';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 103: a restaurant on a front of 4.5 m had not one table in it, and they are the commonest shop on the map.
const rooms = [3, 3.6, 4.5, 5.2, 5.8, 6.6, 7.5, 9, 12].flatMap((w) => [1.4, 2, 2.4, 3, 3.6, 4.2].flatMap((depth) => [0.18, 0.5, 0.82].map((door) => ({ w, depth, door }))));
const planOf = ({ w, depth, door }: { w: number; depth: number; door: number }) => {
  const [x0, x1, dw] = [0.2, w - 0.2, 1.05];
  const d0 = Math.max(x0, Math.min(x1 - dw, x0 + (x1 - x0) * door - dw / 2));
  return { x0, x1, d0, d1: d0 + dw, depth, ...planDining(x0, x1, d0, d0 + dw, depth) };
};

describe('a dining room', () => {
  it('has tables whatever its size, and more in a larger one', () => {
    for (const q of rooms) {
      const n = planOf(q).tables.length;
      expect(n, JSON.stringify(q)).toBeGreaterThanOrEqual(q.depth < 2.3 ? (q.w >= 4.5 ? 1 : 0) : Math.floor(q.w / 2));
    }
    expect(planOf({ w: 12, depth: 4.2, door: 0.5 }).tables.length).toBeGreaterThanOrEqual(12);
  });
  it('keeps everything between its walls and out of the way of the door', () => {
    for (const q of rooms) {
      const p = planOf(q);
      const things = [...p.tables.map((t) => [t.x, t.z, t.half] as const), ...p.seats.map((s) => [s.x, s.z, 0.2] as const)];
      for (const [x, z, half] of things) {
        expect(x - half, JSON.stringify(q)).toBeGreaterThanOrEqual(p.x0 - 1e-6);
        expect(x + half).toBeLessThanOrEqual(p.x1 + 1e-6);
        expect(z + half).toBeLessThanOrEqual(-0.2);
        expect(z - half).toBeGreaterThanOrEqual(-q.depth - 1e-6);
        if (x + half > p.d0 && x - half < p.d1) expect(z + half).toBeLessThanOrEqual(-0.9);
      }
    }
  });
  it('nobody sits in somebody else, or without a table', () => {
    for (const q of rooms) {
      const { seats, tables } = planOf(q);
      seats.forEach((s, i) => {
        for (const o of seats.slice(i + 1)) expect(Math.hypot(s.x - o.x, s.z - o.z), JSON.stringify([q, s, o])).toBeGreaterThan(0.4);
        const t = tables[s.table]!;
        const [dx, dz] = [t.x - s.x, t.z - s.z];
        expect(Math.hypot(dx, dz)).toBeLessThan(0.75);
        // Facing it.
        expect((dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / Math.hypot(dx, dz)).toBeGreaterThan(0.95);
      });
      tables.forEach((t, i) => {
        for (const o of tables.slice(i + 1)) expect(Math.max(Math.abs(t.x - o.x), Math.abs(t.z - o.z))).toBeGreaterThan(t.half + o.half);
      });
    }
  });
  it('is not the same colour as every other', () => {
    const names = shopType('restaurant').names;
    expect(new Set(names.map((n) => wallOf(lookOf(`sg:${n}`)))).size).toBeGreaterThanOrEqual(Math.min(4, names.length - 2));
  });
  it('has people at its tables together, and tables left empty', () => {
    // Step 457: one by one at a table each, three in a room for twelve.
    for (const q of rooms) {
      const { seats } = planOf(q);
      if (seats.length < 6) continue;
      let [pairs, empty] = [0, 0];
      for (let i = 0; i < 20; i++) {
        const taken = whoSits(seats, new Rng(i));
        expect(taken.length).toBe(seats.length);
        const at = new Map<number, number>();
        seats.forEach((s, n) => at.set(s.table, (at.get(s.table) ?? 0) + (taken[n] ? 1 : 0)));
        if ([...at.values()].some((n) => n === 2)) pairs++;
        if ([...at.values()].some((n) => n === 0)) empty++;
        const n = taken.filter(Boolean).length;
        expect(n, JSON.stringify(q)).toBeGreaterThanOrEqual(seats.length < 9 ? 2 : 3);
        expect(n).toBeLessThanOrEqual(GFX.keepers.room);
      }
      // (A shallow room has a bench and no chairs before it: everybody has a table to themselves.)
      if (seats.some((s, n) => seats[n + 1]?.table === s.table)) expect(pairs, JSON.stringify(q)).toBeGreaterThan(15);
      expect(empty, JSON.stringify(q)).toBeGreaterThan(8);
    }
  });
  // Step 463: as many ate there at three in the morning as at one.
  it('is full at one and at eight, and nearly empty before it opens', () => {
    const k = new Kit();
    k.lean = true;
    dining(k, { x0: 0.2, x1: 8.8, d0: 4, d1: 5.05, depth: 4.2, shade: () => 1, look: 3 }, new Rng(5));
    const sat = k.standing().filter((p) => p.sit);
    const at = (h: number): number => sat.filter((p) => (p.party ?? 0) < tableShare(h)).length;
    for (const h of [13, 20]) expect(at(h)).toBe(sat.length);
    expect(at(4)).toBeLessThan(sat.length);
    expect(at(4)).toBeGreaterThanOrEqual(1);
    for (let h = 0; h < 24; h += 0.1) expect(Math.abs(tableShare(h) - tableShare((h + 0.1) % 24)), `${h}`).toBeLessThan(0.1);
    // Those at one table come and go together.
    for (const p of sat) for (const o of sat) if (Math.hypot(p.at[12]! - o.at[12]!, p.at[14]! - o.at[14]!) < 0.95 && Math.abs(p.at[14]! - o.at[14]!) > 0.6) expect(o.party).toBe(p.party);
  });
  it('is laid and has people in it, for a fair number of triangles', () => {
    for (const w of [4.5, 5.8, 9]) {
      const k = new Kit();
      k.lean = true;
      dining(k, { x0: 0.2, x1: w - 0.2, d0: w / 2 - 0.5, d1: w / 2 + 0.55, depth: 4.2, shade: () => 1, look: 3 }, new Rng(5));
      expect(k.people.filter((p) => p.sit).length, `${w}`).toBeGreaterThanOrEqual(2);
      expect(k.people.some((p) => p.apron !== 0)).toBe(true);
      // There are so many people for all the shops about: one room does not take them all.
      expect(k.people.length).toBeLessThanOrEqual(GFX.keepers.most / 3);
      const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
      let tris = 0;
      for (const l of parts.values()) for (const g of l) tris += g.getAttribute('position').count / 3;
      expect(tris / w).toBeLessThan(2600);
    }
  });
});

// Step 314: a restaurant in a thin building, or squeezed by the shop round the corner, was a bare painted wall a metre behind the glass.
describe('a restaurant with next to no room', () => {
  const made = (w: number, depth: number): { at: THREE.Box3[]; k: Kit } => {
    const k = new Kit();
    k.lean = true;
    dining(k, { x0: 0.2, x1: w - 0.2, d0: w / 2 - 0.5, d1: w / 2 + 0.55, depth, shade: () => 1, look: 3 }, new Rng(5));
    const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
    return { k, at: [...parts.values()].flat().map((g) => (g.computeBoundingBox(), g.boundingBox!)) };
  };
  it('has something on its back wall at the height of the eye', () => {
    for (const depth of [0.8, 1.1, 1.4, 2]) {
      const { at } = made(4.5, depth);
      const seen = at.filter((b) => b.min.z < -depth + 0.4 && b.max.y > 1.3 && b.min.y < 2);
      expect(seen.length, `${depth}`).toBeGreaterThan(3);
      for (const b of at) {
        expect(b.min.z, `${depth}`).toBeGreaterThanOrEqual(-depth - 0.01);
        expect(b.max.z).toBeLessThan(0);
      }
    }
  });
  it('shows bottles and a dressed window where not even a table goes in', () => {
    const { at, k } = made(4.5, 0.8);
    expect(k.people.length).toBe(0);
    expect(at.filter((b) => b.max.z > -0.5 && b.max.y < 1.2).length).toBeGreaterThan(4);
    // Nothing stands behind the door.
    for (const b of at) if (b.min.y < 1 && b.max.z > -0.5) expect(b.max.x <= 1.75 + 0.01 || b.min.x >= 2.8 - 0.01).toBe(true);
  });
});

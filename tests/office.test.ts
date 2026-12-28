import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX, WINDOWS } from '../src/config';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { officeOf } from '../src/slice/office';
import { nearerTo } from '../src/slice/rooms';

// GFX-MAP, step 99: every modern block was a Georgian house in concrete: sashes, chimneys, an iron downpipe, never over six floors.
const shop = { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } as const;
const spec = (kind: 'concrete' | 'glass' | null, h: number, w: number, over: Partial<Building> = {}): Building => ({
  a: [0, 0], b: [w, 0], h, wall: 'concrete', wallColor: 0xffffff, bays: Math.round(w / 1.9), storeys: 4, winW: 1.1,
  win: { dress: 'plain', panes: [2, 1], frame: 0x22262a, stone: 'concrete', stoneColor: 0xd8d6d0 },
  trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', caps: [true, true], shop, office: kind ? officeOf(kind, h, w, 5) : undefined, ...over,
});
const parts = (b: Building, w: number): Map<string, THREE.BufferGeometry[]> => {
  const k = new Kit();
  k.lean = true;
  building(k, w, b, new Rng(3));
  return (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
};
const box = (g: THREE.BufferGeometry): THREE.Box3 => (g.computeBoundingBox(), g.boundingBox!);
const triangles = (m: Map<string, THREE.BufferGeometry[]>): number => [...m.values()].flat().reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0);

describe('a modern block looks like one', () => {
  for (const kind of ['concrete', 'glass'] as const) {
    const m = parts(spec(kind, 24, 14), 14);
    it(`${kind}: no chimneys or drainpipes, but plant on the roof`, () => {
      expect(m.has('brickStock')).toBe(false);
      expect(m.has('terracottaPot')).toBe(false);
      const over = [...m.values()].flat().filter((g) => box(g).max.y > 24.5);
      expect(over.length).toBeGreaterThan(0);
    });
    it(`${kind}: at least ${kind === 'glass' ? 'half' : 'a third'} of it is glass, up to the top floor`, () => {
      const glass = m.get('paneGlass')!.map(box).filter((b) => b.min.y > 4);
      const area = glass.reduce((s, b) => s + (b.max.x - b.min.x) * (b.max.y - b.min.y), 0);
      expect(area / (14 * 20)).toBeGreaterThan(kind === 'glass' ? 0.5 : 0.33);
      expect(Math.max(...glass.map((b) => b.max.y))).toBeGreaterThan(24 - 0.14 - 0.75 - 1.4);
    });
    it(`${kind}: stands within the street line, for no more triangles than the house it was`, () => {
      // (Not the light of its lamps on the pavement: step 749.)
      for (const [n, l] of m) if (n !== 'spill') for (const g of l) expect(box(g).max.z, n).toBeLessThan(0.7);
      expect(triangles(m)).toBeLessThan(triangles(parts({ ...spec(null, 24, 14), storeys: 6 }, 14)));
    });
    it(`${kind}: no two panes hang quite in line, so each shows a piece of sky of its own`, () => {
      const ways = m.get('paneGlass')!.filter((g) => box(g).min.y > 4).map((g) => g.getAttribute('normal').getX(0).toFixed(4));
      expect(new Set(ways).size).toBeGreaterThan(ways.length / 2);
    });
    it(`${kind}: some rooms are lit and some dark`, () => {
      expect(m.get('workLit')!.length).toBeGreaterThan(3);
      // Step 200: with strips on their ceilings.
      expect(m.get('strip')!.length).toBeGreaterThan(3);
      expect(m.get('room')!.length).toBeGreaterThan(3);
    });
  }
  it('has as many floors as its height asks for, within reason', () => {
    const floors = (h: number): number => officeOf('concrete', h, 12, 5).storeys;
    expect(floors(12)).toBe(2);
    expect(floors(24)).toBeGreaterThanOrEqual(5);
    expect(floors(33)).toBeGreaterThanOrEqual(8);
    expect(floors(120)).toBe(GFX.office.most);
  });
  it('is not one colour all over town, and the same one every time', () => {
    const looks = Array.from({ length: 30 }, (_, i) => JSON.stringify(officeOf('concrete', 20, 12, i)));
    expect(new Set(looks).size).toBeGreaterThan(4);
    expect(JSON.stringify(officeOf('concrete', 20, 12, 9))).toBe(looks[9]);
  });
  it('has a glazed lobby where there is no shop, and keeps the shop where there is one', () => {
    const low = (m: Map<string, THREE.BufferGeometry[]>): number => (m.get('paneGlass') ?? []).map(box).filter((b) => b.max.y < 4).reduce((s, b) => s + (b.max.x - b.min.x) * (b.max.y - b.min.y), 0);
    expect(low(parts(spec('concrete', 24, 14), 14))).toBeGreaterThan(14 * 3.9 * 0.4);
    expect(parts(spec('concrete', 24, 14, { shop: { ...shop, id: 't_cafe', goods: 'cakes' } }), 14).has('glass')).toBe(true);
  });
  it('a landmark keeps the front it was drawn on', () => {
    expect(parts(spec('concrete', 24, 14, { sig: { id: 'none', main: false, n: 1 } }), 14).has('terracottaPot')).toBe(true);
  });
});

// Step 200: the lights were on, at a level nobody could see by day through glass that is mostly sky.
describe('people work by day, with the lights on', () => {
  const through = (level: number): number => level * (1 - WINDOWS.glass.day);
  it('a lit room shows through the glass at noon, and its strips more', () => {
    expect(through(WINDOWS.workLit.day)).toBeGreaterThan(0.25);
    expect(through(WINDOWS.workLit.day)).toBeGreaterThan(5 * through(WINDOWS.room.day));
    expect(through(WINDOWS.strip.day)).toBeGreaterThan(0.9);
  });
  it('and is what it was at night', () => expect(WINDOWS.workLit.night).toBe(WINDOWS.roomLit.night));
});

describe('the way in to an office', () => {
  const m = parts(spec('concrete', 24, 14), 14);
  const low = (name: string): THREE.Box3[] => (m.get(name) ?? []).map(box).filter((b) => b.max.y < 3.6);
  it('has a stone wall in slabs, spots in its ceiling and a lift, all indoors', () => {
    expect(low('strip').length).toBeGreaterThanOrEqual(8);
    const lifts = low('workLit').filter((b) => Math.abs(b.max.y - b.min.y - GFX.office.lobby.lift[1]) < 0.01);
    expect(lifts.length).toBe(2);
    for (const b of [...low('strip'), ...lifts]) expect(b.max.z).toBeLessThan(-0.15);
  });
});

// Step 201: a blind hangs at the glass, where the sky lights it, and was as dark as the back of the room.
describe('blinds in an office', () => {
  const m = parts(spec('concrete', 30, 30), 30);
  const all = [...(m.get('slats') ?? []), ...(m.get('slatsLit') ?? [])].map(box);
  it('are lit as curtains are, in slats, no two pulled quite alike', () => {
    expect(m.get('slats')!.length).toBeGreaterThan(3);
    expect(m.get('slatsLit')!.length).toBeGreaterThan(3);
    for (const b of all) expect(b.max.z).toBeLessThan(-0.15);
    const foot = new Set([...m.get('slats')!].map(box).map((b) => b.min.y.toFixed(2)));
    expect(foot.size).toBeGreaterThan(3);
  });
  // Step 293: one with the light on behind it was one flat white, and brighter than the ceiling lamps' own room.
  it('with the light on is brighter at the top, by the ceiling lamps, than at its foot', () => {
    const tall = m.get('slatsLit')!.filter((g) => box(g).max.y - box(g).min.y > 0.4);
    expect(tall.length).toBeGreaterThan(0);
    for (const g of tall) {
      const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
      const b = box(g);
      const at = (y: number): number => Math.max(...Array.from({ length: p.count }, (_, i) => (Math.abs(p.getY(i) - y) < 0.001 ? c.getX(i) : 0)));
      expect(at(b.min.y)).toBeLessThan(at(b.max.y) * 0.93);
      expect(at(b.max.y) * WINDOWS.drapeLit.night).toBeLessThan(0.75);
    }
  });
  it('nor are the walls of a lit room one flat white', () => {
    const walls = m.get('workLit')!.filter((g) => box(g).max.y - box(g).min.y > 1.9 && box(g).min.y > 4);
    expect(walls.length).toBeGreaterThan(6);
    for (const g of walls) {
      const c = Array.from(g.getAttribute('color').array).filter((_, i) => i % 3 === 0);
      expect(Math.min(...c)).toBeLessThan(Math.max(...c) * 0.7);
    }
  });
});

// Step 310: every room upstairs was an empty white box, or an empty dark one.
describe('somebody works in an office', () => {
  const m = parts(spec('concrete', 30, 30), 30);
  const up = (name: string): THREE.BufferGeometry[] => (m.get(name) ?? []).filter((g) => box(g).min.y > 4);
  const paint = (g: THREE.BufferGeometry): string => { const c = g.getAttribute('color'); const t = Math.max(c.getX(0), c.getY(0), c.getZ(0)) || 1; return [c.getX(0), c.getY(0), c.getZ(0)].map((v) => (v / t).toFixed(1)).join(); };
  it('people stand at some of the lit windows, indoors, and not at all of them', () => {
    // A head is a ball of no other size.
    const heads = up('workLit').filter((g) => { const b = box(g); const [w, h] = [b.max.x - b.min.x, b.max.y - b.min.y]; return w < 0.25 && w > 0.12 && Math.abs(h - 0.24) < 0.02; });
    const rooms = up('workLit').filter((g) => box(g).max.y - box(g).min.y > 1.9 && box(g).max.z - box(g).min.z < 0.01).length;
    expect(heads.length).toBeGreaterThan(1);
    expect(heads.length).toBeLessThan(rooms);
    for (const g of heads) expect(box(g).max.z).toBeLessThan(-0.2);
  });
  it('walls are not all one paint, and a screen has been left on in the dark', () => {
    const backs = up('workLit').filter((g) => box(g).max.y - box(g).min.y > 1.9 && box(g).max.z - box(g).min.z < 0.01);
    expect(new Set(backs.map(paint)).size).toBeGreaterThan(3);
    const screens = up('strip').filter((g) => { const b = box(g); return b.max.y - b.min.y > 0.2 && b.max.y - b.min.y < 0.4; });
    expect(screens.length).toBeGreaterThan(1);
  });
});

// Step 313: the ground floor of an office's side was a black slab with lines on it and a black grid.
describe("the back way into an office", () => {
  const side = { ...shop, id: 'side' } as const;
  const made = (w: number): Map<string, THREE.BufferGeometry[]> => parts(spec('concrete', 24, w, { shop: side }), w);
  const low = (m: Map<string, THREE.BufferGeometry[]>, name: string): THREE.Box3[] => (m.get(name) ?? []).map(box).filter((b) => b.max.y < 3.6);

  it('has a shutter hung back in its opening, not laid on the wall', () => {
    const slats = low(made(9.5), 'paint').filter((b) => b.max.x - b.min.x > 2.2 && b.max.y - b.min.y < 0.2);
    expect(slats.length).toBeGreaterThan(12);
    for (const s of slats) expect(s.max.z).toBeLessThan(0);
  });

  it('has a door with a lamp over it where there is room', () => {
    expect(low(made(9.5), 'lamp').length).toBe(1);
    expect(low(made(9.5), 'chrome').length).toBeGreaterThan(0);
    expect(low(made(4), 'lamp').length).toBe(1);
  });

  it('leaves a short end of wall plain', () => {
    expect(low(made(1.6), 'lamp').length).toBe(0);
  });
});

// Step 322: from along the street one sees a hall's side wall, and it was one blank white sheet.
describe('the side walls of an office hall', () => {
  const at = (hall: number): THREE.Box3[] => {
    const s = spec('concrete', 24, 14);
    const m = parts({ ...s, office: { ...s.office!, hall } }, 14);
    return [...(m.get('workLit') ?? [])].map(box).filter((b) => b.max.x < 0.4 && b.max.x - b.min.x < 0.05 && b.max.z - b.min.z > 0.3);
  };
  it('are in slabs, with a dressed bay, whatever the depth of the hall', () => {
    for (const deep of [2.2, 4.6]) {
      const slabs = at(deep);
      expect(slabs.length, `${deep}`).toBeGreaterThan(5);
      for (const b of slabs) {
        expect(b.min.z).toBeGreaterThanOrEqual(-deep - 0.001);
        expect(b.max.z).toBeLessThan(-0.15);
      }
    }
  });
});

// Step 340: at a sharp corner the side of the last shallow bay came out through the wall round it, a bare box on the pavement.
describe('the shallow bays of an office at a sharp corner', () => {
  const deepest = (pinch?: [number, number]): number => {
    const s = spec('concrete', 24, 14);
    const m = parts({ ...s, office: { ...s.office!, hall: undefined, given: undefined, pinch } }, 14);
    // How near the end of the front the back wall of a bay begins.
    return Math.min(...(m.get('workLit') ?? []).map(box).filter((b) => b.max.y < 3.4 && b.max.z < -1.7).map((b) => b.min.x));
  };
  it('draw in to the back as the building does', () => {
    expect(deepest()).toBeLessThan(0.7);
    expect(deepest([1.5, 0])).toBeGreaterThan(1.7);
  });
  it('have each its half of a corner', () => {
    // Two fronts of a building that lies to the north-west of its corner at 0, 0.
    const south = { a: [-10, 0], b: [0, 0] } as const;
    const east = { a: [0, 0], b: [0, -10] } as const;
    expect([nearerTo(south, east, -3, -1), nearerTo(east, south, -3, -1)]).toEqual([true, false]);
    expect([nearerTo(south, east, -1, -3), nearerTo(east, south, -1, -3)]).toEqual([false, true]);
  });
});

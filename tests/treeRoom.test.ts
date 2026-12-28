import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { withPeopleStreets } from '../src/map/peopleStreet';
import { STAGE } from '../src/map/stage';
import { withTreeRoom } from '../src/map/treeRoom';
import type { CollisionData, NavData, NavProp } from '../src/map/types';
import { farCrown, treeKind, treeRise, treeScale } from '../src/slice/tree';

// GFX-MAP, step 277: a tree on a narrow pavement grew through the front beside it, its leaves in the rooms.
const house = { y0: 0, y1: 12, ring: [0, 0, 20, 0, 20, 10, 0, 10] };
const road = (z: number) => ({ nodes: [], edges: [{ a: 0, b: 1, points: [[-50, z], [50, z]], name: '', class: 'residential', width: 6 }] });
const map = (props: NavProp[], z = -8): [NavData, CollisionData] => [{ props, roads: road(z) } as unknown as NavData, { walls: [house] } as unknown as CollisionData];
const half = (p: NavProp, i: number): number => (treeScale(i, p.room) * GFX.tree.crown * GFX.tree.kinds[treeKind(i)]!.wide) / 2;

describe('a tree beside a house', () => {
  const at = (z: number, roadAt = -8): NavProp => withTreeRoom(...map([{ type: 'tree', x: 10, z }], roadAt)).props[0]!;
  it('is no wider than there is room for', () => {
    const p = at(-2.2);
    expect(p.z).toBe(-2.2);
    expect(half(p, 0)).toBeLessThan(2.2);
    expect(half(p, 0)).toBeGreaterThan(1.3);
  });
  // Step 290: it was narrowed and left as tall, a green plank eight metres high.
  it('is the shorter for being narrow: a young tree, not a plank', () => {
    for (const i of [0, 1, 2, 5, 9]) {
      const [wide, high] = [treeScale(i, 1.2) / treeScale(i), treeRise(i, 1.2) / treeRise(i)];
      expect(wide).toBeLessThan(0.75);
      expect(high).toBeLessThan(0.9);
      expect(high).toBeGreaterThan(wide);
      expect(treeRise(i, 20)).toBe(treeRise(i));
      const top = (room?: number): number => Math.max(...farCrown(i, room).map((c) => c.y + c.up));
      expect(top(1.2) / top()).toBeCloseTo(high, 5);
    }
  });
  it('is as it was where there is room enough', () => expect(treeScale(0, at(-6, -20).room)).toBe(treeScale(0)));
  it('stands a little further out if it stood against the wall, but not in the road', () => {
    const p = at(-0.4);
    expect(p.z).toBeLessThan(-1.2);
    expect(-0.4 - p.z).toBeLessThanOrEqual(GFX.tree.room.move + 1e-6);
    expect(p.x).toBeCloseTo(10, 6);
    // The kerb is at -1 here.
    expect(at(-0.4, -4).z).toBeGreaterThan(-1);
  });
  it('and nothing else is touched', () => {
    const props: NavProp[] = [{ type: 'lamp', x: 10, z: -0.4 }, { type: 'tree', x: 10, z: -9 }];
    expect(withTreeRoom(...map(props)).props[0]).toEqual(props[0]);
  });
});

const DIR = `public/${STAGE.mapDir}`;
describe.skipIf(!existsSync(`${DIR}/nav.json`))('the trees of the map', () => {
  const read = <T,>(f: string): T => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as T;
  it('are hardly ever in a wall', () => {
    const col = read<CollisionData>('collision.json');
    const props = withTreeRoom(withPeopleStreets(read<NavData>('nav.json')), col).props;
    let [all, deep] = [0, 0];
    props.forEach((p, i) => {
      if (p.type !== 'tree') return;
      all++;
      if (p.room !== undefined && half(p, i) - p.room > 0.3) deep++;
    });
    expect(all).toBeGreaterThan(100);
    expect(deep / all).toBeLessThan(0.05);
  });
});

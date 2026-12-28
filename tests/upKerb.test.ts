import { describe, expect, it } from 'vitest';
import { UP_KERB } from '../src/config';
import type { CollisionData, NavData, NavProp } from '../src/map/types';
import { paving, upKerb } from '../src/map/upKerb';

// GFX-MAP, step 516: the drawn kerb is not everywhere where half a street's width says. Trees had their iron grilles over the red lines, and lamps and signs stood in the lane.
describe('what belongs on the pavement stands on it', () => {
  // Paving south of z = 0 and a house from z = 6.
  const quad = (x0: number, z0: number, x1: number, z1: number, y = 0.14): number[] => [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1];
  const on = paving(new Float32Array([...quad(-50, 0, 50, 8), ...quad(-50, -20, 50, -10, 0)]));
  const col = { walls: [{ y0: 0, y1: 9, ring: [-50, 6, 50, 6, 50, 12, -50, 12] }] } as unknown as CollisionData;
  const put = (props: NavProp[], walks: number[] = []): NavProp[] =>
    upKerb({ props, pavements: { edges: walks.map((z) => ({ kind: 'pavement', points: [[-50, z], [50, z]] })) } } as unknown as NavData, col, on).props;
  it('knows paving from road', () => {
    expect([on(3, 1), on(-20, 7.9), on(3, -1), on(3, -15)]).toEqual([true, true, false, false]);
  });
  it('a tree is moved in from the kerb by no more than it takes, for its whole grille to lie on stone', () => {
    const [t] = put([{ type: 'tree', x: 4, z: 0.4 }]);
    expect(t!.x).toBeCloseTo(4, 5);
    expect(t!.z).toBeGreaterThanOrEqual(UP_KERB.half.tree! - 1e-6);
    expect(t!.z).toBeLessThan(UP_KERB.half.tree! + UP_KERB.step + 1e-6);
  });
  it('a lamp in the lane goes up, and one on the pavement stays the very same', () => {
    const lamp: NavProp = { type: 'lamp', x: 9, z: 2, h: 1 };
    const [a, b] = put([{ type: 'lamp', x: 0, z: -0.3 }, lamp]);
    expect(a!.z).toBeGreaterThan(0);
    expect(b).toBe(lamp);
  });
  it('what is meant for the road stays there, and so does what is too far from any paving', () => {
    const props: NavProp[] = [{ type: 'keepleft', x: 0, z: -0.3 }, { type: 'bench', x: 4, z: -5 }, { type: 'planter', x: 8, z: -0.2, y: 0 }];
    expect(put(props)).toEqual(props);
  });
  it('nor is anything put on another, or where people walk', () => {
    const [a] = put([{ type: 'lamp', x: 0, z: -0.3 }, { type: 'bin', x: 0, z: 0.3 }]);
    expect(Math.hypot(a!.x, a!.z - 0.3)).toBeGreaterThan(UP_KERB.apart - 1e-6);
    const [t] = put([{ type: 'tree', x: 0, z: 0.4 }], [1]);
    expect(Math.abs(t!.z - 1)).toBeGreaterThanOrEqual(0.4);
  });
});

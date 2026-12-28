import { describe, expect, it } from 'vitest';
import type { NavProp } from '../src/map/types';
import { meets, withTidyProps } from '../src/map/tidy';
import { NAV } from './harness';

// GFX-MAP, step 208: the map's own data puts bins in benches, benches in benches and a lamp in a phone box.
const stages = [['the West End', NAV]] as const;
const pairs = (props: readonly NavProp[]): [NavProp, NavProp][] => props.flatMap((p, i) => props.slice(0, i).filter((q) => meets(p, q)).map((q): [NavProp, NavProp] => [p, q]));

describe.each(stages)('things standing in one another in %s', (_, nav) => {
  const tidy = withTidyProps(nav);
  it('there are some in the data, and none left (two phone boxes may touch)', () => {
    expect(pairs(nav.props).length).toBeGreaterThan(8);
    expect(pairs(tidy.props).filter(([a, b]) => a.type !== 'phone_box' || b.type !== 'phone_box')).toEqual([]);
  });
  it('few are lost, nothing that says anything among them, and the data is left as it was', () => {
    const n = (list: readonly NavProp[], t: string): number => list.filter((p) => p.type === t).length;
    expect(nav.props.length - tidy.props.length).toBeLessThan(35);
    for (const t of ['phone_box', 'post_box', 'signal', 'belisha', 'bus_stop', 'station', 'tree', 'fingerpost']) expect(n(tidy.props, t), t).toBe(n(nav.props, t));
    expect(tidy.props.filter((p) => !nav.props.includes(p)).every((p) => p.type === 'bin')).toBe(true);
  });
});

it('a bin in a bench goes to its end', () => {
  const bench: NavProp = { type: 'bench', x: 10, z: 10, h: 0 };
  const out = withTidyProps({ ...NAV, props: [bench, { type: 'bin', x: 10.2, z: 10.1 }] }).props;
  expect(out[0]).toBe(bench);
  expect(out[1]!.type).toBe('bin');
  expect(Math.abs(out[1]!.x - 10)).toBeGreaterThan(1.1);
  expect(Math.hypot(out[1]!.x - 10, out[1]!.z - 10)).toBeLessThan(1.5);
});

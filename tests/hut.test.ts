import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { STAGE } from '../src/map/stage';
import type { NavData } from '../src/map/types';
import { hut } from '../src/slice/hut';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 163: the timbered hut in the middle of Soho Square was a white drum with lines on it.
const ring: [number, number][] = [[-3.5, -1.5], [-1.5, -3.5], [1.5, -3.5], [3.5, -1.5], [3.5, 1.5], [1.5, 3.5], [-1.5, 3.5], [-3.5, 1.5]];
const built = (): { name: string; at: number[][] }[] => {
  const k = new Kit();
  hut(k, { dim: 'dim', lit: 'lit' }, () => 'sign', ring);
  return k.pack(false).map((m) => ({ name: m.name, at: Array.from({ length: m.position.length / 3 }, (_, i) => Array.from(m.position.slice(i * 3, i * 3 + 3))) }));
};

describe('the hut in Soho Square', () => {
  const parts = built();
  const all = parts.flatMap((p) => p.at);
  const wide = (y0: number, y1: number, names: string[]): number => parts.filter((p) => names.includes(p.name)).flatMap((p) => p.at).reduce((m, q) => (q[1]! >= y0 && q[1]! <= y1 ? Math.max(m, q[0]!) : m), 0);
  it('has an upper floor that stands out over the ground floor, and eaves over that', () => {
    const H = GFX.hut;
    const [low, up] = [wide(1, 2, ['timber']), wide(H.floor + 0.6, H.eaves - 0.4, ['timber'])];
    expect(up).toBeGreaterThan(low + H.jetty * 0.6);
    expect(wide(H.eaves - 0.3, H.eaves + 0.3, ['terracotta'])).toBeGreaterThan(up + 0.15);
  });
  it('keeps to its own ground at the height of a rider', () => {
    for (const [x, y, z] of all) if (y! < 2.2) expect(Math.max(Math.abs(x!), Math.abs(z!)), `at ${y}`).toBeLessThan(3.5 + 0.4);
  });
  it('has a door, glass, a pointed roof and a vane, and is not dear', () => {
    expect(parts.map((p) => p.name)).toEqual(expect.arrayContaining(['timber', 'terracotta', 'brass', 'sign']));
    expect(all.reduce((m, q) => Math.max(m, q[1]!), 0)).toBeGreaterThan(GFX.hut.peak);
    expect(all.length / 3).toBeLessThan(14000);
  });
  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('and the map leaves its place for it', () => {
    const l = (JSON.parse(readFileSync(NAV, 'utf8')) as NavData).landmarks!.find((q) => q.id === 'hut')!;
    expect(Math.hypot(l.x - 211.4, l.z + 142.8)).toBeLessThan(1);
    expect(l.ring!.length).toBe(16);
  });
});

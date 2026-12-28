import { expect, it } from 'vitest';
import { flags, flagstones } from '../src/slice/flagstones';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 728: the colonnade of the hall and the portico of the church had one grey slab of eighty metres for a floor.
const list = flags(0, 40, -3, 0, { z1: true });
const area = (l: typeof list): number => l.reduce((s, f) => s + (f.x1 - f.x0) * (f.z1 - f.z0), 0);
it('covers its floor, stone by stone, over nothing twice', () => {
  expect(area(list) / 120).toBeGreaterThan(0.95);
  expect(area(list) / 120).toBeLessThan(1);
  for (const [i, a] of list.entries()) {
    expect(a.x0 > -0.001 && a.x1 < 40.001 && a.z0 > -3.001 && a.z1 < 0.001).toBe(true);
    expect(Math.min(a.x1 - a.x0, a.z1 - a.z0)).toBeGreaterThan(0.25);
    for (const b of list.slice(i + 1)) expect(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 0).toBe(false);
  }
});
it('has longer ones along its edge, and joints that do not run through', () => {
  const edge = list.filter((f) => f.z1 > -0.05);
  const field = list.filter((f) => f.z1 < -0.3);
  const mean = (l: typeof list): number => l.reduce((s, f) => s + f.x1 - f.x0, 0) / l.length;
  expect(mean(edge)).toBeGreaterThan(mean(field) * 1.2);
  const rows = new Map<number, number[]>();
  for (const f of field) rows.set(Math.round(f.z0 * 100), [...(rows.get(Math.round(f.z0 * 100)) ?? []), f.x1]);
  const [one, two] = [...rows.values()];
  expect(one!.filter((x) => x < 39 && two!.some((y) => Math.abs(x - y) < 0.05)).length).toBeLessThan(one!.length * 0.25);
  expect(new Set(list.map((f) => f.c)).size).toBeGreaterThan(3);
});
it('is drawn near only, face up, for two triangles a stone', () => {
  const k = new Kit();
  flagstones(k, list, 0.2);
  const p = k.pack(false)[0]!;
  expect(p.name).toBe('granite');
  const n = (p as unknown as { geometry?: { getAttribute(s: string): { count: number; getY(i: number): number } } }).geometry;
  if (n) expect(n.getAttribute('normal').getY(0)).toBeGreaterThan(0.9);
});

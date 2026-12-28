import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { atOnce, inParts } from '../src/core/breathe';
import { MISSIONS } from '../src/sim/missions';

/** Every file the page has before it asks for the game, by what each imports (types are not fetched). */
function fetched(from: string, seen = new Set<string>()): Set<string> {
  if (seen.has(from)) return seen;
  seen.add(from);
  if (!from.endsWith('.ts')) return seen;
  for (const m of readFileSync(from, 'utf8').matchAll(/^import (?!type )(?:[^'"]*? from )?['"]([^'"]+)['"]/gm)) {
    const to = m[1]!;
    if (to.startsWith('.')) fetched(resolve(dirname(from), to.endsWith('.json') ? to : `${to}.ts`), seen);
    else seen.add(to);
  }
  return seen;
}

describe('the title, there before the game (LOAD)', () => {
  it('fetches neither Three, nor physics, nor sound', () => {
    const all = [...fetched(resolve('src/main.ts'))];
    expect(all.length).toBeGreaterThan(15);
    expect(all.filter((f) => !f.startsWith('/'))).toEqual([]);
    expect(all.filter((f) => /src\/(slice|render(?!\/resolution)|gfx|people|physics|audio)\//.test(f))).toEqual([]);
    expect(all.some((f) => f.endsWith('core/Game.ts'))).toBe(false);
  });

  it('has a picture for a wide screen and an upright one, small enough to be there at once', () => {
    const page = readFileSync('index.html', 'utf8');
    for (const f of ['wide', 'tall']) {
      expect(page).toContain(`./assets/title/${f}.jpg`);
      expect(readFileSync(`public/assets/title/${f}.jpg`).length).toBeLessThan(300_000);
    }
  });

  it('offers everything there is to play', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(['tutorial', 'free', 'versus']);
  });

  it('builds in parts what it would in one go', async () => {
    function* make(): Generator<void, number[]> {
      const l: number[] = [];
      for (let i = 0; i < 5; i++) {
        yield;
        l.push(i);
      }
      return l;
    }
    expect(await inParts(make())).toEqual(atOnce(make()));
    function* broken(): Generator<void, void> {
      yield;
      throw new Error('lost');
    }
    await expect(inParts(broken())).rejects.toThrow('lost');
  });
});

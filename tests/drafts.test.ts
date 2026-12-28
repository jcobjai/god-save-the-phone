import { readFileSync } from 'node:fs';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import type { NavData } from '../src/map/types';
import { buildDressing } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';

// GFX-MAP, step 446: what the far trees and the street's things are put together in (nine numbers a corner, 375 MB of them) was
// kept as long as the lamps could be lit, and the browser went through every one each time it swept: a frame of 160 to 350 ms.
it('lets go of what it was put together in', async () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc') as () => void;
  const all = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
  const nav = { ...all, props: all.props.slice(0, 400) };
  const drafts: WeakRef<TileSoup>[] = [];
  const seen = new WeakSet<TileSoup>();
  const was = TileSoup.prototype.frame;
  TileSoup.prototype.frame = function (...a) {
    if (!seen.has(this)) {
      seen.add(this);
      drafts.push(new WeakRef(this));
    }
    was.apply(this, a);
  };
  const dressing = buildDressing(nav);
  TileSoup.prototype.frame = was;
  expect(drafts.length).toBeGreaterThan(5);
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 0));
    gc();
  }
  expect(drafts.filter((d) => d.deref()).length).toBe(0);
  // (And it is still there to be lit.)
  dressing.setLamps(1);
  expect(dressing.root.children.length).toBeGreaterThan(5);
}, 20_000);

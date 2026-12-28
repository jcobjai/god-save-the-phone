/**
 * GFX-CIRCUS: the old picture against the new at Oxford Circus, in headless Chrome at 2560 x 1600 (the same set-up as
 * `npm run bench`): whole frames timed with a forced GPU read-back, and a still of each into `playtest/gfx-circus/`.
 *
 *   npx tsx scripts/gfx-bench.ts            every view and time of day
 *   npx tsx scripts/gfx-bench.ts --quick    day only
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const PORT = Number(process.env.BENCH_PORT ?? 5197);
const SURVEY = process.argv.includes('--survey');
const OUT = SURVEY ? 'playtest/gfx-survey' : 'playtest/gfx-circus';
const CIRCUS = {
  // Oxford Street, riding west into the Circus and the low sun.
  approach: { x: -440, z: -139, heading: -1.4 },
  // In the junction, looking at the south-east corner.
  junction: { x: -466, z: -146, heading: 2.2 },
  // From Regent Street, looking north across it.
  regent: { x: -464, z: -112, heading: 0.1 },
  // GFX-MAP: away from the Circus. Soho (Old Compton Street's hand-built stretch 70 m off), in that stretch, Chinatown, Carnaby.
  soho: { x: 244, z: 8, heading: 3.03 },
  compton: { x: 285, z: 78, heading: 1.35 },
  gerrard: { x: 262, z: 261, heading: 1.2 },
  carnaby: { x: -233, z: 115, heading: -0.45 },
} as const;
/** `--survey` (GFX-MAP): the new picture only, at streets across the map, to look for what the Circus has and they have not. */
const ACROSS = {
  'tottenham-court-road': { x: 334.4, z: -285.9, heading: -0.25 }, 'oxford-street-east': { x: 299.2, z: -265.8, heading: -1.63 }, 'soho-square': { x: 260.6, z: -126.5, heading: 3.09 },
  'great-marlborough-street': { x: -169.7, z: -77.1, heading: 1.17 }, 'berwick-street': { x: -10.8, z: -20.4, heading: 2.67 }, 'poland-street': { x: -72.8, z: 53.1, heading: -0.28 },
  'brewer-street': { x: 95.2, z: 179.8, heading: 0.91 }, 'lexington-street': { x: 19.9, z: 237.9, heading: -0.66 }, 'golden-square': { x: -94.3, z: 265.7, heading: -2.17 },
  junction: CIRCUS.junction,
} as const;
const VIEWS: Record<string, { x: number; z: number; heading: number }> = SURVEY ? ACROSS : CIRCUS;
const TAGS = (SURVEY ? [['new', true, 0]] : [['old', false, 1], ['new-full', true, 1], ['new', true, 0]]) as readonly (readonly [string, boolean, number])[];
const NOMERGE = process.argv.includes('--nomerge');
const NOSIDES = process.argv.includes('--nosides');
const TIMES = process.argv.includes('--quick') ? ['day'] : ['day', 'dusk', 'night'];

interface Dev {
  __game: {
    running: boolean; pause: () => void; snapView: boolean; mode: string; bustedTimer: number;
    settings: { timeMode: string; resolution: number }; applySettings: () => void; startMission: (id: string) => void;
    bike: { placeAt: (s: object) => void };
    gameplay: { peds: { refill: () => void } };
  };
  __gfx: { measure: (g: unknown, frames?: number, warm?: number) => { avg: number; p95: number; calls: number; tris: number; mainTris: number; shadowTris: number }; state: { on: boolean; scale: number } };
}

mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const rows: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await page.addInitScript({ content: 'window.__name = (f) => f;' });
  // `--nomerge`: a mesh a material again (GFX-MAP), to compare; stills go beside the others as `<name>-nomerge.jpg`.
  await page.goto(`http://localhost:${PORT}/${NOMERGE ? '?nomerge' : NOSIDES ? '?nosides' : ''}`);
  await page.waitForFunction(() => '__game' in window && '__gfx' in window, undefined, { timeout: 120_000 });
  for (const time of TIMES)
    for (const [name, at] of Object.entries(VIEWS))
      for (const [tag, on, scale] of TAGS) {
        const m = await page.evaluate(
          ({ time, at, on, scale }) => {
            const w = window as unknown as Dev;
            const g = w.__game;
            g.pause = () => undefined;
            g.running = false;
            g.settings.timeMode = time;
            g.settings.resolution = 0;
            g.applySettings();
            if (g.mode !== 'playing') g.startMission('free');
            w.__gfx.state.on = on;
            // 0: whatever share of the screen the game ships with (`GFX.scale`).
            if (!('scale0' in w)) (w as unknown as { scale0: number }).scale0 = w.__gfx.state.scale;
            w.__gfx.state.scale = scale || (w as unknown as { scale0: number }).scale0;
            g.bike.placeAt(at);
            g.gameplay.peds.refill();
            g.snapView = true;
            g.bustedTimer = 0;
            // The street fronts are built a few ms a frame: measure the street once they are all there, not the building of it.
            const town = (g as unknown as { slice?: { town?: { busy: boolean } } }).slice?.town;
            let waited = 0;
            for (; waited < 40 && on && (waited === 0 || town?.busy); waited++) w.__gfx.measure(g, 1, 60);
            return { ...w.__gfx.measure(g, 240, 240), waited: waited * 60, busy: !!town?.busy };
          },
          { time, at, on, scale },
        );
        await page.screenshot({ path: `${OUT}/${name}-${time}-${tag}${NOMERGE ? '-nomerge' : ''}.jpg`, type: 'jpeg', quality: 85 });
        const row = `${time.padEnd(5)} ${name.padEnd(SURVEY ? 25 : 9)} ${tag.padEnd(8)}  ${m.avg.toFixed(1).padStart(5)} ms avg  ${m.p95.toFixed(1).padStart(5)} p95  ${String(m.calls).padStart(5)} calls  ${(m.tris / 1e6).toFixed(1).padStart(5)}M tris (view ${(m.mainTris / 1e6).toFixed(1)}M, shadows ${(m.shadowTris / 1e6).toFixed(1)}M)`;
        if (m.waited > 60 || m.busy) console.log(`      (waited ${m.waited} frames for the street fronts${m.busy ? '; still building' : ''})`);
        rows.push(row);
        console.log(row);
      }
} finally {
  await browser.close();
  await server.close();
}

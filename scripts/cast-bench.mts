/**
 * PEOPLE-REAL: what the crowd costs, old people against new, in the same page: the same place, the same sim, a forced GPU
 * read-back each frame (`__gfx.measure`). Old and new in turn, five times each, so a busy machine shows up as rounds that disagree.
 *
 *   npx tsx scripts/cast-bench.mts <folder for stills> [view ...]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const VIEWS = { junction: [-466, -146, 2.2], compton: [285, 78, 1.35], oxford: [-440, -139, -1.4] } as const;
const [out, ...ask] = process.argv.slice(2);
const PORT = Number(process.env.BENCH_PORT ?? 5215);
mkdirSync(out!, { recursive: true });
const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error', cacheDir: process.env.VITE_CACHE });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const errors = new Set<string>();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.add(e.message));
  await page.addInitScript({ content: 'window.__name = (f) => f;' });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => '__game' in window && '__gfx' in window, undefined, { timeout: 120_000 });
  for (const [name, [x, z, heading]] of Object.entries(VIEWS)) {
    if (ask.length && !ask.includes(name)) continue;
    // The same street, the same people, the same moment: a second as they were, a second as they are, in turn.
    const rows = await page.evaluate(
      ({ x, z, heading }) => {
        const w = window as any;
        const g = w.__game;
        g.running = false;
        g.pause = () => undefined;
        g.settings.timeMode = 'day';
        g.applySettings();
        if (g.mode !== 'playing') g.startMission('free');
        g.hud.setVisible(false);
        const { cast, people } = g.figures;
        g.bike.placeAt({ x, z, heading });
        g.gameplay.peds.refill();
        g.snapView = true;
        for (const real of [true, false]) {
          cast.on = real;
          for (let k = 0; k < 12; k++) { w.__gfx.measure(g, 1, 20); people.settle(); }
        }
        const sum: any = { old: { ms: [], p95: [], calls: 0, tris: 0, cpu: [] }, new: { ms: [], p95: [], calls: 0, tris: 0, cpu: [] } };
        for (let round = 0; round < 10; round++) {
          const real = round % 2 === 1;
          const at = sum[real ? 'new' : 'old'];
          cast.on = real;
          const q = w.__gfx.measure(g, 10, 6);
          // The browser hands frames out at the screen's own pace: drawn five to a read-back, what they cost shows.
          const gl = g.view.renderer.getContext();
          const px = new Uint8Array(4);
          const each: number[] = [];
          for (let k = 0; k < 10; k++) {
            const t0 = performance.now();
            for (let f = 0; f < 5; f++) { g.simStep(); g.updateView(1 / 60); g.handleEvents(); g.view.render(); }
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            each.push((performance.now() - t0) / 5);
          }
          each.sort((a, b) => a - b);
          at.ms.push(each[5]!); at.p95.push(each[9]!); at.calls = q.calls; at.tris = q.tris;
          const t = performance.now();
          for (let k = 0; k < 40; k++) g.updateView(1 / 60);
          at.cpu.push((performance.now() - t) / 40);
          at.who = `sculpted ${people.drawn}, cast ${cast.drawn} ${JSON.stringify(cast.levels)}`;
        }
        const show = (v: number[]) => v.map((n) => n.toFixed(1)).join(' ');
        return Object.entries(sum).map(([k, a]: [string, any]) => `${k}  ms a frame ${show(a.ms)} | worst ${show(a.p95)} | ${a.calls} calls ${(a.tris / 1e6).toFixed(2)}M tris | view code ${a.cpu.map((n: number) => n.toFixed(2)).join(' ')} | ${a.who}`);
      },
      { x, z, heading },
    );
    for (const r of rows) console.log(name.padEnd(9), r);
    for (const real of [false, true]) {
      await page.evaluate((real) => {
        const g = (window as any).__game;
        g.figures.cast.on = real;
        for (let i = 0; i < 40; i++) { g.updateView(1 / 60); g.figures.people.settle(); }
        for (let i = 0; i < 3; i++) { g.updateView(1 / 60); g.view.render(); }
      }, real);
      await page.screenshot({ path: `${out}/ride-${name}-${real ? 'new' : 'old'}.png` });
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log('errors:', [...errors].slice(0, 6));
process.exit(0);

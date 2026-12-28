/**
 * PEOPLE-REAL: stills of staged moments with the cast from life, or without.
 *
 *   npx tsx scripts/cast-shots.mts <folder> [--old] [scene ...]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { SCENES } from './lib/sceneList';

const [out, ...rest] = process.argv.slice(2);
const old = rest.includes('--old');
const names = rest.filter((n) => !n.startsWith('--'));
const PORT = Number(process.env.SCENES_PORT ?? 5214);
mkdirSync(out!, { recursive: true });
const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error', cacheDir: process.env.VITE_CACHE });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors = new Set<string>();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.add(e.message));
  page.on('console', (m) => (m.type() === 'error' || /cast:|warm:/.test(m.text())) && errors.add(m.text().slice(0, 1500)));
  await page.addInitScript({ content: 'window.__name = (f) => f;' });
  await page.goto(`http://localhost:${PORT}/${old ? '?cast=0' : ''}`);
  await page.waitForFunction(() => '__game' in window, undefined, { timeout: 120_000 });
  for (const name of names) {
    const s = SCENES.find((q) => q.name === name);
    if (!s) throw new Error(`no scene ${name}`);
    const said = await page.evaluate(
      ({ body, time }) => {
        const g = (window as any).__game;
        g.running = false;
        g.pause = () => undefined;
        g.settings.timeMode = time;
        g.applySettings();
        g.startMission('free');
        const step = (n: number) => { for (let i = 0; i < n; i++) { g.simStep(); g.updateView(1 / 60); g.handleEvents(); g.updateHud(1 / 60); } };
        const place = (x: number, z: number, heading: number) => { g.bike.setSpawn({ x, z, heading }); g.bike.placeAt({ x, z, heading }); g.snapView = true; g.gameplay.peds.refill(); };
        const look = (x: number, y: number, z: number, h: number, p: number) => { if (g.cameraMode === 'chase') g.toggleFlyCam(); g.flyCam.setPose(x, y, z, h, p); };
        const said = new Function('g', 'step', 'place', 'look', body)(g, step, place, look);
        for (let i = 0; i < 3; i++) { g.updateView(1 / 60); g.view.render(); }
        return String(said ?? '');
      },
      { body: s.body, time: s.time },
    );
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(name, said);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log('errors:', [...errors].slice(0, 6));
process.exit(0);

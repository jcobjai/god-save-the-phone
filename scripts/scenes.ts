/**
 * Staged gameplay moments in headless Chrome (HUD included): each scene sets up the dev build through `window.__game`,
 * steps the sim by hand, and writes playtest/scenes/<name>.png.
 *
 *   npm run scenes                 every scene
 *   npm run scenes -- --only tea   scenes whose name contains "tea"
 *   npm run scenes -- --only dials the Seven Dials and Covent Garden stage's (each scene says its stage)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { SCENES } from './lib/sceneList';

const PORT = Number(process.env.SCENES_PORT ?? 5198);
const at = process.argv.indexOf('--only');
const only = at > 0 ? process.argv[at + 1] : undefined;

const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors: string[] = [];
try {
  mkdirSync('playtest/scenes', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text());
  });
  await page.addInitScript({ content: 'window.__name = (f) => f;' });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => '__game' in window, undefined, { timeout: 60_000 });
  let stage = 'soho';
  for (const scene of SCENES) {
    if (only && !scene.name.includes(only)) continue;
    if ((scene.stage ?? 'soho') !== stage) {
      stage = scene.stage ?? 'soho';
      await page.goto(`http://localhost:${PORT}/${stage === 'soho' ? '' : `?stage=${stage}`}`);
      await page.waitForFunction(() => '__game' in window, undefined, { timeout: 60_000 });
    }
    const note = await page.evaluate(
      ({ body, time }) => {
        const g = (window as never as { __game: Record<string, unknown> }).__game as Record<string, any>;
        g.running = false;
        g.pause = () => undefined;
        g.settings.timeMode = time;
        g.applySettings();
        g.startMission('free');
        const step = (n: number): void => {
          for (let i = 0; i < n; i++) {
            g.simStep();
            g.updateView(1 / 60);
            g.handleEvents();
            g.updateHud(1 / 60);
          }
        };
        const place = (x: number, z: number, heading: number): void => {
          g.bike.setSpawn({ x, z, heading });
          g.bike.placeAt({ x, z, heading });
          g.snapView = true;
          g.gameplay.peds.refill();
        };
        const look = (x: number, y: number, z: number, heading: number, pitch: number): void => {
          if (g.cameraMode === 'chase') g.toggleFlyCam();
          g.flyCam.setPose(x, y, z, heading, pitch);
        };
        const out = new Function('g', 'step', 'place', 'look', body)(g, step, place, look) as unknown;
        g.updateView(1 / 60);
        g.view.render();
        return String(out ?? '');
      },
      { body: scene.body, time: scene.time },
    );
    await page.evaluate(() => (window as never as { __game: { view: { render: () => void } } }).__game.view.render());
    if (scene.picture) {
      // Drawn and read in one go: the canvas alone, no HUD, 16 by 10 from its middle.
      const jpg = await page.evaluate(() => {
        const g = (window as never as { __game: Record<string, any> }).__game;
        g.view.render();
        const from = document.getElementById('game') as HTMLCanvasElement;
        const to = document.createElement('canvas');
        [to.width, to.height] = [640, 400];
        const w = from.height * 1.6;
        const c = to.getContext('2d')!;
        c.imageSmoothingQuality = 'high';
        c.drawImage(from, (from.width - w) / 2, 0, w, from.height, 0, 0, to.width, to.height);
        return to.toDataURL('image/jpeg', 0.82).split(',')[1]!;
      });
      mkdirSync('public/assets/howto', { recursive: true });
      writeFileSync(`public/assets/howto/${scene.picture}.jpg`, Buffer.from(jpg, 'base64'));
    }
    // Captions wipe on.
    if (scene.name.startsWith('hud-')) await page.waitForTimeout(900);
    await page.screenshot({ path: `playtest/scenes/${scene.name}.png` });
    console.log(`${scene.name}: ${note}`);
  }
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) {
  console.log(`page errors:\n${[...new Set(errors)].join('\n')}`);
  process.exitCode = 1;
}

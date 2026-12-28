/** The picture shown with a link to the game (`public/share.jpg`, 1200 x 630): the `howto-snatch` scene with the title on it. `npm run share-picture`. */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { SCENES } from './lib/sceneList';

const PORT = 5197;
const scene = SCENES.find((s) => s.name === 'howto-snatch')!;
const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.addInitScript({ content: 'window.__name = (f) => f;' });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => '__game' in window, undefined, { timeout: 60_000 });
  await page.evaluate((body) => {
    const g = (window as never as { __game: Record<string, any> }).__game;
    g.running = false;
    g.pause = () => undefined;
    g.settings.timeMode = 'day';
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
    new Function('g', 'step', 'place', 'look', body)(g, step, place, look);
    g.updateView(1 / 60);
    g.view.render();
    for (const el of document.body.children) if (el instanceof HTMLElement && el.id !== 'game') el.style.display = 'none';
    const name = document.createElement('div');
    name.innerHTML = '<span>GOD SAVE</span><span>THE PHONE</span>';
    name.style.cssText = 'position:fixed;left:48px;bottom:44px;display:grid;justify-items:start;font:600 92px/1.02 var(--display);letter-spacing:-0.02em';
    (name.children[0] as HTMLElement).style.cssText = 'padding:0 .16em .06em;color:#0b1433;background:#fff';
    (name.children[1] as HTMLElement).style.cssText = 'padding:0 .16em .06em;color:#fff;background:#b80f1e';
    document.body.append(name);
    g.view.render();
  }, scene.body);
  await page.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 86 });
} finally {
  await browser.close();
  await server.close();
}

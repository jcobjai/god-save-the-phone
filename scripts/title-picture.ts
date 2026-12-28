/** What stands behind the title until the street has been built (`public/assets/title/`): the title's own first view of it, on a wide screen and an upright phone. `npm run title-picture`. */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const PORT = 5196;
const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
mkdirSync('public/assets/title', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  for (const [name, width, height, query] of [['wide', 1600, 900, ''], ['tall', 720, 1564, '?touch']] as const) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.addInitScript({ content: 'window.__name = (f) => f;' });
    await page.goto(`http://localhost:${PORT}/${query}`);
    await page.waitForFunction(() => '__game' in window, undefined, { timeout: 90_000 });
    // (The fronts round the start are built by other threads after the title is up.)
    await page.waitForTimeout(8000);
    await page.evaluate(() => {
      const g = (window as never as { __game: Record<string, any> }).__game;
      g.running = false;
      g.showTitle();
      g.titleOrbit = 0;
      g.snapView = true;
      for (let i = 0; i < 30; i++) g.updateView(0);
      g.view.render();
      for (const el of document.body.children) if (el instanceof HTMLElement && el.id !== 'game') el.style.display = 'none';
      g.view.render();
    });
    await page.screenshot({ path: `public/assets/title/${name}.jpg`, type: 'jpeg', quality: 78 });
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}

/** MOBILE (D-055): the pictures of the street items a phone shows, which it has no time to take itself: `public/assets/items/`. `npm run item-pictures`, after a change to a model in `ItemView.ts` or to `ITEM_SHOTS`. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const PORT = 5198;
const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  await page.goto(`http://localhost:${PORT}/?touch=0`);
  await page.waitForFunction('window.__game && document.getElementById("loading").hidden', undefined, { timeout: 90_000 });
  const taken = (await page.evaluate('({ ...__game.hud.itemPictures })')) as Record<string, string>;
  mkdirSync('public/assets/items', { recursive: true });
  for (const [kind, url] of Object.entries(taken)) writeFileSync(`public/assets/items/${kind}.png`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  console.log(Object.keys(taken).join(' '));
} finally {
  await browser.close();
  await server.close();
}

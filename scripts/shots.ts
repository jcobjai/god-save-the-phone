/**
 * Screenshot self-check: boots the dev build in headless Chrome, waits for the city, hides the HUD and writes PNGs from
 * the fixed cameras in SHOTS (config.ts) at day, dusk and night, plus a still-camera stability figure.
 *
 *   npm run shots                  -> playtest/shots/<camera>-<time>.png
 *   npm run shots -- --out dir     another folder
 *   npm run shots -- --only circus,day   just matching shots
 *
 * Uses the installed Google Chrome through playwright-core (no browser download). Needs no network.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { SHOTS } from '../src/config';

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};
const out = arg('out') ?? 'playtest/shots';
const only = arg('only')?.split(',');
const PORT = 5198;

interface DevGame {
  running: boolean;
  pause: () => void;
  settings: { timeMode: string };
  applySettings: () => void;
  startMission: (id: string) => void;
  toggleFlyCam: () => void;
  cameraMode: string;
  bike: { placeAt: (s: object) => void };
  bikeView: { root: { visible: boolean } };
  gameplay: { peds: { refill: () => void } };
  flyCam: { setPose: (x: number, y: number, z: number, yaw: number, pitch: number) => void };
  simStep: () => void;
  updateView: (dt: number) => void;
  view: { render: () => void };
}

async function main(): Promise<void> {
  mkdirSync(out, { recursive: true });
  const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
  try {
    const page = await browser.newPage({ viewport: { width: SHOTS.width, height: SHOTS.height }, deviceScaleFactor: 1 });
    // tsx names inner functions with a helper the page does not have.
    await page.addInitScript({ content: 'window.__name = (f) => f;' });
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => '__game' in window, undefined, { timeout: 60_000 });
    await page.addStyleTag({ content: '.hud, #menu, #debug { display: none !important; }' });
    await page.evaluate(() => {
      const g = (window as unknown as { __game: DevGame }).__game;
      g.pause = () => undefined;
      g.startMission('free');
      g.running = false; // frames are stepped by hand from here on
    });
    await page.waitForTimeout(300);

    const pose = (cam: { x: number; y: number; z: number; heading: number; pitch: number }, time: string, side: number, ticks: number): Promise<void> =>
      page.evaluate(
        ({ cam, time, side, ticks }) => {
          const g = (window as unknown as { __game: DevGame }).__game;
          g.settings.timeMode = time;
          g.applySettings();
          if (ticks > 0) {
            // People and traffic gather round the bike, so park it (out of shot) near the camera.
            g.bike.placeAt({ x: cam.x - Math.sin(cam.heading) * 6, z: cam.z + Math.cos(cam.heading) * 6, heading: cam.heading });
            g.gameplay.peds.refill();
            for (let i = 0; i < ticks; i++) g.simStep();
          }
          if (g.cameraMode !== 'fly') g.toggleFlyCam();
          g.flyCam.setPose(cam.x + Math.cos(cam.heading) * side, cam.y, cam.z + Math.sin(cam.heading) * side, cam.heading, cam.pitch);
          g.updateView(0);
          g.view.render();
        },
        { cam, time, side, ticks },
      );
    /** Share of pixels that jump by more than 24/255 between two PNGs. */
    const changed = (a: Buffer, b: Buffer): Promise<number> =>
      page.evaluate(
        async ([x, y]) => {
          const read = async (s: string): Promise<Uint8ClampedArray> => {
            const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
            const c = new OffscreenCanvas(bm.width, bm.height);
            const ctx = c.getContext('2d')!;
            ctx.drawImage(bm, 0, 0);
            return ctx.getImageData(0, 0, bm.width, bm.height).data;
          };
          const [p, q] = [await read(x!), await read(y!)];
          let n = 0;
          for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i]! - q[i]!), Math.abs(p[i + 1]! - q[i + 1]!), Math.abs(p[i + 2]! - q[i + 2]!)) > 24) n++;
          return n / (p.length / 4);
        },
        [a.toString('base64'), b.toString('base64')],
      );

    for (const [name, cam] of Object.entries(SHOTS.cameras)) {
      for (const time of SHOTS.times) {
        const id = `${name}-${time}`;
        if (only && !only.every((o) => id.includes(o))) continue;
        await pose(cam, time, 0, 240);
        const shot = await page.screenshot({ path: `${out}/${id}.png` });
        const moved: string[] = [];
        for (const d of SHOTS.dolly) {
          await pose(cam, time, d, 0);
          const next = await page.screenshot(d === SHOTS.dolly[1] ? { path: `${out}/${id}-dolly.png` } : {});
          moved.push(`${(d * 100).toFixed(0)} cm: ${((await changed(shot, next)) * 100).toFixed(2)}%`);
        }
        console.log(`${id}.png  pixels that jump after a sideways step of ${moved.join(', ')}`);
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();

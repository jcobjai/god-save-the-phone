/**
 * The 60 fps harness (PERF-A). Headless Chrome, dev server, native resolution. Every stepped frame is timed whole: sim tick, view
 * update, HUD, render, then a forced GPU read-back. The stepped runs follow the same path with the same seed, so two commits can
 * be compared: draw calls, triangles and people are the same every time, milliseconds nearly so.
 *
 * Draw calls and triangles are the main view's: the game scene drawn once from the game camera. Shadow maps, contact shading's
 * normal pass and post are counted apart ("whole frame"); `info.render` alone adds them all up (PERF-A, counters). Each stepped
 * run checks its last frame against one plain render by hand.
 *
 *   npm run bench            all rows, checked against the budget (exit code 1 if it is broken)
 *   npm run bench -- --quick the fixed views only
 *   STAGE=dials npm run bench   at Seven Dials: parked at its first place, riding its main street
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const PORT = Number(process.env.BENCH_PORT ?? 5198);

/** Where each district is measured: parked, and the street ridden up and down (sorted west to east). */
const SETUPS = {
  soho: { query: '', where: 'Oxford Circus', street: 'Oxford Street', park: { x: -262, z: -160, heading: 1.43 }, start: { x: -440, z: -139, heading: 1.4 }, end: 190 },
  dials: { query: '?stage=dials', where: 'Seven Dials', street: 'Long Acre', park: { x: 595, z: 15, heading: -1.98 }, start: { x: 580, z: 222, heading: 0.87 }, end: 880 },
} as const;
const SETUP = SETUPS[(process.env.STAGE ?? 'soho') as keyof typeof SETUPS] ?? SETUPS.soho;

/** The hard cap (docs/archive/NEXT_PROMPT_3.md). "mid" is the mid-range laptop, "m4" Leo's Mac at 2560 x 1600. */
const BUDGET = { avg: 13, p99: 20, frame: 16.7, over: 5, calls: 200, tris: { mid: 450_000, m4: 600_000 }, skinned0: 32, skinned1: 48 };
/** A frame on a 60 Hz display that arrived late. */
const LATE = 18.5;

interface DevGame {
  running: boolean;
  pause: () => void;
  start: () => void;
  snapView: boolean;
  bustedTimer: number;
  settings: { timeMode: string; resolution: number };
  applySettings: () => void;
  startMission: (id: string) => void;
  city: { nav: { roads: { edges: { name: string; points: [number, number][] }[] } } };
  bike: { placeAt: (s: object) => void; curr: { x: number; z: number; heading: number } };
  gameplay: { wanted: { heat: number; stars: number; golden: boolean }; peds: { refill: () => void; activeCount: number }; police: { activeCount: number } };
  pedView: { skinned?: [number, number] };
  simStep: () => void;
  updateView: (dt: number) => void;
  handleEvents: () => void;
  updateHud: (dt: number) => void;
  view: {
    render: () => void; drawCalls: number; triangles: number; frameCalls: number; frameTriangles: number; renderWidth: number; renderHeight: number;
    scene: object; camera: object;
    renderer: {
      getContext: () => WebGL2RenderingContext; render: (scene: object, camera: object) => void; setRenderTarget: (t: null) => void;
      shadowMap: { autoUpdate: boolean }; info: { reset: () => void; render: { calls: number; triangles: number }; memory: { geometries: number; textures: number } };
    };
  };
}

interface Row {
  avg: number; p99: number; worst: number; over: number; calls: number; callsMax: number; tris: number; trisMax: number; frameCalls: number; frameTris: number;
  check: string | null;
  peds: number; pedsMax: number; police: number; skin0: number; skin1: number; size: string; geometries: number; textures: number; heap: number;
}

const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--enable-precise-memory-info'] });
const broken: string[] = [];
try {
  const open = async (width: number, height: number, ratio: number) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio });
    await page.addInitScript({ content: 'window.__name = (f) => f;' });
    await page.goto(`http://localhost:${PORT}/${SETUP.query}`);
    await page.waitForFunction(() => '__game' in window, undefined, { timeout: 60_000 });
    return page;
  };
  type Page = Awaited<ReturnType<typeof open>>;

  /** `view`: parked at Oxford Circus looking down the street. `ride`: 60 s up and down Oxford Street at 12 m/s, four stars. */
  const stepped = (page: Page, kind: 'view' | 'ride', time: string, frames: number): Promise<Row> =>
    page.evaluate(
      ({ kind, time, frames, limit, setup }) => {
        const g = (window as unknown as { __game: DevGame }).__game;
        g.pause = () => undefined;
        g.running = false;
        g.settings.timeMode = time;
        g.settings.resolution = 0;
        g.applySettings();
        g.startMission('free');
        const gl = g.view.renderer.getContext();
        const px = new Uint8Array(4);
        const pts = g.city.nav.roads.edges.filter((e) => e.name === setup.street).flatMap((e) => e.points).sort((a, b) => a[0] - b[0]);
        const line = pts.filter((p, i) => i === 0 || p[0] - pts[i - 1]![0] > 1);
        const cum = [0];
        for (let i = 1; i < line.length; i++) cum.push(cum[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
        const long = cum[cum.length - 1]! - 80;
        const at = (s: number): { x: number; z: number; heading: number } => {
          const back = Math.floor(s / long) % 2 === 1;
          const d = 40 + (back ? long - (s % long) : s % long);
          let i = 1;
          while (i < cum.length - 1 && cum[i]! < d) i++;
          const a = line[i - 1]!;
          const b = line[i]!;
          const t = (d - cum[i - 1]!) / (cum[i]! - cum[i - 1]!);
          return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) + (back ? Math.PI : 0) };
        };
        const ride = kind === 'ride';
        const park = setup.park;
        const t: number[] = [];
        const sum = { calls: 0, tris: 0, peds: 0, frameCalls: 0, frameTris: 0 };
        const max = { calls: 0, tris: 0, peds: 0, police: 0, s0: 0, s1: 0 };
        // Warm-up frames settle the crowd and the shaders, and are not counted.
        const warm = 120;
        for (let i = 0; i < frames + warm; i++) {
          if (ride || i === 0) g.bike.placeAt(ride ? at((Math.max(0, i - warm) / 60) * 12) : park);
          if (i === 0) {
            g.gameplay.peds.refill();
            g.snapView = true;
          }
          if (ride) {
            g.gameplay.wanted.golden = false;
            g.gameplay.wanted.heat = 210;
            g.gameplay.wanted.stars = 4;
          }
          const t0 = performance.now();
          g.simStep();
          g.updateView(1 / 60);
          g.handleEvents();
          g.updateHud(1 / 60);
          g.view.render();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const ms = performance.now() - t0;
          g.bustedTimer = 0;
          if (i < warm) continue;
          t.push(ms);
          const peds = g.gameplay.peds.activeCount;
          const [s0, s1] = g.pedView.skinned ?? [0, 0];
          sum.calls += g.view.drawCalls;
          sum.tris += g.view.triangles;
          sum.frameCalls += g.view.frameCalls;
          sum.frameTris += g.view.frameTriangles;
          sum.peds += peds;
          max.calls = Math.max(max.calls, g.view.drawCalls);
          max.tris = Math.max(max.tris, g.view.triangles);
          max.peds = Math.max(max.peds, peds);
          max.police = Math.max(max.police, g.gameplay.police.activeCount);
          max.s0 = Math.max(max.s0, s0);
          max.s1 = Math.max(max.s1, s1);
        }
        // The last frame by hand: the game scene once from the game camera, shadow map held, nothing else.
        const r = g.view.renderer;
        const seen = [g.view.drawCalls, g.view.triangles];
        r.shadowMap.autoUpdate = false;
        r.info.reset();
        r.setRenderTarget(null);
        r.render(g.view.scene, g.view.camera);
        r.shadowMap.autoUpdate = true;
        const hand = [r.info.render.calls, r.info.render.triangles];
        const check = seen[0] === hand[0] && seen[1] === hand[1] ? null : `counted ${seen[0]} calls / ${seen[1]} triangles, one plain render ${hand[0]} / ${hand[1]}`;
        const s = [...t].sort((a, b) => a - b);
        const n = t.length;
        const mem = g.view.renderer.info.memory;
        return {
          avg: t.reduce((a, b) => a + b, 0) / n, p99: s[Math.floor(n * 0.99)]!, worst: s[n - 1]!, over: (100 * t.filter((v) => v > limit).length) / n,
          calls: sum.calls / n, callsMax: max.calls, tris: sum.tris / n, trisMax: max.tris, frameCalls: sum.frameCalls / n, frameTris: sum.frameTris / n, check, peds: sum.peds / n, pedsMax: max.peds, police: max.police, skin0: max.s0, skin1: max.s1,
          size: `${g.view.renderWidth} x ${g.view.renderHeight}`, geometries: mem.geometries, textures: mem.textures,
          heap: ((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1e6,
        };
      },
      { kind, time, frames, limit: BUDGET.frame, setup: SETUP },
    );

  const print = (name: string, r: Row, tier: 'mid' | 'm4'): void => {
    const k = (v: number): string => `${Math.round(v / 1000)}k`;
    console.log(`| ${name}, ${r.size} | ${r.avg.toFixed(2)} / ${r.p99.toFixed(1)} / ${r.worst.toFixed(1)} ms | ${r.over.toFixed(1)}% | ${r.calls.toFixed(0)} / ${r.callsMax} | ${k(r.tris)} / ${k(r.trisMax)} | ${r.frameCalls.toFixed(0)} / ${k(r.frameTris)} | ${r.peds.toFixed(0)} / ${r.pedsMax} | ${r.skin0} + ${r.skin1} | ${r.police} |`);
    if (r.check) broken.push(`${name}: counter off: ${r.check}`);
    const want: [boolean, string][] = [
      [r.avg <= BUDGET.avg, `average ${r.avg.toFixed(1)} ms over ${BUDGET.avg}`],
      [r.p99 <= BUDGET.p99, `p99 ${r.p99.toFixed(1)} ms over ${BUDGET.p99}`],
      [r.over <= BUDGET.over, `${r.over.toFixed(1)}% of frames over ${BUDGET.frame} ms`],
      [r.callsMax <= BUDGET.calls, `${r.callsMax} draw calls over ${BUDGET.calls}`],
      [r.trisMax <= BUDGET.tris[tier], `${k(r.trisMax)} triangles over ${k(BUDGET.tris[tier])}`],
      [r.skin0 <= BUDGET.skinned0 && r.skin1 <= BUDGET.skinned1, `${r.skin0} + ${r.skin1} skinned over ${BUDGET.skinned0} + ${BUDGET.skinned1}`],
    ];
    for (const [ok, what] of want) if (!ok) broken.push(`${name}: ${what}`);
  };

  const quick = process.argv.includes('--quick');
  const page = await open(1280, 800, 2);
  console.log('gpu:', await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  }));
  console.log('| Run | Frame avg / p99 / worst | Over 16.7 ms | Draw calls avg / peak | Triangles avg / peak | Whole frame calls / triangles avg | People avg / peak | Skinned near + next | Police |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  print(`${SETUP.where}, day`, await stepped(page, 'view', 'day', 600), 'm4');
  print(`${SETUP.where}, night`, await stepped(page, 'view', 'night', 600), 'm4');
  if (!quick) {
    print('60 s ride, day', await stepped(page, 'ride', 'day', 3600), 'm4');
    const last = await stepped(page, 'ride', 'night', 3600);
    print('60 s ride, night', last, 'm4');
    // Not a mid-range laptop: the same GPU, with the processor held to a quarter speed, at 1080p. It shows script cost, not GPU cost.
    const mid = await open(1920, 1080, 1);
    const cdp = await mid.context().newCDPSession(mid);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    print('60 s ride, day, processor / 4', await stepped(mid, 'ride', 'day', 3600), 'mid');
    await mid.close();
    console.log(`GPU memory: ${last.geometries} geometries, ${last.textures} textures; JS heap ${last.heap.toFixed(0)} MB`);

    await page.close();
    const lp = await open(1280, 800, 2);
    const live = await lp.evaluate(async (setup) => {
      const g = (window as unknown as { __game: DevGame }).__game;
      g.settings.timeMode = 'day';
      g.settings.resolution = 0;
      g.applySettings();
      g.startMission('free');
      g.bike.placeAt(setup.start);
      g.start();
      const key = (t: string, c: string): boolean => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true }));
      const path = g.city.nav.roads.edges.filter((e) => e.name === setup.street).flatMap((e) => e.points).sort((a, b) => a[0] - b[0]);
      key('keydown', 'KeyW');
      const ft: number[] = [];
      let last = 0;
      const t0 = performance.now();
      let police = 0;
      await new Promise<void>((done) => {
        // The frame's own timestamp: a clock read here would include whatever the game did first in this frame.
        const tick = (n: number): void => {
          if (last > 0) ft.push(n - last);
          last = n;
          g.gameplay.wanted.golden = false;
          g.gameplay.wanted.heat = 210;
          g.gameplay.wanted.stars = 4;
          police = Math.max(police, g.gameplay.police.activeCount);
          const m = g.bike.curr;
          if (m.x > setup.end) g.bike.placeAt(setup.start);
          const q = path.filter((p) => p[0] > m.x + 12)[0];
          if (q) {
            let d = Math.atan2(q[0] - m.x, -(q[1] - m.z)) - m.heading;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            key(d > 0.08 ? 'keydown' : 'keyup', 'KeyD');
            key(d < -0.08 ? 'keydown' : 'keyup', 'KeyA');
          }
          if (n - t0 < 60_000) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      // The first frames are the resize and the shaders.
      const f = ft.slice(20);
      const s = [...f].sort((a, b) => a - b);
      return { avg: f.reduce((a, b) => a + b, 0) / f.length, p99: s[Math.floor(s.length * 0.99)]!, worst: s[s.length - 1]!, ft: f, police };
    }, SETUP);
    const late = live.ft.filter((v) => v > LATE).length;
    const pct = (100 * late) / live.ft.length;
    console.log(`live 60 s ride, 2560 x 1600: ${(1000 / live.avg).toFixed(1)} fps, p99 ${live.p99.toFixed(1)} ms, worst ${live.worst.toFixed(1)} ms, ${late} of ${live.ft.length} frames late (over ${LATE} ms: ${pct.toFixed(1)}%), up to ${live.police} police`);
    if (pct > BUDGET.over) broken.push(`live ride: ${pct.toFixed(1)}% of frames late`);
    if (live.p99 > BUDGET.p99) broken.push(`live ride: p99 ${live.p99.toFixed(1)} ms over ${BUDGET.p99}`);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(broken.length ? `OVER BUDGET\n  ${broken.join('\n  ')}` : 'inside the 60 fps budget');
process.exitCode = broken.length ? 1 : 0;

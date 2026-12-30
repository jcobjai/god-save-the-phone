/**
 * LOAD (D-060): the last step of a build. Opens the finished game, takes down what it works out from the map (`src/core/foretold.ts`),
 * puts that beside it, and has the page ask for it. Then opens it again, as a computer and as a phone in each of its pictures, works
 * everything out once more and compares: a build whose file says anything else than the game itself is no build.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { type BrowserContextOptions, chromium } from 'playwright-core';

const out = resolve(process.argv[2] ?? 'dist');
const index = join(out, 'index.html');
const map = join(out, 'assets/map');
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' };
const LINK = /\s*<link id="foretold"[^>]*>/;

// (Once more over the same build: what was there goes.)
for (const f of readdirSync(map)) if (f.startsWith('foretold-')) rmSync(join(map, f));
const page = readFileSync(index, 'utf8').replace(LINK, '');
writeFileSync(index, page);

const server = createServer((q, r) => {
  const path = join(out, normalize(decodeURIComponent((q.url ?? '/').split('?')[0]!)));
  const file = path.endsWith('/') ? join(path, 'index.html') : path;
  if (!file.startsWith(out) || !existsSync(file) || !statSync(file).isFile()) return void r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });

/** Opens the game and asks it, once the street is up. `was`: what the tab was last seen doing (`pictureAfter`). */
async function ask<T>(how: 'record' | 'check', question: string, context: BrowserContextOptions, was?: string): Promise<T> {
  const c = await browser.newContext(context);
  try {
    const p = await c.newPage();
    const errors: string[] = [];
    p.on('pageerror', (e) => errors.push(e.message));
    if (was) await p.addInitScript(`sessionStorage.setItem('gstp.picture', '${was}')`);
    await p.goto(`${address}?foretold=${how}`, { waitUntil: 'commit' });
    await p.waitForFunction(`performance.getEntriesByName('street').length > 0 || !document.getElementById('boot-error').hidden`, undefined, { timeout: 120_000 });
    if (errors.length || !(await p.evaluate(`performance.getEntriesByName('street').length`))) throw new Error(`The game did not start: ${errors.join('; ')} ${await p.evaluate(`document.getElementById('boot-error').textContent`)}`);
    return (await p.evaluate(question)) as T;
  } finally {
    await c.close();
  }
}

const COMPUTER: BrowserContextOptions = { viewport: { width: 1280, height: 720 } };
const PHONE: BrowserContextOptions = { viewport: { width: 440, height: 956 }, hasTouch: true, isMobile: true };
try {
  const all = Buffer.from(await ask<string>('record', `(async () => { const url = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(new Blob([__foretold()])); }); return url.slice(url.indexOf(',') + 1); })()`, COMPUTER), 'base64');
  const packed = gzipSync(all, { level: 9 });
  const name = `foretold-${createHash('sha256').update(all).update(page).digest('hex').slice(0, 10)}.bin`;
  writeFileSync(join(map, name), packed);
  writeFileSync(index, page.replace('</title>', `</title>\n    <link id="foretold" rel="preload" as="fetch" crossorigin href="./assets/map/${name}">`));
  if (!LINK.test(readFileSync(index, 'utf8'))) throw new Error('index.html has no </title> to put the link after');
  const seen = await Promise.all(([['a computer', COMPUTER], ['a phone', PHONE], ['a phone, less', PHONE, 'less.away'], ['a phone, light', PHONE, 'light.away']] as const).map(async ([who, context, was]) => ({ who, ...(await ask<{ wrong: string[]; asked: string[]; unasked: string[] }>('check', '__foretold()', context, was)) })));
  for (const s of seen) console.log(`foretell: ${s.who}: ${s.asked.length} worked out again, ${s.wrong.length ? `OTHERWISE: ${s.wrong.join(', ')}` : 'all the same'}${s.unasked.length ? ` (not asked for: ${s.unasked.join(', ')})` : ''}`);
  if (seen.some((s) => s.wrong.length) || seen[0]!.unasked.length) throw new Error('What was taken down is not what the game works out.');
  console.log(`foretell: ${name}, ${(packed.length / 1e6).toFixed(2)} MB (${(all.length / 1e6).toFixed(1)} MB unpacked)`);
} catch (err) {
  // Better without: everything is then worked out as the game starts.
  for (const f of readdirSync(map)) if (f.startsWith('foretold-')) rmSync(join(map, f));
  writeFileSync(index, page);
  throw err;
} finally {
  await browser.close();
  server.close();
}

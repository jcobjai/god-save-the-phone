import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

/** The city as it is sent: gzip, under a name no server unpacks or repacks on the way (as `fleet.bin` and `bodies.bin` are). */
export const PACKED_CITY = 'city.bin';

/** No file over this: the limit for one file on Cloudflare (25 MiB). */
export const LARGEST_FILE = 25 * 1024 * 1024;

/** Where the game lives (Leo, 26 December 2026, D-051). `SITE_URL` builds it for another place; empty, for none. */
export const SITE = process.env.SITE_URL ?? 'https://zenycat.co.uk/god-save-the-phone/';

/** Search engines may list it. Not until Leo announces it: until then it is up for trying, by its address only (D-052). */
export const LISTED = false;

/** The licences that ask to travel with the thing they cover. */
const LIBRARIES: readonly [string, string][] = [
  ['Three.js', 'node_modules/three/LICENSE'],
  ['Rapier (@dimforge/rapier3d-compat)', 'node_modules/@dimforge/rapier3d-compat/LICENSE'],
  ['Howler.js', 'node_modules/howler/LICENSE.md'],
  ['Microsoft Rocketbox', 'public/assets/people/LICENSE.txt'],
];

export function licences(root: string): string {
  const rule = '='.repeat(78);
  return [readFileSync(join(root, 'ATTRIBUTION.md'), 'utf8'), ...LIBRARIES.map(([name, file]) => `${rule}\n${name}\n${rule}\n\n${readFileSync(join(root, file), 'utf8')}`)].join('\n\n');
}

/** What the page says about itself where a link to it is shown. A picture there needs a whole address. */
export function shareTags(site: string | undefined, listed = LISTED): { tag: 'meta' | 'link'; attrs: Record<string, string>; injectTo: 'head' }[] {
  if (!site) return [];
  const at = site.endsWith('/') ? site : `${site}/`;
  const meta = (property: string, content: string) => ({ tag: 'meta' as const, attrs: { property, content }, injectTo: 'head' as const });
  return [meta('og:url', at), meta('og:image', `${at}share.jpg`), meta('og:image:width', '1200'), meta('og:image:height', '630'), { tag: 'link', attrs: { rel: 'canonical', href: at }, injectTo: 'head' }, ...(listed ? [] : [{ tag: 'meta' as const, attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' as const }])];
}

/** LAUNCH: what is done to a build so that it can be put on a website. */
export function release(): Plugin {
  let root = '';
  let out = '';
  return {
    name: 'release',
    apply: 'build',
    configResolved(c) {
      root = c.root;
      out = join(c.root, c.build.outDir);
      if (c.build.outDir.startsWith('/')) out = c.build.outDir;
    },
    transformIndexHtml: () => shareTags(SITE),
    closeBundle() {
      const map = join(out, 'assets/map');
      const city = join(map, 'city.glb');
      if (existsSync(city)) {
        writeFileSync(join(map, PACKED_CITY), gzipSync(readFileSync(city), { level: 9 }));
        rmSync(city);
      }
      writeFileSync(join(out, 'licences.txt'), licences(root));
      let total = 0;
      let count = 0;
      for (const f of readdirSync(out, { recursive: true, withFileTypes: true })) {
        if (!f.isFile()) continue;
        const path = join(f.parentPath, f.name);
        if (f.name === '.gitkeep') {
          rmSync(path);
          continue;
        }
        const size = readFileSync(path).byteLength;
        total += size;
        count++;
        if (size > LARGEST_FILE) throw new Error(`${path} is ${(size / 1048576).toFixed(1)} MiB; no file may be over ${LARGEST_FILE / 1048576}.`);
      }
      console.log(`release: ${count} files, ${(total / 1e6).toFixed(1)} MB${SITE ? `, for ${SITE}` : ' (no address: a shared link will have no picture)'}${LISTED ? '' : ', not to be listed'}`);
    },
  };
}

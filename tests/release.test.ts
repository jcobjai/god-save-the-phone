import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { LARGEST_FILE, SITE, licences, shareTags } from '../scripts/lib/release';

describe('LAUNCH: what goes on a website', () => {
  it('finds everything beside itself, whatever folder it is put in', () => {
    const bad: string[] = [];
    for (const f of readdirSync('src', { recursive: true, withFileTypes: true })) {
      if (!f.isFile() || !f.name.endsWith('.ts')) continue;
      const path = join(f.parentPath, f.name);
      if (/['"`]\/assets\//.test(readFileSync(path, 'utf8'))) bad.push(path);
    }
    expect(bad).toEqual([]);
  });

  it('packs the city under the limit for one file, and it comes out the same', () => {
    const city = readFileSync('public/assets/map/city.glb');
    const packed = gzipSync(city, { level: 6 });
    expect(packed.byteLength).toBeLessThan(LARGEST_FILE / 2);
    expect(gunzipSync(packed).equals(city)).toBe(true);
  });

  it('carries the credits and the licences that must travel with it', () => {
    const text = licences('.');
    for (const s of ['OpenStreetMap', 'Daniel Zhabotinsky', 'solid3DDD', 'Pixman', 'Poly Haven', 'ElevenLabs', 'Three.js', 'Rapier', 'Howler', 'Copyright (c) 2020 Microsoft', 'Apache License']) expect(text, s).toContain(s);
  });

  it('gives a shared link its picture, at the address Leo chose', () => {
    expect(SITE).toBe('https://zenycat.co.uk/god-save-the-phone/');
    expect(existsSync('public/share.jpg')).toBe(true);
    expect(shareTags(undefined)).toEqual([]);
    const image = shareTags('https://example.test/game').find((t) => t.attrs.property === 'og:image');
    expect(image?.attrs.content).toBe('https://example.test/game/share.jpg');
  });

  it('asks not to be listed until it is announced', () => {
    const robots = (listed: boolean) => shareTags('https://example.test/', listed).filter((t) => t.attrs.name === 'robots').map((t) => t.attrs.content);
    expect(robots(false)).toEqual(['noindex']);
    expect(robots(true)).toEqual([]);
  });
});

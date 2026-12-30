import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOWNLOAD } from '../src/config';
import { NotDownloaded, download, unpacked } from '../src/core/download';

const text = (r: Response): Promise<string> => r.text();

describe('a download that is dropped (MOBILE)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const answers = (...a: (() => Response)[]) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const f = vi.fn(async (_url: string, _o?: RequestInit) => a[Math.min(f.mock.calls.length, a.length) - 1]!());
    vi.stubGlobal('fetch', f);
    return f;
  };
  const dropped = (): Response => {
    throw new TypeError('Load failed');
  };

  it('is asked for again: not there yet, dropped, or cut short while it was read', async () => {
    const cut = (): Response => new Response(new ReadableStream({ start: (c) => c.error(new TypeError('cut short')) }));
    const f = answers(dropped, () => new Response('no', { status: 404 }), cut, () => new Response('city'));
    const waits: number[] = [];
    expect(await download('/a/city.bin', text, async (ms) => void waits.push(ms))).toBe('city');
    expect(waits).toEqual(DOWNLOAD.waits.slice(0, 3));
    // What the browser kept of a bad answer is not to be had again.
    expect(f.mock.calls.map((c) => c[1]?.cache)).toEqual([undefined, 'reload', 'reload', 'reload']);
  });

  it('is asked for once when it comes', async () => {
    const f = answers(() => new Response('city'));
    expect(await download('/a/city.bin', text)).toBe('city');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('says what did not come and why, once it has been asked for often enough', async () => {
    const f = answers(dropped);
    const end = download('/a/city.bin', text, async () => undefined);
    await expect(end).rejects.toBeInstanceOf(NotDownloaded);
    await expect(end).rejects.toThrow('city.bin: Load failed');
    expect(f).toHaveBeenCalledTimes(DOWNLOAD.waits.length + 1);
  });
});

describe('what was sent packed', () => {
  const words = new TextEncoder().encode('One senses that it will be.');
  const packed = (): Promise<ArrayBuffer> => new Response(new Blob([words]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();

  it('is unpacked', async () => {
    expect(new Uint8Array(await unpacked(new Response(await packed())))).toEqual(words);
  });

  it('is left as it is when the browser has unpacked it already, as on itch.io', async () => {
    expect(new Uint8Array(await unpacked(new Response(words)))).toEqual(words);
  });
});

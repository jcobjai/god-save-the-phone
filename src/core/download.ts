import { DOWNLOAD } from '../config';

/** What the game cannot start without did not come, however often it was asked for. */
export class NotDownloaded extends Error {}

/**
 * MOBILE: a file of the game's, read by `read`. A phone's connection drops in the middle of ten megabytes, and one drop used to
 * be the end of the game: it is asked for again from the start, a little later each time, and not taken from what the browser kept.
 */
export async function download<T>(url: string, read: (r: Response) => Promise<T>, rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, i ? { cache: 'reload' } : undefined);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await read(r);
    } catch (err) {
      const wait = DOWNLOAD.waits[i];
      const why = err instanceof Error ? err.message : String(err);
      if (wait === undefined) throw new NotDownloaded(`${url.split('/').pop()}: ${why}`);
      console.warn(`${url}: ${why}. Asking again.`);
      await rest(wait);
    }
  }
}

/** The same, for what was sent packed. */
export const unpacked = (r: Response): Promise<ArrayBuffer> => new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

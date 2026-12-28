import { GFX } from '../config';
import { type Thread, share } from '../core/share';
import { type PaintCall, type Raw, painted } from './textures';

export type PaintThread = Thread<{ id: number; call: PaintCall; share: number }, { id: number; raw: Raw }>;

/**
 * GFX-MAP, step 53: have `threads` other threads paint `calls` (`listPaint`) and keep what they hand back for the
 * painters to use (`painted`). Whatever is missing at the end is painted on the spot, as it always was.
 */
export function prepaint(calls: readonly PaintCall[], threads: number, spawn: (() => PaintThread | null) | null = defaultSpawn): Promise<void> {
  return share(calls.length, threads, spawn ?? (() => null), (id) => ({ id, call: calls[id]!, share: GFX.paint.share }), (d) => painted([[calls[d.id]!, d.raw]]));
}

function defaultSpawn(): PaintThread | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./textureWorker.ts', import.meta.url), { type: 'module' }) as unknown as PaintThread;
}

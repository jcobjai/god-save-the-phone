import { type PaintCall, type Raw, lessened, rawOf } from './textures';

/** The worker that paints street surfaces (`prepaint.ts`): one call in, its numbers out. */
const scope = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; call: PaintCall; share: number }>) => void) | null; postMessage(message: { id: number; raw: Raw }, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const raw = lessened(rawOf(e.data.call), e.data.share);
  scope.postMessage({ id: e.data.id, raw }, [raw.map.buffer, raw.normal.buffer, raw.rough.buffer]);
};

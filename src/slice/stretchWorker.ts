import { buffersOf } from './frontJob';
import { packStretch } from './stretch';

/** The worker that puts the hand-built street together (`stretch.ts`): what starts it is how light the lighter form is (`GFX.fronts`). */
const scope = self as unknown as { onmessage: ((e: MessageEvent<Parameters<typeof packStretch>[0]>) => void) | null; postMessage(message: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const done = packStretch(e.data);
  scope.postMessage(done, buffersOf(done));
};

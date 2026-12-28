import { type FrontJob, buffersOf, buildFronts } from './frontJob';

/** The worker that builds street fronts (`frontJob.ts`); `Town` posts a block at a time. */
const scope = self as unknown as { onmessage: ((e: MessageEvent<FrontJob>) => void) | null; postMessage(message: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const done = buildFronts(e.data);
  scope.postMessage(done, buffersOf(done));
};

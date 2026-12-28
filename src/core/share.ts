import { GFX } from '../config';

/** Something that takes a job and answers with it done: a worker, or a stand-in in tests. */
export interface Thread<Job, Done> {
  postMessage(message: Job): void;
  onmessage: ((e: { data: Done }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onmessageerror?: ((e: unknown) => void) | null;
  terminate(): void;
}

/**
 * Share jobs 0..`count` out among `threads` new threads while the game loads, each taking the next as it finishes one,
 * and let the threads go after. Resolves when all are in, or when there is nobody left to do them: whatever is missing is
 * then for the caller to do on the spot. Never rejects, and never waits on a thread that has said nothing for `patience` ms.
 */
export function share<Job, Done>(count: number, threads: number, spawn: () => Thread<Job, Done> | null, job: (id: number) => Job, take: (done: Done) => void, patience: number = GFX.warm.patience): Promise<void> {
  return new Promise((resolve) => {
    let next = 0;
    /** Threads still at it. */
    let alive = 0;
    const start = (w: Thread<Job, Done>): void => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let gone = false;
      // What it had in hand is done on the main thread when asked for; the others carry on.
      const leave = (): void => {
        if (gone) return;
        gone = true;
        clearTimeout(timer);
        w.terminate();
        if (--alive === 0) resolve();
      };
      const give = (): void => {
        if (next >= count) return leave();
        // If this thread was busy all that while, the answer may be waiting behind the timer: a moment for it to come in.
        timer = setTimeout(() => (timer = setTimeout(leave, 200)), patience);
        try {
          w.postMessage(job(next++));
        } catch {
          leave();
        }
      };
      w.onmessage = (e) => {
        if (gone) return;
        clearTimeout(timer);
        try {
          take(e.data);
        } catch (err) {
          console.warn('share:', err);
        }
        give();
      };
      w.onerror = leave;
      w.onmessageerror = leave;
      give();
    };
    const crew: Thread<Job, Done>[] = [];
    for (let n = 0; n < Math.min(threads, count); n++) {
      try {
        const w = spawn();
        if (w) crew.push(w);
      } catch {
        // One fewer.
      }
    }
    alive = crew.length;
    if (alive === 0) resolve();
    for (const w of crew) start(w);
  });
}

/** `most` threads, or one fewer than the machine has. */
export function threadsFor(most: number): number {
  return Math.min(most, Math.max(1, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2) - 1));
}

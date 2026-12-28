import { LOADING } from '../config';

/**
 * LOAD: the town is built behind the title, on the page's own thread, and a page hears nothing while it works. So the work is
 * cut in parts (generators), and between two of them, once it has gone on for `LOADING.breath`, whatever the player did is heard.
 */
let since = 0;

export const due = (): boolean => performance.now() - since > LOADING.breath;

/** Lets everything else that waits have its turn. (Not a frame: in a tab nobody looks at there are none.) */
export function rest(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      since = performance.now();
      resolve();
    };
    port2.postMessage(null);
  });
}

/** Between two parts. */
export async function breathe(): Promise<void> {
  if (due()) await rest();
}

export async function inParts<T>(parts: Generator<void, T>): Promise<T> {
  for (;;) {
    const part = parts.next();
    if (part.done) return part.value;
    if (due()) await rest();
  }
}

/** The same in one go. */
export function atOnce<T>(parts: Generator<void, T>): T {
  for (;;) {
    const part = parts.next();
    if (part.done) return part.value;
  }
}

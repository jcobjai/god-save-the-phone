import { goldBody, silverBody } from './acts';
import { type Packed, Kit } from './kit';
import { type Figure, statue } from './statue';

/** Carves the king and the street acts off the main thread: near half a second each that nothing should wait for. */
const scope = self as unknown as { onmessage: ((e: MessageEvent<Figure>) => void) | null; postMessage(message: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const k = new Kit();
  if (e.data === 'gold') goldBody(k);
  else if (e.data === 'silver') silverBody(k);
  else statue(k, (words) => `sg:${words}`);
  const done: Packed[] = k.pack(false);
  scope.postMessage(done, [...new Set(done.flatMap((p) => [p.position, p.normal, p.uv, p.color].map((a) => a.buffer as ArrayBuffer)))]);
};

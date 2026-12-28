/// <reference lib="webworker" />
import { type ShapeJob, makeShape } from './shapeJob';

/** People's shapes, made off the main thread: a fine head can take most of a second, and the ride does not stop for it. */
self.onmessage = (e: MessageEvent<ShapeJob>) => {
  const { done, transfer } = makeShape(e.data);
  (self as unknown as Worker).postMessage(done, transfer);
};

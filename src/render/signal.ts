import { TRAFFIC } from '../config';

/** The amber lamps lit now: left, right (0 or 1). */
export type SignalLit = readonly [0 | 1, 0 | 1];
export const SIGNAL_OFF: SignalLit = [0, 0];
const SIGNAL_LEFT: SignalLit = [1, 0];
const SIGNAL_RIGHT: SignalLit = [0, 1];
/** Which are lit, of one that has been telling its turn (-1 left, 1 right) for `t` seconds. */
export const signalLit = (turn: number, t: number): SignalLit => (!turn || (t * TRAFFIC.signal.blinks) % 1 >= 0.5 ? SIGNAL_OFF : turn < 0 ? SIGNAL_LEFT : SIGNAL_RIGHT);

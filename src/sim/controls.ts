import { TOUCH_PAD } from '../config';
import type { Input, MoveAxes } from '../core/Input';
import type { BikeInput } from './bikeModel';

/** Standard-mapping gamepad buttons used by the game. */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 } as const;

/** Raw device state for one frame, so the mapping below stays pure and testable. */
export interface RawControls {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  handbrake: boolean;
  shift: boolean;
  /** Left stick X after deadzone, -1..1. */
  stickX: number;
  /** Analogue triggers and buttons, 0..1. */
  rt: number;
  lt: number;
  padA: number;
  padBoost: number;
  /** STUNTS: Space or pad B. */
  stunt?: boolean;
  /** MOBILE: ridden with the thumbs. */
  hand?: Hand;
}

export interface Hand {
  /** The finger that steers, or null: none on the screen. */
  thumb: MoveAxes | null;
  /** Slow, and where something could be used; and stopped there. */
  waits: boolean;
  still: boolean;
}

/** MOBILE: it goes by itself, unless the thumb is pulled back; stopped where something can be used, it stays until the thumb is on again. Pure. */
export function handThrottle(h: Hand): { throttle: number; brake: number } {
  const y = h.thumb?.y ?? 0;
  // (Braking on from there would be riding backwards out of it.)
  if (y < -TOUCH_PAD.brake) return { throttle: 0, brake: h.waits && h.still ? 0 : 1 };
  return { throttle: h.waits && h.thumb === null ? 0 : 1, brake: 0 };
}

/** Keyboard and gamepad are merged per control: whichever is pushed harder wins. Pure. */
export function mapBikeInput(raw: RawControls): BikeInput {
  const keySteer = (raw.right ? 1 : 0) - (raw.left ? 1 : 0);
  const hand = raw.hand ? handThrottle(raw.hand) : { throttle: 0, brake: 0 };
  const brake = Math.max(raw.down ? 1 : 0, raw.lt, hand.brake);
  const stick = raw.hand?.thumb?.x ?? raw.stickX;
  return {
    throttle: Math.max(raw.up ? 1 : 0, raw.rt, brake > 0 ? 0 : hand.throttle),
    brake,
    steer: Math.abs(stick) > Math.abs(keySteer) ? stick : keySteer,
    handbrake: raw.handbrake || raw.padA > 0.5,
    boost: raw.shift || raw.padBoost > 0.5,
    ...(raw.stunt ? { stunt: true } : {}),
  };
}

/** Use (stash, shop doors): hold F or pad LB. */
export function readUse(input: Input): boolean {
  return input.isDown('KeyF') || input.padButton(PAD.lb) > 0.5;
}

/** Throw a worthless phone: X or d-pad down, as a press. */
export function readThrow(input: Input): boolean {
  return input.wasPressed('KeyX') || input.padPressed(PAD.down);
}

/** Vape: V or d-pad up, as a press. */
export function readVape(input: Input): boolean {
  return input.wasPressed('KeyV') || input.padPressed(PAD.up);
}

/**
 * W/S or RT/LT: throttle / brake-reverse. A/D or left stick: steer.
 * Q or pad A: handbrake. Shift or pad X: boost. Space or pad B: stunts. (E or RB is the snatch, read by Game as a press; F or LB is use, held.)
 */
export function readBikeInput(input: Input): BikeInput {
  return mapBikeInput({
    up: input.isDown('KeyW') || input.isDown('ArrowUp'),
    down: input.isDown('KeyS') || input.isDown('ArrowDown'),
    left: input.isDown('KeyA') || input.isDown('ArrowLeft'),
    right: input.isDown('KeyD') || input.isDown('ArrowRight'),
    handbrake: input.isDown('KeyQ'),
    shift: input.isDown('ShiftLeft') || input.isDown('ShiftRight'),
    stickX: input.getLeftStick().x,
    rt: input.padButton(PAD.rt),
    lt: input.padButton(PAD.lt),
    padA: input.padButton(PAD.a),
    padBoost: input.padButton(PAD.x),
    stunt: input.isDown('Space') || input.padButton(PAD.b) > 0.5,
    ...(input.byHand ? { hand: { thumb: input.thumb, waits: input.waits, still: input.still } } : {}),
  });
}

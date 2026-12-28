import { STUNTS, VERSUS } from '../config';
import type { RamKind } from './events';
import type { BikeInput, BikeMotion } from './bikeModel';

/**
 * STUNTS (D-036): the front wheel up, a hop, and turning over in the air. Pure, and on top of the handling model: the bike's solid
 * shape stays on the ground, and these are the height and angles it is drawn and judged at. Nothing here is left to chance:
 * a fall is a wheel pulled too far, or a turn begun too late.
 */
export type Trick = 'backflip' | 'frontflip' | 'spin';

/** What came of it this tick, for the rules. */
export type StuntNote =
  | { what: 'hop' }
  | { what: 'wheelie'; seconds: number }
  | { what: 'landed'; trick: Trick; turns: number }
  | { what: 'fell'; from: 'wheelie' | 'air' };

export interface StuntState {
  mode: 'ride' | 'wheelie' | 'drop' | 'air';
  /** The button: down last tick, pressed since anything last ended, and for how long. */
  was: boolean;
  armed: boolean;
  held: number;
  /** How fast it was going when the button went down: S brakes, and is also the way to go over backwards. */
  pace: number;
  /** The front wheel's angle and how fast it is changing. */
  pitch: number;
  rate: number;
  /** Seconds on one wheel. */
  time: number;
  /** Off the ground (m), and how fast upwards. */
  air: number;
  vy: number;
  /** Which way it is going over (`dir`: +1 backwards or to the right), how far round, and whether it is going round now. */
  axis: 'flip' | 'spin' | null;
  dir: 1 | -1;
  turned: number;
  turning: boolean;
  /** Whole turns done in this hop. */
  turns: number;
  /** Fast enough at take-off to turn over. */
  quick: boolean;
  /** Directions that count when pressed (forward, back, left, right). Held at take-off, W does not: everybody is holding it. */
  readonly fresh: [boolean, boolean, boolean, boolean];
  wait: number;
  /** D-058: a tap made a little too soon, for so much longer (s). */
  early: number;
  /** Seconds left in which the next phone earns more for a landed turn. */
  style: number;
  note: StuntNote | null;
}

export function createStunt(): StuntState {
  return {
    mode: 'ride', was: false, armed: false, held: 0, pace: 0, pitch: 0, rate: 0, time: 0, air: 0, vy: 0,
    axis: null, dir: 1, turned: 0, turning: false, turns: 0, quick: false, fresh: [false, false, false, false], wait: 0, early: 0, style: 0, note: null,
  };
}

const ROUND = Math.PI * 2;
const FORWARD = 0;
const BACK = 1;
const LEFT = 2;
const RIGHT = 3;

/** How far from upright, either way. */
export function offUpright(s: StuntState): number {
  const over = s.turned % ROUND;
  return Math.min(over, ROUND - over);
}

export function upsideDown(s: StuntState): boolean {
  return offUpright(s) > STUNTS.snatchTurn;
}

/** VERSUS (D-043): what riding into somebody like this is: with the wheel up, or turning over in the air (from the moment it is begun, and just down from it). */
export function stuntHit(s: StuntState): RamKind | null {
  const { pitch, after } = VERSUS.ram;
  if (s.mode === 'air') return s.turns > 0 || s.turning ? 'turn' : null;
  if (s.style > STUNTS.turn.bonusTime - after) return 'turn';
  // (On its way down again counts, while it is still up.)
  return (s.mode === 'wheelie' || s.mode === 'drop') && s.pitch >= pitch ? 'wheelie' : null;
}

/** How much more a phone taken now is worth. */
export function stuntBonus(s: StuntState): number {
  const { bonus: B } = STUNTS.wheelie;
  if (s.mode === 'wheelie') return Math.min(B.most, B.from + B.grow * s.time);
  return s.style > 0 ? STUNTS.turn.bonus : 0;
}

/** What the bars and brakes still do on one wheel. */
export function rideInput(s: StuntState, input: BikeInput): BikeInput {
  if (s.mode !== 'wheelie' && s.mode !== 'drop') return input;
  return { ...input, steer: input.steer * STUNTS.wheelie.steer, brake: input.brake * STUNTS.wheelie.brake, handbrake: false };
}

function pressed(input: BikeInput, way: number): boolean {
  return way === FORWARD ? input.throttle > 0.5 : way === BACK ? input.brake > 0.5 : way === LEFT ? input.steer < -0.5 : input.steer > 0.5;
}

/** One tick, before the handling model's. `tank`: the most boost this ride holds. */
export function stepStunt(m: BikeMotion, input: BikeInput, dt: number, grounded: boolean, tank: number): void {
  const s = m.stunt;
  s.note = null;
  s.wait = Math.max(0, s.wait - dt);
  s.style = Math.max(0, s.style - dt);
  s.early = Math.max(0, s.early - dt);
  const down = input.stunt === true;
  const speed = m.vx * Math.sin(m.heading) - m.vz * Math.cos(m.heading);
  if (m.stun > 0 || !grounded) {
    settle(s, dt);
    s.armed = false;
    s.early = 0;
    s.was = down;
    return;
  }
  if (down && !s.was) {
    s.armed = true;
    s.held = 0;
    s.pace = speed;
  }
  const released = !down && s.was;
  s.was = down;
  if (down) s.held += dt;
  // Too soon, but only just: it is done as soon as it can be.
  if (released && s.held < STUNTS.tap && (s.mode === 'air' || (s.mode === 'ride' && s.wait > 0))) s.early = STUNTS.hop.early;

  if (s.mode === 'air') fly(m, s, input, dt, tank);
  else if (s.mode === 'ride') {
    // Whatever cut a stunt short: finish coming down first.
    if (s.air > 0 || s.pitch > 0 || s.turned > 0) settle(s, dt);
    if (s.early > 0 && s.wait <= 0 && !down) {
      s.early = 0;
      s.armed = false;
      takeOff(m, s, input, speed);
      return;
    }
    if (!s.armed) return;
    if (down && s.held >= STUNTS.tap && s.wait <= 0) {
      // Too slow to stay up: a nod, and another, until there is some speed or a turn of the pedals.
      const goes = speed >= STUNTS.wheelie.minSpeed || input.throttle > 0.5;
      s.mode = goes ? 'wheelie' : 'drop';
      s.armed = !goes;
      s.time = 0;
      s.pitch = 0;
      s.rate = STUNTS.wheelie.kick;
    } else if (released) {
      s.armed = false;
      if (s.held < STUNTS.tap && s.wait <= 0) takeOff(m, s, input, speed);
    }
  } else balance(m, s, input, dt, down && (speed >= STUNTS.wheelie.keepSpeed || input.throttle > 0.5), tank);
}

/** On the back wheel: a pole on the palm of a hand. */
function balance(m: BikeMotion, s: StuntState, input: BikeInput, dt: number, up: boolean, tank: number): void {
  const W = STUNTS.wheelie;
  if (!up) s.mode = 'drop';
  else if (s.mode === 'drop' && s.armed && s.held >= STUNTS.tap) {
    // Pressed again on its way down, or pulling away out of a nod: up it goes.
    s.mode = 'wheelie';
    s.armed = false;
    s.rate = Math.max(s.rate, W.kick);
  }
  let push = W.topple * (s.pitch - W.balance) - W.damp * s.rate;
  if (s.mode === 'drop') push = -W.drop;
  else {
    s.time += dt;
    push += W.lift * Math.max(input.throttle, m.boosting ? 1 : 0) - W.lower * input.brake;
    if (!m.boosting) m.charge = Math.min(tank, m.charge + Math.min(W.charge.most, W.charge.from + W.charge.grow * s.time) * dt);
  }
  s.rate += push * dt;
  s.pitch += s.rate * dt;
  if (s.pitch >= W.tip) {
    s.mode = 'ride';
    s.note = { what: 'fell', from: 'wheelie' };
  } else if (s.pitch <= 0) {
    s.mode = 'ride';
    s.pitch = s.rate = 0;
    s.wait = STUNTS.hop.wait;
    if (s.time >= W.told) s.note = { what: 'wheelie', seconds: s.time };
  }
}

function takeOff(m: BikeMotion, s: StuntState, input: BikeInput, speed: number): void {
  const H = STUNTS.hop;
  s.mode = 'air';
  s.vy = H.slow + (H.fast - H.slow) * Math.min(1, Math.max(0, speed) / H.fastAt) + (m.boosting ? H.boost : 0);
  s.air = 1e-3;
  s.axis = null;
  s.turned = s.turns = 0;
  s.turning = false;
  s.quick = Math.max(speed, s.pace) >= STUNTS.turn.minSpeed;
  for (let i = 0; i < 4; i++) s.fresh[i] = i !== FORWARD || !pressed(input, i);
  s.note = { what: 'hop' };
}

/** Seconds until the wheels are down. */
function timeLeft(s: StuntState): number {
  const g = STUNTS.hop.gravity;
  return (s.vy + Math.sqrt(s.vy * s.vy + 2 * g * s.air)) / g;
}

function fly(m: BikeMotion, s: StuntState, input: BikeInput, dt: number, tank: number): void {
  const T = STUNTS.turn;
  for (let i = 0; i < 4; i++) {
    if (!pressed(input, i)) {
      s.fresh[i] = true;
      continue;
    }
    if (!s.fresh[i]) continue;
    s.fresh[i] = false;
    if (s.turning || !s.quick || m.charge < T.cost) continue;
    const axis = i === FORWARD || i === BACK ? 'flip' : 'spin';
    s.axis = axis;
    s.dir = i === BACK || i === RIGHT ? 1 : -1;
    s.turned = 0;
    s.turning = true;
    m.charge -= T.cost;
  }
  if (s.turning) {
    const way = s.axis === 'flip' ? (s.dir > 0 ? BACK : FORWARD) : s.dir > 0 ? RIGHT : LEFT;
    const before = Math.floor(s.turned / ROUND);
    s.turned += T.rate * dt;
    if (Math.floor(s.turned / ROUND) > before) {
      s.turns++;
      // Still held: round again, if there is the time for it.
      if (!pressed(input, way) || timeLeft(s) < (ROUND - T.forgive) / T.rate) {
        s.turned = 0;
        s.turning = false;
      }
    }
  }
  s.vy -= STUNTS.hop.gravity * dt;
  s.air += s.vy * dt;
  if (s.air > 0) return;
  s.air = s.vy = 0;
  s.mode = 'ride';
  s.wait = STUNTS.hop.wait;
  s.armed = false;
  if (s.turning && offUpright(s) > T.forgive) {
    s.note = { what: 'fell', from: 'air' };
    return;
  }
  // As good as round is round.
  if (s.turning && s.turned % ROUND > Math.PI) s.turns++;
  if (s.turns > 0) {
    m.charge = Math.min(tank, m.charge + T.back * s.turns);
    s.style = T.bonusTime;
    s.note = { what: 'landed', trick: s.axis === 'spin' ? 'spin' : s.dir > 0 ? 'backflip' : 'frontflip', turns: s.turns };
  }
  // What is left of a turn is ridden out (`settle`), not snapped upright.
  s.turning = false;
}

/** Off the bike, or off a ledge: down and upright again by the shortest way. */
function settle(s: StuntState, dt: number): void {
  s.mode = 'ride';
  s.rate = 0;
  const by = STUNTS.settle * dt;
  s.pitch = Math.max(0, s.pitch - by);
  if (s.air > 0) {
    s.vy -= STUNTS.hop.gravity * dt;
    s.air = Math.max(0, s.air + s.vy * dt);
  } else s.vy = 0;
  s.turning = false;
  s.turned %= ROUND;
  if (s.turned > Math.PI) s.turned = s.turned + by >= ROUND ? 0 : s.turned + by;
  else s.turned = Math.max(0, s.turned - by);
  if (s.turned === 0) s.axis = null;
}

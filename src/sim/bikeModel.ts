import { BIKE, BOOST, CARRY } from '../config';
import { type StuntState, createStunt } from './stunts';

/**
 * Pure arcade handling for the bike: no Rapier, no Three, no wall-clock time.
 * Works in the horizontal plane. Headings are compass radians (0 = north = -Z, clockwise),
 * so forward = (sin h, -cos h) and right = (cos h, sin h) in world (x, z).
 */

export interface BikeInput {
  /** 0..1 */
  throttle: number;
  /** 0..1. Brakes while moving forward, reverses from a standstill. */
  brake: number;
  /** -1 (left) .. +1 (right) */
  steer: number;
  handbrake: boolean;
  boost: boolean;
  /** STUNTS: the one button. */
  stunt?: boolean;
}

export const NEUTRAL_INPUT: BikeInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };

export interface BikeMotion {
  heading: number;
  /** World-space horizontal velocity (m/s). */
  vx: number;
  vz: number;
  /** Smoothed bar position, -1..1. */
  steer: number;
  /** Visual roll, positive = leaning right. */
  lean: number;
  sliding: boolean;
  /** Seconds of boost in the tank, and whether it is being spent right now. */
  charge: number;
  boosting: boolean;
  /** Ran dry with the key still down: let go before it will start again. */
  boostSpent: boolean;
  /** Rider and ground modifiers on top speed and pull (pavement, vape, cough), set by the rules each tick. */
  speedScale: number;
  accelScale: number;
  /** Signed distance rolled (m), for wheel spin. */
  odometer: number;
  /** Seconds left sitting in the road next to the bike. */
  stun: number;
  /** One wheel, no wheels, or as usual. */
  stunt: StuntState;
}

export type BikeTuning = { readonly [K in keyof typeof BIKE]: (typeof BIKE)[K] extends number ? number : (typeof BIKE)[K] };

export function createMotion(heading = 0, charge: number = BIKE.boostTank): BikeMotion {
  return { heading, vx: 0, vz: 0, steer: 0, lean: 0, sliding: false, charge, boosting: false, boostSpent: false, speedScale: 1, accelScale: 1, odometer: 0, stun: 0, stunt: createStunt() };
}

/** Speed along the bike's nose (negative when rolling backwards). */
export function forwardSpeed(m: BikeMotion): number {
  return m.vx * Math.sin(m.heading) - m.vz * Math.cos(m.heading);
}

/** Sideways slip speed (positive = sliding to the bike's right). */
export function lateralSpeed(m: BikeMotion): number {
  return m.vx * Math.cos(m.heading) + m.vz * Math.sin(m.heading);
}

function approach(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(value + maxDelta, target);
  return Math.max(value - maxDelta, target);
}

/** Smallest signed difference a - b, wrapped to (-pi, pi]. */
export function angleDelta(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Advance the handling model by one fixed tick. Mutates `m`; the caller then moves the
 * collider by (vx, vz) * dt and writes back whatever velocity survived the collision.
 */
export function stepMotion(m: BikeMotion, input: BikeInput, dt: number, grounded: boolean, t: BikeTuning = BIKE): void {
  if (m.stun > 0) {
    // Off the bike: it skids to a stop on its side.
    m.stun = Math.max(0, m.stun - dt);
    const k = Math.exp(-CARRY.knockDrag * dt);
    m.vx *= k;
    m.vz *= k;
    m.boosting = false;
    m.steer = approach(m.steer, 0, t.steerReturnRate * dt);
    m.lean += (CARRY.knockLean - m.lean) * (1 - Math.exp(-t.leanRate * 1.5 * dt));
    return;
  }
  // --- boost tank
  if (!input.boost) m.boostSpent = false;
  if (m.boosting) {
    m.boostSpent = m.charge <= 0;
    m.boosting = input.boost && m.charge > 0;
  } else m.boosting = input.boost && !m.boostSpent && grounded && m.charge >= BOOST.minStart;
  if (m.boosting) m.charge = Math.max(0, m.charge - dt);
  else {
    const coasting = input.throttle === 0 && input.brake === 0 && Math.abs(forwardSpeed(m)) > BOOST.coastMinSpeed;
    m.charge = Math.min(t.boostTank, m.charge + (coasting ? BOOST.coastRecharge : BOOST.recharge) * dt);
  }
  const boosting = m.boosting;

  // --- bars
  const steerIn = clamp(input.steer, -1, 1);
  const towardCentre = Math.abs(steerIn) < Math.abs(m.steer) || steerIn * m.steer < 0;
  m.steer = approach(m.steer, steerIn, (towardCentre ? t.steerReturnRate : t.steerRate) * dt);

  let f = forwardSpeed(m);
  let l = lateralSpeed(m);

  // --- yaw
  const speedFrac = clamp(Math.abs(f) / t.maxSpeed, 0, 1);
  // With the throttle open the bike can still pivot when something is holding it (nose against a wall).
  const pivot = clamp(input.throttle, 0, 1) * t.blockedTurnScale * t.turnMinSpeed;
  const lowSpeedScale = clamp(Math.max(Math.abs(f), pivot) / t.turnMinSpeed, 0, 1);
  let yawRate = m.steer * (t.turnRateLow + (t.turnRateHigh - t.turnRateLow) * speedFrac) * lowSpeedScale * (f < 0 ? -1 : 1);
  if (input.handbrake) yawRate *= t.handbrakeTurnBoost;
  if (!grounded) yawRate = 0;
  const demand = Math.abs(f * yawRate);

  // --- traction
  if (grounded) {
    if (input.handbrake && Math.abs(f) > t.turnMinSpeed) m.sliding = true;
    else if (demand > t.gripLimit) m.sliding = true;
    else if (m.sliding && demand < t.gripLimit * t.slideRecoverFactor && Math.abs(l) < t.slideRecoverSlip) m.sliding = false;
  }

  // Turning the frame leaves the velocity where it was, which is what creates slip.
  const oldHeading = m.heading;
  m.heading += yawRate * dt;
  const dh = m.heading - oldHeading;
  const c = Math.cos(dh);
  const s = Math.sin(dh);
  [f, l] = [f * c + l * s, -f * s + l * c];

  if (grounded) {
    // --- longitudinal
    const topSpeed = (boosting ? t.boostMaxSpeed : t.maxSpeed) * m.speedScale;
    const throttle = boosting ? 1 : clamp(input.throttle, 0, 1);
    const brake = clamp(input.brake, 0, 1);
    if (throttle > 0 && f < topSpeed) {
      const taper = Math.max(t.accelFloor, 1 - Math.max(f, 0) / topSpeed);
      f = Math.min(topSpeed, f + (boosting ? t.boostAccel : t.accel) * m.accelScale * taper * throttle * dt);
    }
    if (brake > 0) {
      if (f > 0.05) f = Math.max(0, f - t.brakeDecel * brake * dt);
      else if (throttle === 0) f = Math.max(-t.maxReverseSpeed, f - t.reverseAccel * brake * dt);
    }
    let drag = 0;
    if (throttle === 0 && brake === 0) drag += t.rollDecel;
    if (f > topSpeed) drag += t.brakeDecel * 0.5;
    if (m.sliding) drag += t.slideScrub;
    if (input.handbrake) drag += t.handbrakeDecel;
    f = approach(f, 0, drag * dt);

    // --- lateral
    const grip = input.handbrake ? t.handbrakeGrip : m.sliding ? t.slideGrip : t.grip;
    l *= Math.exp(-grip * dt);
  }

  // --- back to world space
  const sh = Math.sin(m.heading);
  const ch = Math.cos(m.heading);
  m.vx = f * sh + l * ch;
  m.vz = -f * ch + l * sh;
  m.odometer += f * dt;

  // --- lean (visual, but kept in the sim so it interpolates with everything else)
  const slip = clamp(l / Math.max(t.slideRecoverSlip, 0.001), -1, 1);
  const leanTarget = grounded ? m.steer * speedFrac * t.maxLean - (m.sliding ? slip * t.slideLean : 0) : 0;
  m.lean += (leanTarget - m.lean) * (1 - Math.exp(-t.leanRate * dt));
}

export interface Bounds2 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** True when the bike has fallen under the world or escaped the playable rectangle. */
export function shouldReset(x: number, y: number, z: number, bounds: Bounds2, t: BikeTuning = BIKE): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return true;
  if (y < t.fallResetY) return true;
  const m = t.outOfBoundsMargin;
  return x < bounds.minX - m || x > bounds.maxX + m || z < bounds.minZ - m || z > bounds.maxZ + m;
}

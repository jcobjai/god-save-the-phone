import type { BikeInput } from './bikeModel';

/** Metres a second it must want to lose before the lamps light: holding a speed is not braking. */
const SLACK = 0.05;

/** GFX-MAP, step 24: whether a vehicle going `speed` that wants to go `want` has its brakes on (view only). */
export const brakesOn = (speed: number, want: number): boolean => want < speed - SLACK;

/** Step 67: whether the player's are: either brake, while rolling forward (at rest the same key pushes the ride backwards). */
export const riderBrakes = (input: BikeInput, forward: number): boolean => (input.brake > 0 || input.handbrake) && forward > SLACK;

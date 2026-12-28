/** How much of the after-rain hour applies: all of it by day at the Circus, none of it once the lamps are fully lit. */
export function hourMix(weight: number, lamps: number): number {
  return Math.min(1, Math.max(0, weight)) * (1 - Math.min(1, Math.max(0, lamps)));
}

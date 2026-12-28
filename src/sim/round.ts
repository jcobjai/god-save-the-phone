import { PEDS } from '../config';

/**
 * How far to step sideways (m, positive to the right) to get by somebody `lat` m to the side of the line being walked
 * (positive: they are to the right). 0 if they are clear already; null if there is no room either way.
 * Head-on, both do this, so each gives half, and to the right first (the side the lanes keep to). Coming up behind
 * somebody slower, it is the shorter way round that there is room for.
 */
export function sidestep(lat: number, headOn: boolean, roomLeft: number, roomRight: number): number | null {
  const { clear } = PEDS.round;
  if (Math.abs(lat) >= clear) return 0;
  if (headOn) {
    const right = (clear + lat) / 2;
    if (right <= roomRight) return right;
    const left = (clear - lat) / 2;
    return left <= roomLeft ? -left : null;
  }
  const left = clear - lat;
  const right = clear + lat;
  const first = left < right || (left === right && roomLeft > roomRight) ? -left : right;
  const second = first < 0 ? right : -left;
  if (first < 0 ? -first <= roomLeft : first <= roomRight) return first;
  return (second < 0 ? -second <= roomLeft : second <= roomRight) ? second : null;
}

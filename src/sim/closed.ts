import type { EdgeSide } from '../map/edge';
import { STAGE } from '../map/stage';

/** What City Works has to say about the map being shut at this side of it, at `x` along it. Printed, not spoken. */
export function closedAt(side: EdgeSide, x: number): readonly string[] {
  const C = STAGE.closed;
  return x > STAGE.split && side === 'north' ? C.northEast : x > STAGE.split && side === 'south' ? C.southEast : C[side];
}

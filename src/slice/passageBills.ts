import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { PICTURES } from './prints';

/**
 * GFX-MAP, step 534: the bars' posters (step 486) on a passage's wall `L` m long under a ceiling `H` m high (`lining.ts`): a run of one size
 * between two piers, on the brick over the glazed tiles; some hang a little askew, some have come down.
 */
export function passageBills(L: number, H: number, house: number): { x: number; y: number; w: number; h: number; lean: number; print: number }[] {
  const P = GFX.lining;
  const B = P.bills;
  const from = P.dado + 0.14;
  const n = Math.max(1, Math.round(L / P.pier));
  const at = (i: number): number => Math.min(L - 0.2, Math.max(0.2, (i * L) / n));
  const out: ReturnType<typeof passageBills> = [];
  for (let i = 0; i < n; i++) {
    const roll = (salt: number): number => hash01(house + i * 17 + Math.round(L * 10) * 101, 534 + salt);
    if (roll(0) > B.share) continue;
    const [w, h] = B.sheets[Math.floor(roll(1) * B.sheets.length)]!;
    if (from + h + 0.05 > H - 0.62) continue;
    const [x0, x1] = [at(i) + 0.26, at(i + 1) - 0.26];
    const fit = Math.floor((x1 - x0) / (w + 0.03));
    if (fit < 1) continue;
    const m = Math.min(fit, 2 + Math.floor(roll(2) * 4));
    const start = x0 + roll(3) * (x1 - x0 - m * (w + 0.03));
    let print = Math.floor(roll(4) * PICTURES.gig.length);
    for (let j = 0; j < m; j++) {
      if (m > 1 && roll(10 + j) < B.gone) continue;
      out.push({ x: start + (j + 0.5) * (w + 0.03), y: from + h / 2 + roll(20 + j) * 0.03, w, h, lean: (roll(30 + j) - 0.5) * 0.02, print });
      if (roll(40 + j) > B.again) print = (print + 1 + Math.floor(roll(50 + j) * (PICTURES.gig.length - 1))) % PICTURES.gig.length;
    }
  }
  return out;
}

import { LONDON } from '../config';
import { hash01 } from './geom2d';

/** The two lines painted at a street's kerbs: 0 none, 1 yellow, 2 red. Asked by the bake that paints them and by whatever stands beside them (step 475). */
export function kerbLines(cls: string, name: string): 0 | 1 | 2 {
  if (LONDON.redClasses.includes(cls)) return 2;
  if (!LONDON.yellowClasses.includes(cls)) return 0;
  let h = 7;
  for (let i = 0; i < name.length; i++) h = (Math.imul(h, 31) + name.charCodeAt(i)) | 0;
  return hash01(h, 3) < LONDON.yellowChance ? 1 : 0;
}

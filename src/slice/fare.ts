import { lookOf } from './dining';
import type { Kit } from './kit';
import { print } from './prints';

/**
 * GFX-MAP, step 450: what a restaurant asks, and for what, on a sheet in a brass case by its door with a lamp over it.
 * (Painted by `paintPrints.ts` on the sheet of `prints.ts`, in this order.)
 */
export const FARE: readonly { of: string; head: string; ink: string; lines: readonly (readonly [string, string])[] }[] = [
  { of: 'LA SCALETTA', head: 'Dinner', ink: '#8a1f1c', lines: [['Bread, if asked', '3.50'], ['Soup, standing', '6.00'], ['Pasta, long', '14.00'], ['Pasta, short', '13.00'], ['Another look', '4.00']] },
  { of: 'THE GILDED FORK', head: 'Luncheon', ink: '#6a5118', lines: [['Soup, announced', '9.00'], ['Fish, presented', '22.00'], ['Pudding, by audience', '11.00'], ['Fork, on loan', '0.00']] },
  { of: 'SMALL PLATES', head: 'Small Plates', ink: '#26303a', lines: [['An olive', '4.00'], ['Two olives', '7.50'], ['A bean', '5.00'], ['Some of a carrot', '8.00'], ['The plate', '12.00']] },
  { of: 'OLIVE & EMBER', head: 'From the Fire', ink: '#7a3414', lines: [['Bread, burnt', '5.00'], ['Leek, burnt', '9.00'], ['Lamb, burnt', '21.00'], ['Olives, unharmed', '4.50']] },
  { of: 'THE LATE TABLE', head: 'Supper', ink: '#2a2348', lines: [['What is left', '9.00'], ['What is not', '14.00'], ['Toast, very late', '6.00'], ['Breakfast, early', '8.00']] },
  { of: 'SAFFRON STAIRS', head: 'Upstairs', ink: '#8a5a10', lines: [['Rice, golden', '8.00'], ['Lentils, patient', '10.00'], ['Aubergine, smoked', '12.00'], ['The stairs', '0.00']] },
  { of: 'ANGRY STEAKHOUSE', head: 'Steak', ink: '#7a1414', lines: [['Steak', '28.00'], ['Steak, calmer', '26.00'], ['Chips, tense', '6.00'], ['Salad, sorry', '7.00']] },
];
let byLook: Map<number, number> | undefined;
export function fareOf(look: number): number | undefined {
  byLook ??= new Map(FARE.map((f, i) => [lookOf(`sg:${f.of}`), i]));
  return byLook.get(look);
}

const BRASS = 0xc9a24a;
/** The case, its middle at `x`, hung before the glass. */
export function fareCase(k: Kit, x: number, look: number): void {
  const i = fareOf(look);
  if (i === undefined) return;
  const [W, H, Y] = [0.29, 0.4, 1.24];
  k.box('paint', x, Y - 0.03, 0.045, W + 0.07, H + 0.07, 0.07, 0x1a1714, 0.008);
  print(k, 'fare', i, x, Y + H / 2 + 0.005, 0.083, W, H);
  k.fine(() => {
    for (const s of [-1, 1]) {
      k.box('brass', x + s * (W / 2 + 0.012), Y - 0.02, 0.085, 0.024, H + 0.05, 0.02, BRASS, 0.004);
      k.box('brass', x, s < 0 ? Y - 0.02 : Y + H + 0.006, 0.085, W + 0.02, 0.024, 0.02, BRASS, 0.004);
    }
  });
  // The lamp: a brass trough on two arms, lit beneath.
  k.box('brass', x, Y + H + 0.1, 0.13, W * 0.8, 0.03, 0.05, BRASS, 0.01);
  k.box('lamp', x, Y + H + 0.09, 0.13, W * 0.7, 0.012, 0.03, 0xffe2b0);
  for (const s of [-1, 1]) k.rod('brass', [x + s * 0.08, Y + H + 0.04, 0.07], [x + s * 0.08, Y + H + 0.11, 0.125], 0.006, BRASS, 5);
}

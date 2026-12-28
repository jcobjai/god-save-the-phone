import { describe, expect, it } from 'vitest';
import { shadeSize } from '../src/gfx/shadeSize';

// GFX-MAP, step 198: contact shading is soft, and is worked out at a third of the picture each way.
describe('the size contact shading is worked out at', () => {
  it('is a third each way', () => expect(shadeSize(2990, 2654)).toEqual([997, 885]));
  it('never nothing', () => expect(shadeSize(1, 2)).toEqual([1, 1]));
});

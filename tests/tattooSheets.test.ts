import { describe, expect, it } from 'vitest';
import { FLASH_KINDS, flashPlan } from '../src/slice/paintPrints';
import { PICTURES } from '../src/slice/prints';

// GFX-MAP, step 498: every sheet on a tattooist's wall was six out of the same twelve, three of them six times in one row.
describe('what a tattooist can do', () => {
  const plans = PICTURES.flash.map((_, i) => flashPlan(i));
  it('is drawn four ways, no two alike side by side', () => {
    expect(new Set(plans.map((p) => p.way)).size).toBe(4);
    for (let i = 1; i < plans.length; i++) expect(plans[i]!.way, String(i)).not.toBe(plans[i - 1]!.way);
  });
  it('is never the same thing twice on a sheet, and all of it is on the wall somewhere', () => {
    for (const p of plans) expect(new Set(p.of).size).toBe(p.of.length);
    expect(new Set(plans.flatMap((p) => p.of)).size).toBe(FLASH_KINDS);
    expect(FLASH_KINDS).toBeGreaterThanOrEqual(24);
  });
});

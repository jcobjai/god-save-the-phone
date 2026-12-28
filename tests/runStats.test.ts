import { describe, expect, it } from 'vitest';
import { newRunStats, recordRun } from '../src/sim/runStats';
import { caughtHow, runSummary } from '../src/ui/words';

describe('the run summary (FB-1211-11)', () => {
  it('keeps the best snatch, the longest run, the top stars and how it ended', () => {
    const s = newRunStats();
    recordRun(s, { type: 'snatch', x: 0, z: 0, gain: 100, combo: 1, witnesses: 0, tier: 'standard' });
    recordRun(s, { type: 'snatch', x: 0, z: 0, gain: 260, combo: 2, witnesses: 0, tier: 'flagship' });
    recordRun(s, { type: 'snatch', x: 0, z: 0, gain: 5, combo: 3, witnesses: 0, tier: 'battered' });
    recordRun(s, { type: 'banked', phones: 3, cash: 365, bonus: 0, where: 'A BIN' });
    recordRun(s, { type: 'wanted_changed', stars: 2, previous: 1 });
    recordRun(s, { type: 'busted', lostPhones: 1, lostValue: 100, how: 'patrol', fine: 0, by: 'moped' });
    expect(runSummary(s)).toEqual([
      '3 phones taken, £365 banked',
      'Best moment: an Orchid Pro worth £260, and 3 in a row',
      'Most wanted: 2 stars',
      'A Patrol moped made the arrest, one phone lost (£100)',
    ]);
  });
  it('says what put the rider in hospital, and never exclaims', () => {
    expect(caughtHow({ type: 'busted', lostPhones: 0, lostValue: 0, how: 'hospital', fine: 20, by: 'traffic' })).toBe('Traffic put the rider down');
    const s = newRunStats();
    for (const line of runSummary(s)) expect(line).not.toMatch(/!/);
    expect(runSummary(s)).toEqual(['No phones taken, £0 banked']);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Broadcast, CHANNEL, COMMENTARY, INTEREST, STANDING, type Scene, daypart, ordinal, speakerClass } from '../src/ui/broadcast';
import { onAir, sentence, titled } from '../src/ui/words';
import { HUD } from '../src/config';

const scene = (o: Partial<Scene> = {}): Scene => ({ street: 'Oxford Street', hours: 13, stars: 0, taken: 0, bag: 0, ...o });
const snatch = { type: 'snatch', x: 0, z: 0, gain: 40, combo: 1, witnesses: 2, tier: 'flagship' } as const;

describe('Civic One', () => {
  it('counts the phones and names the hour', () => {
    const b = new Broadcast();
    b.open(scene());
    for (let i = 0; i < 8; i++) b.step(1, scene());
    b.event(snatch, scene());
    expect(b.phones).toBe(1);
    expect(b.line?.head).toContain('first phone of the afternoon');
    expect(b.headlines()[0]).toBe('Phone taken on Oxford Street');
    expect([1, 2, 12, 13, 21, 22, 111].map(ordinal)).toEqual(['first', 'second', 'twelfth', '13th', '21st', '22nd', '111th']);
    expect([2, 9, 13, 20, 23].map(daypart)).toEqual(['night', 'morning', 'afternoon', 'evening', 'night']);
  });
  it('puts the buyer paying well on the ticker, without shouting', () => {
    const b = new Broadcast();
    b.event({ type: 'buyer_changed', venue: 3 }, scene({ buyer: 'SUGAR HOUSE' }));
    expect(b.headlines()[0]).toBe('Handsets fetch more at Sugar House today; the other counters have been told');
    expect(b.headlines()[0]).not.toContain('!');
    expect(b.breaking).toBe(true);
  });
  it('finishes the sentence, unless something rather more important happens', () => {
    const b = new Broadcast();
    b.event(snatch, scene());
    const first = b.line;
    b.event(snatch, scene());
    expect(b.line).toBe(first);
    b.event({ type: 'wanted_changed', stars: 3, previous: 2 }, scene());
    expect(b.line?.head).toContain(INTEREST[3].toLowerCase());
    expect(b.breaking).toBe(true);
  });
  it('fills in every blank, at every number of stars', () => {
    for (const [m, list] of Object.entries(COMMENTARY))
      for (let i = 0; i < list.length; i++) {
        const b = new Broadcast();
        for (let k = 0; k <= i; k++) {
          b.clear();
          b.step(9, scene());
          b.remark(m as keyof typeof COMMENTARY, scene({ stars: i + 1 }), { n: 2, cash: 40, name: 'x' });
        }
        expect(`${b.line?.head} ${b.line?.sub}`, m).not.toMatch(/[{}]|undefined|null/);
        // It has to fit the strap.
        expect(b.line!.head.length, m).toBeLessThan(72);
        expect(b.line!.sub.length, m).toBeLessThan(100);
      }
  });
  it('is nobody real, and takes nobody for granted', () => {
    const all = JSON.stringify([COMMENTARY, STANDING, CHANNEL]) + readFileSync('index.html', 'utf8') + readFileSync('src/ui/screens.ts', 'utf8');
    expect(all).not.toMatch(/\bBBC\b|\bITV\b|\bSky\b|Channel 4|Reith|iPlayer|Dimbleby|Attenborough/i);
    expect(JSON.stringify([COMMENTARY, STANDING])).not.toMatch(/\b(he|she|him|her|his|hers)\b/i);
    expect(all).not.toMatch(/Bungee/);
  });
  it('every speaker has a colour', () => {
    expect(['CITY PATROL', 'PATROL HELPLINE', 'VICTIM', 'STREET', 'CITY WORKS', 'TIP', 'WASH THIS'].map(speakerClass)).toEqual(['patrol', 'patrol', 'street', 'street', 'works', 'advice', 'online']);
  });
  it('does not shout', () => {
    expect(titled('FREE ROAM')).toBe('Free Roam');
    expect(titled('ADAM AND EVE COURT')).toBe('Adam and Eve Court');
    expect(sentence('NOT WITH THAT LOT OUTSIDE')).toBe('Not with that lot outside');
    expect(sentence('Already calm, £40')).toBe('Already calm, £40');
    expect(onAir(13.09)).toBe('13.05');
  });
  it('has something to say about being hurt, and never shouts', () => {
    for (const m of ['hurt', 'hospital', 'knockdown'] as const) expect(COMMENTARY[m].length, m).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(COMMENTARY)).not.toContain('!');
    expect(COMMENTARY.hospital[0].join(' ')).toContain('The rider has been taken to hospital. The phones have been taken into care.');
  });
  it('tells a hospital bust as one, and a small hurt as a remark', () => {
    const b = new Broadcast();
    b.open(scene());
    b.step(9, scene());
    b.event({ type: 'hurt', cause: 'wall', amount: 8, value: 92 }, scene());
    expect(b.line?.head).toBeTruthy();
    b.event({ type: 'busted', lostPhones: 2, lostValue: 90, how: 'hospital', fine: 30 }, scene());
    expect(`${b.line?.head} ${b.line?.sub}`).toContain('taken to hospital');
    expect(b.headlines()[0]).toContain('hospital');
  });
});

describe('no repeats (FB-1211-13)', () => {
  it('never says the same line twice within the repeat gap, and goes quiet rather than repeat', () => {
    const b = new Broadcast();
    const heads: string[] = [];
    const n = COMMENTARY.crash.length;
    for (let i = 0; i < n + 2; i++) {
      b.remark('crash', scene());
      if (b.line) heads.push(b.line.head);
      // Let the line run out and the rest pass: about a quarter of a minute each time.
      for (let t = 0; t < 15; t++) b.step(1, scene({ stars: 1 }));
    }
    expect(heads.length).toBe(n);
    expect(new Set(heads).size).toBe(n);
    for (let t = 0; t < HUD.repeatGap; t++) b.step(1, scene({ stars: 1 }));
    b.remark('crash', scene());
    expect(b.line).not.toBeNull();
  });
});

describe('the ride by name (FB-1211-20)', () => {
  it('calls the ride what the rider is on', () => {
    const b = new Broadcast();
    const said: string[] = [];
    for (let i = 0; i < COMMENTARY.crash.length; i++) {
      b.remark('crash', scene({ ride: 'motorbike' }));
      if (b.line) said.push(`${b.line.head} ${b.line.sub}`);
      for (let t = 0; t < 15; t++) b.step(1, scene({ stars: 1 }));
    }
    expect(said.join(' ')).not.toMatch(/bicycle/);
    expect(said.join(' ')).toMatch(/motorbike/);
  });
});

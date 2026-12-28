import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { radarPoint } from '../src/ui/Minimap';
import { conditionLook, onScreen } from '../src/ui/programme';
import { bustedDetail } from '../src/ui/words';

describe('radar', () => {
  const at = (dx: number, dz: number, heading: number, clamp = false) => radarPoint(dx, dz, heading, 100, 0.95, clamp);
  it('is north-up when riding north', () => {
    expect(at(0, -50, 0)).toMatchObject({ inside: true, y: -0.5 });
    expect(at(50, 0, 0).x).toBeCloseTo(0.5);
  });
  it('turns with the player: whatever is ahead is at the top', () => {
    for (const h of [0.4, Math.PI / 2, 2.5, -2]) {
      const p = at(Math.sin(h) * 60, -Math.cos(h) * 60, h);
      expect(p.x).toBeCloseTo(0);
      expect(p.y).toBeCloseTo(-0.6);
      // To the rider's right is right on the radar.
      expect(at(Math.cos(h) * 40, Math.sin(h) * 40, h).x).toBeCloseTo(0.4);
    }
  });
  it('keeps clamped blips on the rim and drops the rest', () => {
    const p = at(400, -300, 0, true);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(0.95);
    expect(p.x / -p.y).toBeCloseTo(400 / 300);
    expect(at(400, 0, 0).inside).toBe(false);
  });
});

describe('display font', () => {
  it('is whatever the machine has: nothing is loaded from a font CDN, and there is a plain face to fall back on', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).not.toMatch(/fonts\.(googleapis|gstatic)/);
    expect(html).toMatch(/--display: 'Gill Sans'.*Arial, sans-serif/);
  });
});

describe('condition on screen', () => {
  const ride = { time: 60, brief: false, phones: 0, taken: 0, stars: 0, combo: 0, charge: 1, boosting: false, canBuy: false, hungry: false, moneyAge: 99 };
  it('is there for the whole ride, once the opening is over, and so is what is held (FB-1225-4)', () => {
    expect(onScreen(ride).rider).toBe(true);
    expect(onScreen({ ...ride, time: 0 }).rider).toBe(false);
  });
  it('has a word and a bar, and the edges dim under 25', () => {
    expect(conditionLook(60)).toEqual({ word: 'Bruised', pct: 60, low: false, critical: false });
    expect(conditionLook(100).word).toBe('Fine');
    expect(conditionLook(25).critical).toBe(false);
    expect(conditionLook(24)).toEqual({ word: 'Critical', pct: 24, low: true, critical: true });
    expect(conditionLook(-3).pct).toBe(0);
  });
  it('has a panel of its own, outside the figures, and a dim that stills under reduced motion', () => {
    const html = readFileSync('index.html', 'utf8');
    const figures = html.slice(html.indexOf('<div id="hud" '), html.indexOf('<div id="hud-hit">'));
    expect(figures).not.toMatch(/condition|item-/);
    expect(html).toMatch(/<div id="health" class="hud play-only"/);
    expect(html).toMatch(/<div id="items" class="hud play-only"/);
    expect(html).toMatch(/#hud\.critical/);
    const calm = html.slice(html.indexOf('(prefers-reduced-motion: reduce) {'), html.indexOf('animation: none', html.indexOf('(prefers-reduced-motion: reduce) {')));
    for (const q of ['.held.found', '.held.up', '#health.pop', '#health.critical svg', '#hud.critical::after']) expect(calm).toContain(q);
  });
  it('says nothing about Free Roam: only the way to a stash, once there is something to stash', () => {
    const hud = readFileSync('src/ui/Hud.ts', 'utf8');
    expect(hud).toMatch(/quiet = def\.id === 'free'/);
    expect(readFileSync('index.html', 'utf8')).toMatch(/#mission-title:empty,\s*#mission-objective:empty,/);
  });
  it('shares no class with the menus, which would dress their rows too', () => {
    const html = readFileSync('index.html', 'utf8');
    const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
    const menus = readFileSync('src/ui/Menus.ts', 'utf8');
    const used = new Set([...menus.matchAll(/node\('\w+', '([^']+)'/g)].flatMap((m) => m[1]!.split(' ')));
    expect(used).toContain('slot');
    // The one style everything on screen shares on purpose.
    used.delete('ink');
    for (const c of used) expect(css, c).not.toMatch(new RegExp(`(^|[},])\\s*\\.${c}(?![\\w-])`, 'm'));
  });
  it('says hospital, not busted, when the rider is taken there', () => {
    const hospital = bustedDetail({ type: 'busted', lostPhones: 2, lostValue: 90, how: 'hospital', fine: 40 }, 360);
    expect(hospital).toContain('The rider has been taken to hospital. The phones have been taken into care.');
    expect(hospital).toContain('£40');
    expect(hospital).not.toMatch(/Busted|!/);
    expect(bustedDetail({ type: 'busted', lostPhones: 2, lostValue: 90, how: 'hospital', fine: 0 }, 0)).not.toMatch(/£0 /);
    expect(bustedDetail({ type: 'busted', lostPhones: 1, lostValue: 0, how: 'patrol', fine: 0 }, 50)).toBe('Busted. One phone returned to the public. The £50 in the bank is safe.');
  });
});

import { existsSync, readdirSync, statSync } from 'node:fs';
import { Wake } from '../src/audio/wake';
import { describe, expect, it } from 'vitest';
import { AUDIO } from '../src/config';
import { AUDIO_FILES, goesRound } from '../src/audio/files';
import { bumpKind, streetSolids } from '../src/sim/streetSolids';
import { NAV } from './harness';
import { trackFor } from '../src/audio/AudioSystem';

describe('recorded sound', () => {
  it('has both formats of everything it lists, and nothing it does not', () => {
    for (const name of Object.keys(AUDIO_FILES)) for (const ext of ['webm', 'mp3']) expect(existsSync(`public/assets/audio/${name}.${ext}`), `${name}.${ext}`).toBe(true);
    for (const f of readdirSync('public/assets/audio').filter((n) => n !== 'audio-manifest.json')) expect(Object.keys(AUDIO_FILES)).toContain(f.replace(/\.(webm|mp3)$/, ''));
  });
  it('stays a small download (one format is fetched)', () => {
    const total = Object.keys(AUDIO_FILES).reduce((n, f) => n + statSync(`public/assets/audio/${f}.webm`).size, 0);
    expect(total).toBeLessThan(9e6);
  });
  it('picks the track by star level', () => {
    expect(trackFor(true, 5)).toBe('m_title');
    expect(trackFor(false, 0)).toBe('m_cruise');
    expect(trackFor(false, AUDIO.chaseStars)).toBe('m_chase');
    expect(trackFor(false, AUDIO.franticStars - 1)).toBe('m_chase');
    expect(trackFor(false, 5)).toBe('m_frantic');
  });
});

describe('what was hit', () => {
  it('a post when one is in reach, otherwise the wall', () => {
    const solids = [{ x: 10, z: 10, radius: 0.2, kind: 'lamp' }];
    expect(bumpKind(solids, 10.5, 10)).toBe('pole');
    expect(bumpKind(solids, 13, 10)).toBe('wall');
  });
  it('lamp posts, trees and kiosks are solid, but never in a doorway', () => {
    const list = streetSolids(NAV);
    for (const k of ['lamp', 'tree', 'phone_box', 'signal']) expect(list.some((s) => s.kind === k), k).toBe(true);
    for (const v of NAV.venues) for (const s of list) expect(Math.hypot(s.x - v.x, s.z - v.z)).toBeGreaterThanOrEqual(1.6);
  });
});

describe('what goes round', () => {
  it('is only music, street noise and engines: every tune, crash and line is heard once', () => {
    const round = Object.keys(AUDIO_FILES).filter((n) => goesRound(AUDIO_FILES[n]!.kind));
    expect(round.sort()).toEqual(['bicycle', 'heli', 'm_chase', 'm_cruise', 'm_frantic', 'm_title', 'moped', 'motorbike', 'park', 'scooter', 'scrape', 'siren', 'street_day', 'street_night']);
    expect(Object.keys(AUDIO_FILES).filter((n) => n.startsWith('stg_') && goesRound(AUDIO_FILES[n]!.kind))).toEqual([]);
  });
});

describe('before the first key', () => {
  it('asks the browser once, however many frames the opening screen is up, and starts nothing until it may', () => {
    let asked = 0;
    const host = { ctx: { state: 'suspended' }, state: 'suspended', _autoResume: () => void asked++ };
    const wake = new Wake(host);
    for (let i = 0; i < 300; i++) expect(wake.awake()).toBe(false);
    expect(asked).toBe(1);
    // Let out, but Howler has not heard yet: a request now would still be queued.
    host.ctx.state = 'running';
    expect(wake.awake()).toBe(false);
    host.state = 'running';
    expect(wake.awake()).toBe(true);
    // Put to sleep again after a long silence: asked again, once.
    host.ctx.state = host.state = 'suspended';
    wake.awake();
    wake.awake();
    expect(asked).toBe(2);
  });

  it('does not wait where there is nothing to wait for', () => {
    expect(new Wake({ ctx: null, state: 'suspended', _autoResume: () => undefined }).awake()).toBe(true);
  });
});

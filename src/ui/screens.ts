import { LOOK } from '../config';
import type { Device } from '../core/device';
import { resolutionName } from '../render/resolution';
import { TIME_MODES } from '../sim/clock';
import { onAir, runSummary, sentence, titled } from './words';
import { type RunStats, newRunStats } from '../sim/runStats';
import { MISSIONS, PROGRAMMES, type MissionDef, type MissionId, type MissionRun } from '../sim/missions';
import type { MenuScreen } from './Menus';
import { type Settings, loadBest } from './settings';
import { STAGE } from '../map/stage';
import { partCard } from './tutorialWords';
import { howToPages } from './howto';
import type { ItemKind } from '../sim/items';
import type { MatchResult } from '../sim/versus';

/** What the menus can ask the game to do. */
export interface MenuActions {
  /** The game's live settings object. */
  settings: Settings;
  startMission: (id: MissionId) => void;
  /** VERSUS: against this many. */
  startMatch: (rivals: number) => void;
  resume: () => void;
  restart: () => void;
  toTitle: () => void;
  show: (screen: MenuScreen) => void;
  /** Called after any setting changes so it is applied and saved. */
  settingsChanged: () => void;
  /** Wipe cash, vehicles and upgrades. */
  startOver: () => void;
  /** Nothing has been learnt yet: the running order opens on the tutorial, not on Free Roam. */
  newcomer: () => boolean;
  /** Leave out this part of the tutorial. */
  movePart: () => void;
  /** What it is being played with: a pad's buttons are shown, or the screen's, not the keys. */
  device: () => Device;
  /** Pictures of the street items, by kind. */
  itemPictures: () => Partial<Record<ItemKind, string>>;
}

const OSM_URL = 'https://www.openstreetmap.org/copyright';
const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';
// FB-1211-21: the keys a first ride needs; the rest are in How to play.
const CONTROLS = 'WASD ride · E snatch · F use (hold) · Shift boost · Space stunts · Esc pause   |   Pad: RT/LT · stick · RB snatch · LB use · X boost · B stunts   |   The rest: How to play';
const BY_HAND = 'The bike goes by itself. Slide a finger to steer, and pull it back to brake. The rest: How to play';
const controls = (a: MenuActions): string => (a.device() === 'touch' ? BY_HAND : CONTROLS);

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;


export function titleScreen(a: MenuActions): MenuScreen {
  const best = loadBest();
  return {
    kind: 'title',
    title: 'GOD SAVE\nTHE PHONE',
    ident: 'LIVE',
    strap: `The State Taking of the Telephones, from ${STAGE.short}`,
    subtitle: 'A cartoon occasion, covered in full. Entirely fictional.',
    start: MISSIONS.findIndex((m) => m.id === (a.newcomer() ? 'tutorial' : 'free')),
    items: [
      ...MISSIONS.map((m) => {
        const b = best[m.id];
        const record = b ? `   Best score ${b.score}${b.time !== undefined ? `, fastest ${clock(b.time)}` : ''}` : '';
        return { slot: onAir(m.hour), label: titled(m.title), hint: `${m.brief}${record}`, action: () => (m.id === 'versus' ? a.show(versusScreen(a)) : a.startMission(m.id)) };
      }),
      { label: 'How to play', action: () => a.show(helpScreen(a, () => a.show(titleScreen(a)))) },
      { label: 'Settings', action: () => a.show(settingsScreen(a, () => a.show(titleScreen(a)))) },
      { label: 'Credits and licences', action: () => a.show(creditsScreen(() => a.show(titleScreen(a)))) },
    ],
    // The OpenStreetMap credit is in the corner throughout, and in full under Credits (FB-1211-21).
    footer: controls(a),
  };
}

/** VERSUS: how many against. */
export function versusScreen(a: MenuActions): MenuScreen {
  const back = (): void => a.show(titleScreen(a));
  return {
    ident: 'VERSUS',
    title: 'How many rivals?',
    subtitle: 'Three minutes and a bit, in a few streets. Most phones wins. Knock the others off. The Patrol comes later, for everybody.',
    items: [
      ...['One rival', 'Two rivals', 'Three rivals'].map((label, i) => ({ label, action: () => a.startMatch(i + 1) })).reverse(),
      { label: 'Back', action: back },
    ],
    onBack: back,
  };
}

const phones = (n: number): string => (n === 1 ? '1 phone' : `${n} phones`);

/** VERSUS: how it came out. */
export function matchScreen(a: MenuActions, r: MatchResult): MenuScreen {
  const you = r.order.find((p) => p.you)!;
  const first = r.order[0]!;
  const money = you.out ? 'You were caught before the end, so there is no money this time.' : `Your bag: £${r.cash}${r.won ? `. Winner’s bonus: £${r.bonus}` : ''}. It is in the bank.`;
  return {
    kind: r.won ? 'result-win' : 'result-fail',
    ident: 'RESULT',
    strap: 'Versus',
    title: r.won ? 'You win' : `${first.name} wins`,
    subtitle: you.out === 'hospital' ? money.replace('were caught', 'went to hospital') : money,
    body: r.order.map((p, i) => ({ text: `${i + 1}. ${p.name}, ${phones(p.phones)}${p.out === 'patrol' ? ', caught' : p.out ? ', in hospital' : ''}` })),
    items: [
      { label: 'Play again', action: a.restart },
      { label: 'Change rivals', action: () => a.show(versusScreen(a)) },
      { label: 'Back to title', action: a.toTitle },
    ],
    onBack: a.toTitle,
  };
}

export function pauseScreen(a: MenuActions, mission: MissionDef, run: MissionRun): MenuScreen {
  return {
    kind: 'interlude',
    ident: 'INTERLUDE',
    strap: 'Paused',
    title: 'We will return shortly',
    subtitle: `${titled(mission.title)}: ${run.tutorial ? (partCard(run.tutorial, 'keys', 0)?.head ?? '') : run.objective}`,
    items: [
      { label: 'Resume transmission', action: a.resume },
      ...(run.tutorial ? [{ label: 'Move on to the next part', action: a.movePart }] : []),
      { label: 'Start again', action: a.restart },
      { label: 'How to play', action: () => a.show(helpScreen(a, () => a.show(pauseScreen(a, mission, run)))) },
      { label: 'Settings', action: () => a.show(settingsScreen(a, () => a.show(pauseScreen(a, mission, run)))) },
      { label: 'Credits and licences', action: () => a.show(creditsScreen(() => a.show(pauseScreen(a, mission, run)))) },
      { label: 'Back to title', action: a.toTitle },
    ],
    footer: controls(a),
    onBack: a.resume,
  };
}

/** In pictures (FB-1226-2): `howto.ts` has the pages. */
export function helpScreen(a: MenuActions, back: () => void): MenuScreen {
  return {
    kind: 'help',
    ident: 'VIEWER ADVICE',
    title: 'How to play',
    pages: howToPages(a.device(), a.itemPictures()),
    items: [{ label: 'Back', action: back }],
    onBack: back,
  };
}

export function settingsScreen(a: MenuActions, back: () => void): MenuScreen {
  const s = a.settings;
  const hand = a.device() === 'touch';
  const percent = (v: number): string => `${Math.round(v * 100)}%`;
  const volume = (key: 'master' | 'music' | 'sfx' | 'voice' | 'ambience') => ({
    get: () => s[key],
    set: (v: number) => {
      s[key] = v;
      a.settingsChanged();
    },
    min: 0,
    max: 1,
    step: 0.1,
    format: percent,
  });
  return {
    ident: 'RECEPTION',
    title: 'Adjusting your set',
    subtitle: hand ? 'Tap the left half of a row for less, the right half for more.' : 'Left / right to change.',
    items: [
      { label: 'Volume', slider: volume('master') },
      { label: 'Music', slider: volume('music') },
      { label: 'Effects', slider: volume('sfx') },
      { label: 'Voices', slider: volume('voice') },
      { label: 'Street', slider: volume('ambience') },
      { label: 'Mute', toggle: { get: () => s.muted, set: (v) => ((s.muted = v), a.settingsChanged()) } },
      ...(hand ? [{ label: 'Buttons on the right', hint: 'Take, Stunt and Boost on the right, items on the left.', toggle: { get: () => s.actsRight, set: (v: boolean) => ((s.actsRight = v), a.settingsChanged()) } }] : [{
        label: 'Look sensitivity',
        slider: { get: () => s.mouseSensitivity, set: (v: number) => ((s.mouseSensitivity = v), a.settingsChanged()), min: 0.2, max: 3, step: 0.2, format: (v: number) => `${v.toFixed(1)}x` },
      }]),
      {
        label: 'Time of day',
        slider: {
          get: () => TIME_MODES.indexOf(s.timeMode),
          set: (v) => ((s.timeMode = TIME_MODES[Math.round(v)] ?? 'cycle'), a.settingsChanged()),
          min: 0,
          max: TIME_MODES.length - 1,
          step: 1,
          format: (v) => (TIME_MODES[Math.round(v)] ?? 'cycle').toUpperCase(),
        },
      },
      ...(hand ? [] : [
        {
          label: 'Resolution',
          slider: { get: () => s.resolution, set: (v: number) => ((s.resolution = Math.round(v)), a.settingsChanged()), min: 0, max: LOOK.heights.length - 1, step: 1, format: (v: number) => resolutionName(Math.round(v)) },
        },
        { label: 'Motion blur', toggle: { get: () => s.motionBlur, set: (v: boolean) => ((s.motionBlur = v), a.settingsChanged()) } },
        { label: 'Film grain', toggle: { get: () => s.grain, set: (v: boolean) => ((s.grain = v), a.settingsChanged()) } },
      ]),
      { label: 'Start over', hint: 'Back to a bicycle and an empty wallet.', action: () => a.show(startOverScreen(a, () => a.show(settingsScreen(a, back)))) },
      { label: 'Back', action: back },
    ],
    onBack: back,
  };
}

function startOverScreen(a: MenuActions, back: () => void): MenuScreen {
  return {
    title: 'Start over?',
    subtitle: 'Banked cash, rides, upgrades and vapes all go. This cannot be undone.',
    items: [
      { label: 'No, keep it all', action: back },
      { label: 'Yes, wipe it', action: () => (a.startOver(), back()) },
    ],
    onBack: back,
  };
}

export function creditsScreen(back: () => void): MenuScreen {
  return {
    ident: 'END OF PROGRAMMES',
    title: 'Credits and licences',
    body: [
      { text: 'MAP DATA' },
      { text: 'Map data from OpenStreetMap, © OpenStreetMap contributors.', href: OSM_URL },
      { text: 'The street layout, building footprints and heights in this game are derived from OpenStreetMap data, which is made available under the Open Database License (ODbL) 1.0. The extracted and baked map data in this project remain under the ODbL.' },
      { text: 'Open Database License 1.0 — opendatacommons.org/licenses/odbl/1-0/', href: ODBL_URL },
      { text: 'www.openstreetmap.org/copyright', href: OSM_URL },
      { text: 'EVERYTHING ELSE' },
      { text: 'Pedestrians and how they move: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft). From Sketchfab, under CC BY 4.0, all changed for the game: the cars and box truck by Daniel Zhabotinsky (Ace \'11, Kiri \'10, Sigil \'07, Urban \'10, LCT 3000 \'07), the Patrol motorbike by solid3DDD (Sport touring motorcycle), the hand sprayer by Pixman (Garden Pump Sprayer). All other models and HUD art are generated by the game’s own code; music and many sounds were generated for it with Higgsfield (ElevenLabs Music, Seed Audio, Mirelo), and short tunes are played by the MuseScore General soundfont (MIT); wall and ground textures start from CC0 photographs by Poly Haven (polyhaven.com); the letters on the shop signs are outlines made from 35 typefaces under the SIL Open Font License (openfontlicense.org), listed with their makers in the full list below. Every business and character is invented. "City Patrol" is an invented force; any resemblance to a real police service is unintended. This is a cartoon, not a how-to.' },
      { text: 'Every credit and licence in full', href: `${import.meta.env.BASE_URL}licences.txt` },
      { text: 'Creative Commons Attribution 4.0 — creativecommons.org/licenses/by/4.0/', href: 'https://creativecommons.org/licenses/by/4.0/' },
      { text: '"Civic One" is an invented broadcaster. It has no connection with any real channel, and no licence.' },
      { text: 'Built with Three.js, Rapier, Howler.js, Vite and TypeScript.' },
    ],
    items: [{ label: 'Back', action: back }],
    onBack: back,
  };
}

export function resultScreen(a: MenuActions, mission: MissionDef, run: MissionRun, score: number, newBest: boolean, stats: RunStats = newRunStats()): MenuScreen {
  const won = run.status === 'won';
  // FB-1211-11: the mission after this one, round to the first.
  // (After the tutorial, that is Free Roam; nothing leads back to it.)
  const at = PROGRAMMES.findIndex((m) => m.id === mission.id);
  const next = PROGRAMMES[(at + 1) % PROGRAMMES.length]!;
  return {
    kind: won ? 'result-win' : 'result-fail',
    ident: 'RESULT',
    strap: titled(mission.title),
    title: won && run.tutorial ? 'Tutorial complete' : won ? 'Mission complete' : 'Mission failed',
    subtitle: won ? `Concluded in ${clock(run.time)}. That is all from ${STAGE.short}.` : `${sentence(run.failReason)}. We return you to the choir.`,
    body: [{ text: `Score ${score}${newBest ? ', which is a record' : ''}` }, ...runSummary(stats).map((text) => ({ text }))],
    items: [
      ...(won ? [{ label: `Next: ${titled(next.title)}`, action: () => a.startMission(next.id) }] : []),
      { label: won ? 'Play again' : 'Try again', action: a.restart },
      ...(won ? [] : [{ label: `Next: ${titled(next.title)}`, action: () => a.startMission(next.id) }]),
      { label: 'Back to title', action: a.toTitle },
    ],
    onBack: a.toTitle,
  };
}

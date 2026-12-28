import { Input } from '../core/Input';
import { TOUCH } from '../core/device';
import type { MissionId } from '../sim/missions';
import { newProfile } from '../sim/profile';
import { ITEM_WORDS } from './itemWords';
import { MenuKeys } from './menuKeys';
import { Menus } from './Menus';
import { type MenuActions, titleScreen } from './screens';
import { loadProfile, loadSettings, saveProfile, saveSettings } from './settings';

/** What the player asked for before there was a game to do it. */
export interface Chosen {
  id: MissionId;
  /** VERSUS: against this many. */
  rivals?: number;
}

/**
 * LOAD: the title and its menus, there as soon as the page is, while the game is fetched and built behind them. (So nothing here
 * may fetch Three or the game: `tests/titleFirst.test.ts`.) The game takes over what is here, and the screen that is open stays open.
 */
export class Foyer {
  readonly input = new Input();
  readonly menus = new Menus();
  readonly settings = loadSettings();
  readonly profile = loadProfile();
  readonly actions: MenuActions;
  /** Everything was wiped from Settings meanwhile. */
  wiped = false;
  private chosen: Chosen | null = null;
  private open = true;
  private readonly keys = new MenuKeys();

  /** `waiting`: something was chosen, and is not there yet. */
  constructor(private readonly waiting: () => void) {
    const { menus, settings, input } = this;
    const nothing = (): void => undefined;
    this.actions = {
      settings,
      startMission: (id) => this.choose({ id }),
      startMatch: (rivals) => this.choose({ id: 'versus', rivals }),
      resume: nothing,
      restart: nothing,
      movePart: nothing,
      toTitle: () => menus.show(titleScreen(this.actions)),
      show: (screen) => menus.show(screen),
      settingsChanged: () => {
        document.body.classList.toggle('acts-right', settings.actsRight);
        saveSettings(settings);
      },
      startOver: () => {
        Object.assign(this.profile, newProfile());
        saveProfile(this.profile);
        this.wiped = true;
      },
      newcomer: () => this.profile.lessons.length === 0,
      device: () => (input.activeGamepad !== null ? 'pad' : TOUCH ? 'touch' : 'keys'),
      itemPictures: () => ITEM_PICTURES,
    };
    // (The upright layout, and which side the buttons are on: before the pads themselves, `touch.ts`.)
    document.body.classList.toggle('touch', TOUCH);
    document.body.classList.toggle('acts-right', settings.actsRight);
    menus.show(titleScreen(this.actions));
    requestAnimationFrame(this.frame);
  }

  private choose(what: Chosen): void {
    if (this.chosen) return;
    this.chosen = what;
    this.menus.hide();
    this.waiting();
  }

  private readonly frame = (): void => {
    if (!this.open) return;
    this.keys.read(this.input, this.menus);
    this.input.endFrame();
    requestAnimationFrame(this.frame);
  };

  /** The game is here. What was chosen, if anything was. */
  close(): Chosen | null {
    this.open = false;
    return this.chosen;
  }
}

/** Taken beforehand (`npm run item-pictures`). */
const ITEM_PICTURES = Object.fromEntries(Object.keys(ITEM_WORDS).map((k) => [k, `${import.meta.env.BASE_URL}assets/items/${k}.png`]));

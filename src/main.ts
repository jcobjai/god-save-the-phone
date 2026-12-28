import type { Game as Played } from './core/Game';
import { TOUCH } from './core/device';
import { LOADING } from './config';
import { NotDownloaded } from './core/download';
import { shown } from './core/shown';
import { STAGE } from './map/stage';
import { Foyer } from './ui/Foyer';

function mustGet<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

/**
 * MOBILE: a phone's browser takes the picture away from a page as it likes: when the page is loaded again before the old one
 * has let go of the card (`Renderer` lets go on leaving), or while another app is in front. Start again.
 */
function keepPicture(game: Played): void {
  const { renderer } = game;
  let leaving = false;
  let lost = false;
  window.addEventListener('pagehide', () => {
    leaving = true;
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  const check = (): void => {
    if (!leaving && !document.hidden && lost) location.reload();
  };
  renderer.domElement.addEventListener('webglcontextlost', () => {
    // (Given back or not: what was on the card is not kept here to be put back, `spent.ts`.)
    lost = true;
    setTimeout(check, 2000);
  });
  document.addEventListener('visibilitychange', () => setTimeout(check, 2000));
}

async function boot(): Promise<void> {
  const wait = document.querySelector('#loading small');
  if (wait) wait.textContent = `${STAGE.short} will be with you presently. Here is some silence.`;
  const loading = mustGet('loading');
  // LOAD: the title first, over a picture of the street; the street itself is built behind it.
  const foyer = new Foyer(() => (loading.hidden = false));
  performance.mark('title');
  // FB-1211-21: a bar, so a long load looks like progress and not like a hang.
  const bars = [mustGet('loading-bar-fill'), mustGet('soon')];
  const { Game } = await import('./core/Game');
  const game = await Game.create(foyer, mustGet<HTMLCanvasElement>('game'), mustGet('debug'), (done) => {
    for (const bar of bars) bar.style.transform = `scaleX(${done})`;
  });
  game.start();
  if (TOUCH) keepPicture(game);
  // Dev-only handle for poking at the game from the browser console.
  if (import.meta.env.DEV) {
    (window as unknown as { __game: Played }).__game = game;
    // GFX-CIRCUS: `__gfx.measure(__game)` times frames where the game stands.
    const { measure } = await import('./gfx/probe');
    const { gfxState, gfxWeight } = await import('./gfx/weight');
    (window as unknown as { __gfx: object }).__gfx = { measure, state: gfxState, weight: gfxWeight };
  }
  // Once the street has been drawn, the picture of it goes.
  await shown(LOADING.wait);
  if (loading.hidden) mustGet('still').classList.add('gone');
  else mustGet('still').hidden = true;
  loading.hidden = true;
  mustGet('soon').hidden = true;
  performance.mark('street');
}

boot().catch((err: unknown) => {
  console.error(err);
  const el = document.getElementById('boot-error');
  const loading = document.getElementById('loading');
  if (loading) loading.hidden = true;
  if (el) {
    el.hidden = false;
    // MOBILE: Safari, loaded again while it was still loading, gives that tab no picture any more (iOS 26.4, simulator). Another tab is fine.
    const canvas = (document.getElementById('game') as HTMLCanvasElement | null)?.getContext('webgl2');
    const why = err instanceof Error ? err.message : String(err);
    el.textContent = TOUCH && (!canvas || canvas.isContextLost()) ? 'The game could not start in this tab.\n\nClose the tab, then open the game again.'
      : err instanceof NotDownloaded ? `The game did not finish downloading.\n\nCheck the connection, then load the page again.\n\n(${why})`
      : `God Save the Phone failed to start.\n\n${why}`;
  }
});

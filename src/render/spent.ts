import * as THREE from 'three';
import { giveBack } from '../core/giveBack';

type Told = ((t: THREE.Texture) => void) | null;
type Heard = THREE.Texture & { heard?: Told };

/** Made while the game loads and not sent up yet; null once nobody is keeping count. */
let made: Set<THREE.Texture> | null = null;

/**
 * MOBILE (D-055): a picture painted on a canvas is let go of here as soon as the graphics card has it: a phone counts the
 * page's copy and the card's together, and there were 100 MB of them. For every such picture made from now on, wherever it is
 * made. Not for a computer, which paints none of them again but may have to put them back; a phone that loses its picture
 * starts again (`main.ts`). None of the game's canvases is painted on twice.
 */
export function letGoOfCanvases(least = 64 * 64): void {
  made = new Set();
  Object.defineProperty(THREE.Texture.prototype, 'onUpdate', {
    configurable: true,
    set(this: Heard, told: Told) {
      // (Every texture is told once as it is made: that is how it is known here.)
      if (this.heard === undefined) made?.add(this);
      this.heard = told;
    },
    get(this: Heard) {
      return () => {
        this.heard?.(this);
        const c = this.image as unknown;
        if (!(this as THREE.CanvasTexture).isCanvasTexture || !(c instanceof HTMLCanvasElement) || c.width * c.height < least) return;
        c.width = c.height = 0;
      };
    },
  });
}

/**
 * MOBILE: the canvases painted so far go up to the card and are let go of, `most` bytes and then `rest`. Left for the first
 * time they were drawn they all went at once, and on a phone each was then there up to four times (measured on one, 26 December 2026).
 */
export async function sendCanvases(renderer: THREE.WebGLRenderer, most: number, rest: () => Promise<unknown>): Promise<void> {
  const list = [...(made ?? [])];
  made?.clear();
  let sum = 0;
  for (const t of list) {
    const c = t.image as unknown;
    if (!(t as THREE.CanvasTexture).isCanvasTexture || !(c instanceof HTMLCanvasElement) || !c.width) continue;
    halve(t);
    sum += c.width * c.height * 4;
    renderer.initTexture(t);
    if (sum < most) continue;
    sum = 0;
    await rest();
  }
}

/** The most points a picture may have on a phone (D-057): of how a face is lit and how rough it is, and of anything. */
const MOST = { rough: 1024 * 512, any: 1024 * 1536 };

/** MOBILE: half as wide and half as high where that is hardly seen: 32 MB of the card's. The stone's own colours stay as they are. */
export function halve(t: THREE.Texture): void {
  const c = t.image as HTMLCanvasElement;
  if (c.width * c.height <= (t.colorSpace === THREE.SRGBColorSpace ? MOST.any : MOST.rough)) return;
  const small = document.createElement('canvas');
  [small.width, small.height] = [c.width >> 1, c.height >> 1];
  const g = small.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, small.width, small.height);
  t.image = small;
  c.width = c.height = 0;
}

/** Loading is over: what is painted from now on goes up when it is drawn. */
export function stopCounting(): void {
  made = null;
}

/** The same for one made of numbers that nobody reads or writes again. */
export function letGoOfNumbers(t: THREE.Texture | null): void {
  if (!t) return;
  t.onUpdate = () => {
    const image = t.image as { data: Uint8Array | null };
    giveBack(image.data);
    image.data = null;
  };
}

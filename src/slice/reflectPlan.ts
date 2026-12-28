/**
 * GFX-MAP: what glass and wet stone reflect is the street drawn six ways from where the camera is, re-shot every 40 m. All
 * six in one frame held that frame for 12 to 50 ms; so one way a frame, and the result is put to use on the seventh.
 */
export class ReflectPlan {
  /** The next face of a re-shot under way, 6 when only the finish is left, -1 when none is. */
  private face = -1;

  get busy(): boolean {
    return this.face >= 0;
  }

  /** `due`: a new reflection is wanted from here. `have`: there is one in use meanwhile (if not, all at once). */
  step(due: boolean, have: boolean): { faces: number[]; finish: boolean } {
    if (due && !have) {
      this.face = -1;
      return { faces: [0, 1, 2, 3, 4, 5], finish: true };
    }
    if (due) this.face = 0;
    if (this.face < 0) return { faces: [], finish: false };
    if (this.face === 6) {
      this.face = -1;
      return { faces: [], finish: true };
    }
    return { faces: [this.face++], finish: false };
  }
}

/** What moves, is only laid over the picture, or (the town: the baked blocks stand in for it) is finer than a reflection shows. */
const LEFT_OUT = new Set(['town', 'people', 'figures', 'pedestrians', 'bike', 'fleet', 'fleetFine', 'police', 'creators', 'heli', 'pickups', 'throw', 'marker', 'moving_coronas', 'beams', 'spray', 'shadows', 'puffs', 'skids', 'flung', 'litter', 'grass']);

interface Drawn {
  readonly name: string;
  visible: boolean;
}
/**
 * GFX-MAP, step 197: `draw` with only what stands still. A reflection is kept for 40 m: whoever walked by as it was taken stood in
 * the windows until the next. `have`: the shadows have been drawn this side of the last frame, and are not drawn over again for it.
 */
export function onlyStill(scene: { readonly children: readonly Drawn[] }, shadows: { autoUpdate: boolean }, have: boolean, draw: () => void): void {
  const hidden = scene.children.filter((o) => o.visible && LEFT_OUT.has(o.name));
  const was = shadows.autoUpdate;
  for (const o of hidden) o.visible = false;
  if (have) shadows.autoUpdate = false;
  try {
    draw();
  } finally {
    for (const o of hidden) o.visible = true;
    shadows.autoUpdate = was;
  }
}

/** Step 491: `ask` with nothing in the scene but what a reflection shows, and no light of the sky: for its shaders, which are looked for in everything there is, shown or not. */
export function stillAlone<T extends Drawn, E>(scene: { children: T[]; environment: E | null }, ask: () => void): void {
  const { children, environment } = scene;
  scene.children = children.filter((o) => !LEFT_OUT.has(o.name));
  scene.environment = null;
  try {
    ask();
  } finally {
    scene.children = children;
    scene.environment = environment;
  }
}

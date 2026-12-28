import * as THREE from 'three';

/** Where the far props stand down for the fine ones: the circle they are dropped in whole, and the distances they come in over. */
export interface NearHide {
  /** x, z and radius. */
  readonly at: { value: THREE.Vector3 };
  readonly fade: { value: THREE.Vector2 };
  set: (x: number, z: number, r: number, from?: number, to?: number) => void;
  /** Step 156: all of them, near ones too, while this is on: the wet ground's mirror leaves the fine ones out. */
  whole: (on: boolean) => void;
}

export function nearHide(): NearHide {
  const at = { value: new THREE.Vector3() };
  const fade = { value: new THREE.Vector2() };
  const [kept, keptFade] = [new THREE.Vector3(), new THREE.Vector2()];
  let all = false;
  const put = (): void => {
    at.value.copy(kept);
    fade.value.copy(keptFade);
    if (!all) return;
    at.value.z = 0;
    fade.value.set(0, 0);
  };
  return {
    at,
    fade,
    set: (x, z, r, from = 0, to = 0) => {
      kept.set(x, z, r);
      keptFade.set(from, to);
      put();
    },
    whole: (on) => {
      all = on;
      put();
    },
  };
}

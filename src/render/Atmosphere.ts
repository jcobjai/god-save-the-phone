import * as THREE from 'three';
import { DAYNIGHT, GFX, LOOK } from '../config';
import { hourMix } from '../gfx/hour';
import { keyframeAt } from '../sim/clock';
import type { Dressing } from './Dressing';
import type { Landmarks } from './Landmarks';
import { lampUniforms, poolTint } from './lampMap';
import { coronaUniforms } from './Effects';
import { lookUniforms, renderSettings } from './look';
import type { Renderer } from './Renderer';
import { type Sky, sunLeft } from './Sky';

type Key = (typeof DAYNIGHT.keys)[number];
const KEY_DIR = new THREE.Vector3(...GFX.nightKey).normalize();
const HOUR_DIR = new THREE.Vector3(...GFX.hour.sunDir).normalize();
type ColorField = 'fog' | 'zenith' | 'cloud' | 'ambient' | 'sun';

const HOURS = DAYNIGHT.keys.map((k) => k.hour);

/** Turns the time of day into fog, sky, light and glow. View only. */
export class Atmosphere {
  /** 0 by day, 1 at full night: headlights and lamps. */
  night = 0;
  /** GFX-CIRCUS: how much of the after-rain hour is in this frame's light, its exposure, and the colour of its air. */
  hour = { mix: 0, exposure: 1, air: new THREE.Color() };
  private readonly colors = new Map<ColorField, THREE.Color>((['fog', 'zenith', 'cloud', 'ambient', 'sun'] as const).map((f) => [f, new THREE.Color()]));
  private readonly tmp = new THREE.Color();
  private readonly sunDir = new THREE.Vector3();

  constructor(
    private readonly view: Renderer,
    private readonly sky: Sky,
    private readonly landmarks: Landmarks,
    private readonly dressing: Dressing,
  ) {}

  /** `weight`: GFX-CIRCUS, 0 away from Oxford Circus and 1 in it (`gfxWeight`). */
  update(hours: number, weight = 0): void {
    const { a, b, t } = keyframeAt(HOURS, hours);
    const A: Key = DAYNIGHT.keys[a]!;
    const B: Key = DAYNIGHT.keys[b]!;
    const num = (f: 'fogFar' | 'ambientIntensity' | 'sunIntensity' | 'glow' | 'lamps' | 'lit' | 'wet'): number => A[f] + (B[f] - A[f]) * t;
    for (const [field, color] of this.colors) color.set(A[field]).lerp(this.tmp.set(B[field]), t);
    const c = (f: ColorField): THREE.Color => this.colors.get(f)!;
    // GFX-CIRCUS: at the Circus by day, the hour after rain is laid over the time of day's own key.
    const H = GFX.hour;
    const m = hourMix(weight, num('lamps'));
    for (const [field, color] of this.colors) color.lerp(this.tmp.set(H[field]), m);
    const mixed = (f: 'fogFar' | 'ambientIntensity' | 'sunIntensity' | 'wet'): number => num(f) + (H[f] - num(f)) * m;
    this.hour.mix = m;
    this.hour.exposure = GFX.grade.exposure + (H.exposure - GFX.grade.exposure) * m;
    this.hour.air.copy(c('fog'));

    this.sky.setColors(c('fog'), c('zenith'), c('cloud'));
    // Step 224: as `Gfx` turns the sun, so the clouds are lit from where the street is.
    this.sky.setSun(this.sunDir.copy(KEY_DIR).lerp(HOUR_DIR, m).normalize(), c('sun'), m);
    const left = sunLeft(this.sky.sunOut(), m);
    this.view.setAtmosphere({ fog: c('fog'), fogFar: mixed('fogFar'), ambient: c('ambient'), ambientIntensity: mixed('ambientIntensity'), sun: c('sun'), sunIntensity: mixed('sunIntensity') * left });
    this.landmarks.setHaze(c('fog'), num('lamps'));
    lookUniforms.uGlow.value = num('glow');
    lookUniforms.uLit.value = num('lit');
    lookUniforms.uWet.value = mixed('wet');
    lookUniforms.uSkyTint.value.copy(c('fog')).lerp(c('zenith'), 0.25);
    this.night = num('lamps');
    this.dressing.setLamps(this.night);
    const sky = c('ambient');
    lampUniforms.uPoolTint.value.set(...poolTint(sky.r, sky.g, sky.b));
    this.sky.setNight(this.night);
    coronaUniforms.uLamps.value = this.night;
    coronaUniforms.uPixels.value = this.view.pixelsPerMetre;
    coronaUniforms.uFogFar.value = renderSettings.fogFar;
    coronaUniforms.uFogNear.value = renderSettings.fogFar * LOOK.fogNearFraction;
  }
}

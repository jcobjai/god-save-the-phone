import * as THREE from 'three';
import { ITEM_SHOTS, SHOP_SHOTS, type VehicleId } from '../config';
import { applyLook } from './look';
import { RIDES } from './rides';

/** A ride in parts, as the street has it (`slice/rides.ts`). */
interface Parts {
  frame: THREE.Group;
  fork: THREE.Group;
  wheels: [THREE.Group, THREE.Group];
  crank?: THREE.Group;
  crankAt?: readonly [number, number, number];
}

/**
 * FB-1211-9: a picture of each ride for the shop window, drawn once with the game's own renderer into a small target and kept
 * as an image: the ride that is bought, in the models of the street (`fine`, with the `sky` they reflect), or the ones built in
 * code where there are no others. View only.
 */
const cache = new Map<string, string>();

export function rideShot(renderer: THREE.WebGLRenderer, id: VehicleId, fine: ((id: VehicleId) => Parts) | null = null, sky: THREE.Texture | null = null): string {
  const key = `${id}${fine ? '*' : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const S = SHOP_SHOTS;
  const ride = RIDES[id];
  const scene = lit(fine ? S.fine : S);
  scene.environment = fine ? sky : null;
  const model = new THREE.Group();
  const own: { dispose: () => void }[] = [];
  if (fine) {
    const p = fine(id);
    // The shapes are the street's own and stay; only what holds them here is new.
    const put = (from: THREE.Group, x: number, y: number, z: number): void => {
      const at = from.clone();
      at.position.set(x, y, z);
      at.rotation.set(0, 0, 0);
      model.add(at);
    };
    put(p.frame, 0, 0, 0);
    put(p.fork, 0, 0, ride.forkZ);
    put(p.wheels[0], 0, ride.wheelRadius, ride.forkZ + ride.axleZ);
    put(p.wheels[1], 0, ride.wheelRadius, ride.rearZ);
    if (p.crank && p.crankAt) put(p.crank, ...p.crankAt);
  } else {
    const material = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true });
    own.push(material);
    const part = (g: THREE.BufferGeometry, x: number, y: number, z: number): void => {
      const m = new THREE.Mesh(g, material);
      m.position.set(x, y, z);
      model.add(m);
      own.push(g);
    };
    part(ride.frame(), 0, 0, 0);
    part(ride.fork(), 0, 0, ride.forkZ);
    part(ride.wheel(), 0, ride.wheelRadius, ride.forkZ + ride.axleZ);
    part(ride.wheel(), 0, ride.wheelRadius, ride.rearZ);
  }
  model.rotation.y = S.turn;
  scene.add(model);

  const url = snapshot(renderer, scene, new THREE.Box3().setFromObject(model), S);
  for (const o of own) o.dispose();
  cache.set(key, url);
  return url;
}

/** One of the street items for its place on screen (FB-1225-4), out of the model that lies in the road. */
export function itemShot(renderer: THREE.WebGLRenderer, model: THREE.Object3D, from: number, off = 1): string {
  const S = ITEM_SHOTS;
  const scene = lit(S);
  model.rotation.y = S.turn;
  scene.add(model);
  const box = new THREE.Box3().setFromObject(model);
  // (A notice on a post is its notice: `from` is how far up the picture starts.)
  box.min.y = Math.max(box.min.y, from);
  return snapshot(renderer, scene, box, { ...S, fill: S.fill * off });
}

function lit(light: { ambient: number; sun: number }): THREE.Scene {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, light.ambient));
  const sun = new THREE.DirectionalLight(0xffffff, light.sun);
  sun.position.set(-2, 4, 3);
  scene.add(sun);
  return scene;
}

/** What is in `box`, filling the picture, on nothing. */
function snapshot(renderer: THREE.WebGLRenderer, scene: THREE.Scene, box: THREE.Box3, S: { width: number; height: number; fov: number; fill: number; rise: number }): string {
  // Centre it and stand the camera off so it fills the picture.
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  const camera = new THREE.PerspectiveCamera(S.fov, S.width / S.height, 0.05, 50);
  const dist = (size * S.fill) / Math.tan((S.fov * Math.PI) / 360);
  camera.position.set(centre.x, centre.y + dist * S.rise, centre.z + dist);
  camera.lookAt(centre);

  const target = new THREE.WebGLRenderTarget(S.width, S.height, { samples: 4 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const before = renderer.getRenderTarget();
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  const pixels = new Uint8Array(S.width * S.height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, S.width, S.height, pixels);
  renderer.setRenderTarget(before);
  renderer.setClearColor(clear, alpha);

  // Rows come out bottom first.
  const canvas = document.createElement('canvas');
  canvas.width = S.width;
  canvas.height = S.height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(S.width, S.height);
  for (let y = 0; y < S.height; y++) img.data.set(pixels.subarray((S.height - 1 - y) * S.width * 4, (S.height - y) * S.width * 4), y * S.width * 4);
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');

  target.dispose();
  return url;
}

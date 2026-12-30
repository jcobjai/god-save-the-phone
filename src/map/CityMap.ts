import { download, unpacked } from '../core/download';
import { giveBackRoom } from '../core/giveBack';
import { withAvenue } from './avenue';
import { withChalk } from './chalkBoards';
import { withKerbside } from './kerbside';
import { BIKE, CHASE_CAM, EDGE, SOLIDS, STAIRS } from '../config';
import { overhead } from './overhead';
import { withPeopleStreets } from './peopleStreet';
import { withGardenLights } from './gardenLights';
import { withPassageLights } from './passageLights';
import { withWallLights } from './wallLights';
import { withSoffitLights } from './undersides';
import { withPillars } from './pillars';
import { withColonnade } from './colonnade';
import { withPutAway } from './putAway';
import { withLockedBikes } from './lockedBikes';
import { withPorticoLights } from './porticoLights';
import { withScaffolds } from './scaffolds';
import { onLawns, withTreeRoom } from './treeRoom';
import { paving, upKerb } from './upKerb';
import type { EdgePanel } from './edge';
import { STAGE } from './stage';
import { withKerbThings } from './kerbThings';
import { withPedicabs } from './pedicabs';
import { withTables } from './tables';
import { stepTops, stepped } from './steps';
import { withTidyProps } from './tidy';
import { withYards } from './yards';
import { lawnTriangles } from '../render/Grass';
import { Lawns } from '../render/grassLay';
import { type StairBlock, stairBlocks } from '../sim/stairs';
import { type StreetSolid, streetSolids } from '../sim/streetSolids';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type PhysicsWorld, RAPIER } from '../physics/PhysicsWorld';
import { breathe } from '../core/breathe';
import { foretold, isForetold, openForetold, told } from '../core/foretold';
import { loadCityTiles } from '../render/cityTiles';
import { lampLit } from '../render/lampMap';
import { applyLook } from '../render/look';
import type { CollisionData, NavData } from './types';

/** URLs of the pre-baked map. Local static files only: the game never calls a map API. */
const assetUrl = (file: string): string => `${import.meta.env.BASE_URL}${STAGE.mapDir}/${file}`;

/** The build sends the city packed (`scripts/lib/release.ts`): 10 MB for 41. */
async function loadCity(): Promise<GLTF> {
  const loader = new GLTFLoader();
  if (!import.meta.env.PROD) return loader.loadAsync(assetUrl('city.glb'));
  const all = await download(assetUrl('city.bin'), unpacked);
  const city = await loader.parseAsync(all, '');
  // (The loader has made its own copy of every part.)
  giveBackRoom(all);
  return city;
}

const fetchJson = <T>(file: string): Promise<T> => download(assetUrl(file), (r) => r.json() as Promise<T>);

/** Ground triangles whose highest vertex is below this are road surface (m). */
const ROAD_EPSILON = 0.01;

/** Read by the bike for its height, never run into. */
const GROUND = (BIKE.groundGroup << 16) | 0xffff;

/** The baked city: render meshes, static colliders and nav data. */
/** From where to where the baked railings come in (m from the lens): from the lens itself, unless there are finer ones. */
export const RAILS_FROM = { value: new THREE.Vector2(-2, -1) };

export class CityMap {
  readonly meshCount: number;
  readonly triangleCount: number;
  /** Triangles in the raised-ground (pavement + kerb) collider, for the debug overlay. */
  kerbTriangleCount = 0;

  /** Lamp posts and the like, as the bike feels them. */
  readonly solids: readonly StreetSolid[];
  /** Step 724: the walls as the bike meets them (`steps.ts`). */
  readonly met: CollisionData;
  /** The stair heads of the Deep Line: plinth, railings and the well between them. */
  readonly stairs: readonly StairBlock[];

  private constructor(
    readonly root: THREE.Group,
    readonly nav: NavData,
    readonly collision: CollisionData,
  ) {
    this.solids = streetSolids(nav);
    this.met = stepped(collision, nav);
    this.stairs = stairBlocks(nav);
    let meshes = 0;
    let tris = 0;
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        meshes++;
        tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      }
    });
    this.meshCount = meshes;
    this.triangleCount = tris;
  }

  /** Only what is ridden into and round, nothing to look at: for matches without a screen (`npm run versus`) and tests. */
  static bare(nav: NavData, collision: CollisionData): CityMap {
    return new CityMap(new THREE.Group(), withPeopleStreets(withTidyProps(withKerbside(withChalk(nav), collision))), collision);
  }

  static async load(): Promise<CityMap> {
    // LOAD (D-060): where everything along the streets goes is known from the release on; the map's own list is then not even asked for.
    const [gltf, nav, collision] = await Promise.all([
      loadCity(),
      openForetold().then(() => (isForetold('nav') ? null : fetchJson<NavData>('nav.json'))),
      fetchJson<CollisionData>('collision.json'),
      loadCityTiles(),
    ]);

    // The bake's glTF material is a placeholder; the game uses one cheap Lambert: tile x vertex colour (tint and AO).
    // Step 132: its walls take the light of the street lamps, as the rebuilt ones do.
    const material = lampLit(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true }), { tiled: true }), 'wall');
    // Painted markings lie a few centimetres above the road; the offset settles the depth test at a distance.
    const markings = lampLit(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { tiled: true, paint: true }), 'wall');
    const landmark = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true }), { tiled: true, landmark: true });
    // Step 492: they come in where the ironwork ends (`slice/railings.ts`), once there is any.
    const cut = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true }), { tiled: true, cutout: true, band: { in: RAILS_FROM } });
    const root = gltf.scene;
    root.name = 'city';
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        (o.material as THREE.Material).dispose();
        o.material = o.name.startsWith('mrk_') ? markings : o.name.startsWith('lmk_') ? landmark : o.name.startsWith('cut_') ? cut : material;
        // glTF custom attributes keep their leading underscore; give the shader a plain name.
        const g = o.geometry as THREE.BufferGeometry;
        g.setAttribute('aTile', g.getAttribute('_tile'));
        g.deleteAttribute('_tile');
        g.computeBoundingSphere();
        o.matrixAutoUpdate = false;
        o.updateMatrix();
      }
    });
    await breathe();
    if (!nav) return new CityMap(root, told<NavData>('nav')!, collision);
    const lawns = new Lawns(lawnTriangles(root).tris, []);
    const lawn = (x: number, z: number): boolean => lawns.under(x, z) !== null;
    await breathe();
    const paved = paving(raisedGround(root));
    await breathe();
    // (LOAD: one at a time, in this order: each goes round what those before it put there.)
    let all = nav;
    for (const put of [
      (n: NavData) => withChalk(n),
      (n: NavData) => withKerbside(n, collision),
      (n: NavData) => withTidyProps(n),
      (n: NavData) => withPeopleStreets(n),
      (n: NavData) => withYards(n, collision, lawn),
      (n: NavData) => withTables(n, collision),
      (n: NavData) => withPedicabs(n, collision),
      (n: NavData) => withKerbThings(n, collision),
      (n: NavData) => withAvenue(n, collision),
      (n: NavData) => withScaffolds(n, collision),
      (n: NavData) => upKerb(n, collision, paved),
      (n: NavData) => withTreeRoom(n, collision),
      (n: NavData) => onLawns(n, lawn),
      (n: NavData) => withGardenLights(n, lawn),
      (n: NavData) => withPorticoLights(n),
      (n: NavData) => withLockedBikes(n, collision),
      (n: NavData) => withPassageLights(n, collision.walls, root),
      (n: NavData) => withSoffitLights(n, collision.walls, root),
      (n: NavData) => withWallLights(n, collision.walls),
      (n: NavData) => withPillars(n, collision.walls, root),
      (n: NavData) => withColonnade(n),
      (n: NavData) => withPutAway(n),
    ]) {
      all = put(all);
      await breathe();
    }
    return new CityMap(root, foretold('nav', () => all), collision);
  }

  /** Static colliders: building walls (one trimesh), road slab, raised pavements + kerbs, and the world-bound walls. */
  addColliders(physics: PhysicsWorld): void {
    for (const s of this.solids) {
      // In a group of its own, so that sight lines and the camera can ignore it.
      const c = RAPIER.ColliderDesc.cylinder(SOLIDS.height / 2, s.radius).setTranslation(s.x, SOLIDS.height / 2, s.z).setCollisionGroups((SOLIDS.group << 16) | 0xffff);
      physics.world.createCollider(c);
    }
    for (const b of this.stairs) {
      // The same group: low enough to see over, and the camera is not to be pushed about by a railing.
      const c = RAPIER.ColliderDesc.cuboid(b.hx, STAIRS.height / 2, b.hz)
        .setTranslation(b.x, STAIRS.height / 2, b.z)
        .setRotation({ x: 0, y: Math.sin(-b.h / 2), z: 0, w: Math.cos(-b.h / 2) })
        .setCollisionGroups((SOLIDS.group << 16) | 0xffff);
      physics.world.createCollider(c);
    }
    const { walls: all, bounds, boundsWallHeight } = this.met;
    const walls = all.filter((w) => w.hand !== 'column');
    for (const w of all) {
      if (w.hand !== 'column') continue;
      const [n, v] = [w.ring.length / 2, w.ring];
      const [x, z] = [0, 1].map((o) => v.reduce((s, q, i) => (i % 2 === o ? s + q / n : s), 0)) as [number, number];
      const c = RAPIER.ColliderDesc.cylinder(SOLIDS.height / 2, Math.hypot(v[0]! - x, v[1]! - z)).setTranslation(x, SOLIDS.height / 2, z).setCollisionGroups((SOLIDS.group << 16) | 0xffff);
      physics.world.createCollider(c);
    }

    let quads = 0;
    for (const w of walls) quads += w.ring.length / 2;
    const vertices = new Float32Array(quads * 4 * 3);
    const indices = new Uint32Array(quads * 6);
    let v = 0;
    let i = 0;
    for (const w of walls) {
      const n = w.ring.length / 2;
      for (let k = 0; k < n; k++) {
        const ax = w.ring[k * 2]!;
        const az = w.ring[k * 2 + 1]!;
        const bx = w.ring[((k + 1) % n) * 2]!;
        const bz = w.ring[((k + 1) % n) * 2 + 1]!;
        const base = v / 3;
        vertices.set([ax, w.y0, az, bx, w.y0, bz, bx, w.y1, bz, ax, w.y1, az], v);
        v += 12;
        indices.set([base, base + 1, base + 2, base, base + 2, base + 3], i);
        i += 6;
      }
    }
    physics.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices));
    // (What is over a way: far over anybody's head, but not over the camera's.)
    const [over, under] = overhead(walls, CHASE_CAM.overhead);
    if (under.length) physics.world.createCollider(RAPIER.ColliderDesc.trimesh(over, under));

    // Ground slab with its top at y = 0 (road level).
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const hx = (bounds.maxX - bounds.minX) / 2;
    const hz = (bounds.maxZ - bounds.minZ) / 2;
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(hx + 50, 1, hz + 50).setTranslation(cx, -1, cz).setCollisionGroups(GROUND));

    // Everything raised above the road (pavements, squares, kerb faces) straight from the baked ground meshes.
    const [ground, steps] = [this.raisedGroundTriangles(), stepTops(this.nav)];
    const raised = new Float32Array(ground.length + steps.length);
    raised.set(ground);
    raised.set(steps, ground.length);
    this.kerbTriangleCount = raised.length / 9;
    if (raised.length > 0) {
      const idx = new Uint32Array(raised.length / 3);
      for (let k = 0; k < idx.length; k++) idx[k] = k;
      physics.world.createCollider(RAPIER.ColliderDesc.trimesh(raised, idx).setCollisionGroups(GROUND));
    }

    // Behind the barriers (EDGE_PLAN covers every reachable yard). In a group of its own, for the camera.
    // Invisible walls just inside the bbox so the player cannot leave.
    const t = 1; // half thickness
    const hy = boundsWallHeight / 2;
    const side = (x: number, z: number, ex: number, ez: number): void => {
      physics.world.createCollider(RAPIER.ColliderDesc.cuboid(ex, hy, ez).setTranslation(x, hy, z).setCollisionGroups((EDGE.group << 16) | 0xffff));
    };
    side(bounds.minX - t, cz, t, hz + 2 * t);
    side(bounds.maxX + t, cz, t, hz + 2 * t);
    side(cx, bounds.minZ - t, hx + 2 * t, t);
    side(cx, bounds.maxZ + t, hx + 2 * t, t);

    // Scene queries (character controller, camera rays) read the broad phase, which is built by a step.
    physics.step();
  }

  /** VERSUS: a wall behind each barrier of a match (null: none). They are there from the next step of the physics. */
  fence(physics: PhysicsWorld, panels: readonly EdgePanel[] | null): void {
    for (const c of this.fences) physics.world.removeCollider(c, false);
    this.fences.length = 0;
    const t = 0.5;
    const hy = this.met.boundsWallHeight / 2;
    // Its near face on the line, `EDGE.setBack` before the barrier.
    const back = t - EDGE.setBack;
    for (const p of panels ?? [])
      this.fences.push(physics.world.createCollider(RAPIER.ColliderDesc.cuboid(p.w / 2 + 0.15, hy, t).setTranslation(p.x - Math.sin(p.h) * back, hy, p.z + Math.cos(p.h) * back).setRotation({ x: 0, y: Math.sin(-p.h / 2), z: 0, w: Math.cos(p.h / 2) }).setCollisionGroups((EDGE.group << 16) | 0xffff)));
  }
  private readonly fences: RAPIER.Collider[] = [];

  /**
   * Each block's ground goes into its buildings' mesh (same material), to save a draw each. Call after `addColliders`, which wants
   * the ground on its own.
   */
  joinGround(): void {
    const byName = new Map(this.root.children.map((o) => [o.name, o]));
    for (const ground of [...this.root.children]) {
      if (!(ground instanceof THREE.Mesh) || !ground.name.startsWith('gnd_')) continue;
      const block = byName.get(ground.name.replace('gnd_', 'bld_'));
      if (!(block instanceof THREE.Mesh) || block.material !== ground.material || !block.matrix.equals(ground.matrix)) continue;
      const parts = [block.geometry, ground.geometry] as THREE.BufferGeometry[];
      const joined = mergeGeometries(parts);
      if (!joined) continue;
      joined.computeBoundingSphere();
      // The haze still hides a block by its buildings, as it always has.
      block.userData.reach = block.geometry.boundingSphere;
      for (const g of parts) g.dispose();
      block.geometry = joined;
      this.root.remove(ground);
    }
  }

  /** World-space triangle soup of the `gnd_*` meshes, minus the flat road surface the slab already covers. */
  private raisedGroundTriangles(): Float32Array {
    return raisedGround(this.root);
  }
}

/** Every triangle of the ground with any of it above the road. */
function raisedGround(root: THREE.Object3D): Float32Array {
  const out: number[] = [];
  const v = new THREE.Vector3();
  const tri = new Float32Array(9);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.name.startsWith('gnd_')) return;
    const pos = o.geometry.attributes.position as THREE.BufferAttribute;
    const index = o.geometry.index;
    const count = index ? index.count : pos.count;
    for (let k = 0; k + 2 < count; k += 3) {
      let top = 0;
      for (let c = 0; c < 3; c++) {
        v.fromBufferAttribute(pos, index ? index.getX(k + c) : k + c).applyMatrix4(o.matrixWorld);
        tri[c * 3] = v.x;
        tri[c * 3 + 1] = v.y;
        tri[c * 3 + 2] = v.z;
        top = Math.max(top, v.y);
      }
      if (top > ROAD_EPSILON) out.push(...tri);
    }
  });
  return new Float32Array(out);
}

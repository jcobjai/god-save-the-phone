import * as THREE from 'three';
import { MAP_DEBUG } from '../config';
import type { NavData } from '../map/types';
import { type PhysicsWorld, RAPIER } from '../physics/PhysicsWorld';

/** Debug gizmos for the baked map: Rapier collider outlines (F6) and nav polylines (F7). Built lazily. */
export class MapDebug {
  private colliders: THREE.LineSegments | null = null;
  private moving: THREE.LineSegments | null = null;
  private navLines: THREE.Group | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly physics: PhysicsWorld,
    private readonly nav: NavData,
  ) {}

  get collidersVisible(): boolean {
    return this.colliders?.visible ?? false;
  }

  get navVisible(): boolean {
    return this.navLines?.visible ?? false;
  }

  toggleColliders(): void {
    if (!this.colliders) {
      // Ask Rapier what it actually holds, rather than redrawing the bake input.
      // The static world is drawn once; moving (kinematic / dynamic) colliders are redrawn every frame.
      const { vertices } = this.physics.world.debugRender(RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(vertices.slice(), 3));
      const material = new THREE.LineBasicMaterial({ color: MAP_DEBUG.colliderColor });
      this.colliders = new THREE.LineSegments(geo, material);
      this.colliders.name = 'debug-colliders';
      this.colliders.frustumCulled = false;
      this.colliders.visible = false;
      this.scene.add(this.colliders);

      this.moving = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: MAP_DEBUG.movingColliderColor }));
      this.moving.name = 'debug-colliders-moving';
      this.moving.frustumCulled = false;
      this.colliders.add(this.moving);
    }
    this.colliders.visible = !this.colliders.visible;
  }

  /** Call once per rendered frame: refreshes the outlines of moving colliders while F6 is on. */
  update(): void {
    if (!this.moving || !this.collidersVisible) return;
    const { vertices } = this.physics.world.debugRender(RAPIER.QueryFilterFlags.EXCLUDE_FIXED);
    this.moving.geometry.setAttribute('position', new THREE.BufferAttribute(vertices.slice(), 3));
  }

  toggleNav(): void {
    if (!this.navLines) {
      this.navLines = this.buildNav();
      this.navLines.visible = false;
      this.scene.add(this.navLines);
    }
    this.navLines.visible = !this.navLines.visible;
  }

  private buildNav(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'debug-nav';
    const { nav } = this;
    const kerb = nav.kerbHeight;

    const polylines = (lines: { points: [number, number][] }[], y: number, color: number): void => {
      const pos: number[] = [];
      for (const l of lines) {
        for (let i = 0; i + 1 < l.points.length; i++) {
          const a = l.points[i]!;
          const b = l.points[i + 1]!;
          pos.push(a[0], y, a[1], b[0], y, b[1]);
        }
      }
      group.add(segments(pos, color));
    };

    polylines(nav.roads.edges, MAP_DEBUG.lift, MAP_DEBUG.roadColor);
    polylines(nav.pavements.edges.filter((e) => e.kind !== 'crossing'), kerb + MAP_DEBUG.lift, MAP_DEBUG.pavementColor);
    polylines(nav.pavements.edges.filter((e) => e.kind === 'crossing'), kerb + MAP_DEBUG.lift, MAP_DEBUG.crossingColor);

    // Spawn points: a tall pole plus a short arrow along the spawn heading.
    const spawn: number[] = [];
    for (const s of nav.spawns) {
      spawn.push(s.x, 0, s.z, s.x, MAP_DEBUG.spawnPoleHeight, s.z);
      spawn.push(s.x, 1, s.z, s.x + Math.sin(s.heading) * 8, 1, s.z - Math.cos(s.heading) * 8);
    }
    group.add(segments(spawn, MAP_DEBUG.spawnColor));

    // Playable bounds.
    const b = nav.bounds;
    const y = 2;
    group.add(
      segments(
        [b.minX, y, b.minZ, b.maxX, y, b.minZ, b.maxX, y, b.minZ, b.maxX, y, b.maxZ, b.maxX, y, b.maxZ, b.minX, y, b.maxZ, b.minX, y, b.maxZ, b.minX, y, b.minZ],
        MAP_DEBUG.boundsColor,
      ),
    );
    return group;
  }
}

function segments(positions: number[], color: number): THREE.LineSegments {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color }));
  lines.frustumCulled = false;
  return lines;
}

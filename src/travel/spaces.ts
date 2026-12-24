/** Wraps worlds and in-between places as something the ride can run. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Camera, Color, Scene } from 'three';
import { Space, freeObject } from '../core/space';
import type { WorldSpace } from '../core/space';
import type { EnvPreset } from '../core/env';
import type { Game, Medium } from '../core/types';
import type { GateStyle } from './gates';
import { RailPath, joinPaths } from './path';
import type { RailNode } from './path';
import type { RideSpace } from './ride';
import type { TrackStyle } from './track';

/** The live description a place gives of the light outside, for the carriages. */
export interface OutsideLight {
  sky: Color;
  ground: Color;
  sun: Color;
  sunDir: Vector3;
  sunIntensity: number;
  ambient: number;
  weather?: Partial<Record<'rain' | 'snow' | 'spray' | 'frost' | 'bubbles' | 'heat', number>>;
}

export interface TravelTime {
  s: number;
  length: number;
  u: number;
  speed: number;
  seconds: number;
  trainPos: Vector3;
  trainQuat: Quaternion;
}

/** What src/journeys builds: one place between two worlds. */
export interface JourneyPlace {
  scene: Scene;
  path: RailNode[];
  gate?: GateStyle;
  track?: TrackStyle | false;
  loop?: [number, number];
  light?: OutsideLight;
  /** Grade and anything else of the shared environment this place wants. */
  env?: Partial<EnvPreset>;
  medium?: Medium;
  update(dt: number, t: TravelTime, camera: Camera): void;
  dispose(): void;
}

export interface GameSpace extends RideSpace {
  core: Space;
  world?: WorldSpace;
  place?: JourneyPlace;
  medium(nose: number): Medium;
}

export const GATES: Record<Medium, GateStyle> = {
  land: { kind: 'ring', radius: 16 },
  sky: { kind: 'cloud', radius: 26, color: 0xf3f0ee },
  sea: { kind: 'water', radius: 20 },
  deep: { kind: 'water', radius: 20, color: 0x3d93b8 },
  space: { kind: 'ring', radius: 24, color: 0xa9c8ff },
  under: { kind: 'tunnel', radius: 7 },
  void: { kind: 'mirror', radius: 18 },
};

export function worldSpace(game: Game, w: WorldSpace): GameSpace {
  const { meta } = w;
  return {
    id: w.id,
    isWorld: true,
    scene: w.scene,
    path: joinPaths(w.arrival, w.departure),
    stop: w.arrival.length,
    gate: { ...GATES[meta.arrivalMedium] },
    // Worlds draw their own track.
    trackStyle: false,
    core: w,
    world: w,
    medium: (n) => (n < w.arrival.length ? meta.arrivalMedium : meta.departureMedium),
    tick: (dt, focus) => w.update(dt, focus),
    draw: (cam, shadows) => game.renderSpace(w, cam, { shadows }),
    settle: (at) => w.stream.settle(at),
    floorAt(s) {
      // Lowest ground a few metres either side, just past the doorway.
      const f = this.path.pose(s + 1);
      const down = new Vector3(0, -1, 0).transformDirection(f);
      let low: number | undefined;
      for (const x of [-11, -6, 6, 11]) {
        const hit = w.physics.raycast(new Vector3(x, 12, 0).applyMatrix4(f), down, 40);
        if (!hit) return undefined;
        const y = 12 - hit.distance;
        low = low === undefined ? y : Math.min(low, y);
      }
      return low;
    },
    free: () => game.unloadWorld(w),
  };
}

/**
 * A place brings its own scene, sky and lights. It still gets a core Space, whose
 * Env mirrors the place's light, so the train, its glass and the final grade treat
 * it like anywhere else.
 */
export function placeSpace(game: Game, id: string, place: JourneyPlace, core: Space): GameSpace {
  const path = new RailPath(place.path, 45);
  const own = core.scene; // where the core Env keeps its sky and lights; never drawn
  (core as { scene: Scene }).scene = place.scene;
  core.env.set({ clouds: 0, fog: 0.0004, saturation: 1, contrast: 1, bloom: 0.5, vignette: 0.3, ...place.env });
  const m = new Matrix4();
  const one = new Vector3();
  const t: TravelTime = {
    s: 0,
    length: path.length,
    u: 0,
    speed: 0,
    seconds: 0,
    trainPos: new Vector3(),
    trainQuat: new Quaternion(),
  };
  const mirror = () => {
    const l = place.light;
    if (!l) return;
    const d = l.sunDir;
    core.env.set({
      zenith: l.sky,
      horizon: l.sky,
      ground: l.ground,
      skyLight: l.sky,
      groundLight: l.ground,
      ambient: l.ambient,
      sunColor: l.sun,
      sunIntensity: l.sunIntensity,
      sunElevation: (Math.asin(Math.max(-1, Math.min(1, d.y))) * 180) / Math.PI,
      sunAzimuth: (Math.atan2(d.x, -d.z) * 180) / Math.PI,
      rain: l.weather?.rain ?? 0,
      snow: l.weather?.snow ?? 0,
      ...place.env,
    });
  };
  mirror();
  // Reflections change every shader's shape, so they must be there before warming.
  const reflect = () => {
    place.scene.environment = own.environment;
    place.scene.environmentIntensity = own.environmentIntensity;
  };
  core.env.updateReflections(game.renderer, true);
  reflect();
  return {
    id,
    isWorld: false,
    scene: place.scene,
    path,
    gate: place.gate,
    trackStyle: place.track,
    loop: place.loop,
    core,
    place,
    medium: () => place.medium ?? 'sky',
    tick(dt, focus) {
      mirror();
      core.update(dt, focus);
    },
    update(dt, nose, speed, camera, seconds) {
      t.s = nose;
      t.u = Math.min(1, Math.max(0, nose / path.length));
      t.speed = speed;
      t.seconds = seconds;
      path.pose(nose, m).decompose(t.trainPos, t.trainQuat, one);
      place.update(dt, t, camera);
    },
    draw(cam, shadows) {
      reflect();
      game.renderSpace(core, cam, { shadows });
    },
    free() {
      place.scene.environment = null;
      place.dispose();
      core.dispose();
      freeObject(own);
    },
  };
}

/** Wraps worlds and in-between places as something the ride can run. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Camera, Color, Light, Mesh, Object3D, PerspectiveCamera, Scene } from 'three';
import { Space, freeObject } from '../core/space';
import type { WorldSpace } from '../core/space';
import type { EnvPreset } from '../core/env';
import type { Game, Medium } from '../core/types';
import { TRAIN_LAYER } from './gates';
import type { GateStyle } from './gates';
import { RailPath, joinPaths } from './path';
import type { PathLike, RailNode } from './path';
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
  /** True while something here may cut through the carriages, such as a water surface. */
  pierces?(u: number): boolean;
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

/** Seconds the line would take at its own speeds, between two marks. */
export function lineSeconds(path: PathLike, from = 0, to = path.length): number {
  let t = 0;
  for (let s = from; s < to; s += 10) t += 10 / Math.max(4, path.speed(s));
  return t;
}
/** Long approaches are run faster, so that a world's own part of a ride stays under a minute. */
export const MAX_PACE = 1.9;
const ARRIVAL_SECONDS = 38;
const paceFor = (arrival: PathLike) =>
  Math.min(MAX_PACE, Math.max(1, lineSeconds(arrival, 0, arrival.length - 130) / ARRIVAL_SECONDS));

/** One space, whole or in parts. By layers, not visibility: the lights must count the same every time. */
function drawPart(
  game: Game,
  space: Space,
  cam: PerspectiveCamera,
  shadows: boolean,
  part?: 'world' | 'train',
) {
  if (!part) return game.renderSpace(space, cam, { shadows });
  const { root } = game.train;
  const was: { o: Object3D; mask: number }[] = [];
  const put = (o: Object3D, change: () => void) => {
    was.push({ o, mask: o.layers.mask });
    change();
  };
  const camMask = cam.layers.mask;
  root.traverse((o) => {
    if ((o as Mesh).geometry && o.layers.test(cam.layers)) put(o, () => o.layers.set(TRAIN_LAYER));
  });
  if (part === 'train') {
    space.scene.traverse((o) => {
      if ((o as Light).isLight) put(o, () => o.layers.enable(TRAIN_LAYER));
    });
    cam.layers.set(TRAIN_LAYER);
  }
  game.renderSpace(space, cam, { shadows });
  for (const { o, mask } of was) o.layers.mask = mask;
  cam.layers.mask = camMask;
}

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
    draw: (cam, shadows, part) => drawPart(game, w, cam, shadows, part),
    pierces(eye) {
      const y = w.physics.water?.(eye) ?? null;
      return y !== null && Math.abs(y - eye.y) < 25;
    },
    pace: paceFor(w.arrival),
    settle: (at) => w.stream.settle(at),
    floorAt(s) {
      // Lowest ground a few metres either side, just past the doorway.
      const f = this.path.pose(s + 1);
      const down = new Vector3(0, -1, 0).transformDirection(f);
      let low: number | undefined;
      for (const x of [-11, -6, 6, 11]) {
        const from = new Vector3(x, 12, 0).applyMatrix4(f);
        const t = Math.min(
          w.physics.raycastTerrain(from, down, 40) ?? Infinity,
          w.physics.raycast(from, down, 40)?.distance ?? Infinity,
        );
        if (t === Infinity) return undefined;
        const y = 12 - t;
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
    draw(cam, shadows, part) {
      reflect();
      drawPart(game, core, cam, shadows, part);
    },
    pierces: () => place.pierces?.(t.u) ?? (place.medium === 'sea' || place.medium === 'deep'),
    free() {
      place.scene.environment = null;
      place.dispose();
      core.dispose();
      freeObject(own);
    },
  };
}

/** Shared contracts. WORLD.md explains them; this file is the source of truth. */
import type { Matrix4, Object3D, PerspectiveCamera, Quaternion, Vector3, WebGLRenderer } from 'three';
import type { RailNode, RailPath } from '../travel/path';
import type { Interactable, WorldContext, Space, WorldSpace } from './space';
import type { Physics } from './physics';
import type { Env, Grade } from './env';
import type { Game } from './game';

export type { RailNode, RailPath, WorldContext, Space, WorldSpace };

/** What the train is moving through at a gate. 'under' covers tunnels and lava. */
export type Medium = 'land' | 'sky' | 'sea' | 'deep' | 'space' | 'under' | 'void';
export type V3 = [number, number, number];

/** worlds/<id>/meta.ts — tiny, loaded at start for every world. Import nothing heavy here. */
export interface WorldMeta {
  /** Must equal the folder name. Lower case, digits, dashes. */
  id: string;
  name: string;
  /** One evocative sentence, shown on the route map and on arrival. */
  tagline: string;
  /** Three CSS colours that stand for the world: background, main, accent. */
  colors: [string, string, string];
  arrivalMedium: Medium;
  departureMedium: Medium;
  /** One line each for the journeys: how the train comes in and goes out. */
  arrivalNote: string;
  departureNote: string;
  /** How many secrets there are to find (ctx.secret). */
  secrets: number;
  /** Optional spot on the route map, 0..1 each way. */
  map?: [number, number];
  /** Hidden from the map until the save flag 'reveal:<id>' is set. */
  hidden?: boolean;
}

export interface WorldTrack {
  /** Entry gate → stop. The last point is where the train's nose stops. */
  arrival: RailNode[];
  /** Stop → exit gate. The first point equals the last arrival point. */
  departure: RailNode[];
  /** Platform side, facing the way the train is going. */
  platform: 'left' | 'right';
}

/** A place the check (and critics) visit, in order. */
export interface TourStop {
  name: string;
  at: V3;
  /** Point to look at for the screenshot. */
  look: V3;
  /**
   * How the check gets there from the previous stop (the first starts on the platform).
   * 'walk' (default): walked in a straight line, or through `path`. 'jump': teleported,
   * for places reached with the world's own mechanic.
   */
  via?: 'walk' | 'jump';
  path?: V3[];
  /** Reached by a drop, a lift or a ride, so the check does not try to walk back from here on. */
  oneWay?: boolean;
  /** Runs before the visit, e.g. to trigger the mechanic. */
  before?(): void;
}

export interface WorldMusic {
  /** Start the generative score. Connect everything to ctx.audio. */
  start(): void;
  /** Called about 10 times a second with where the player is. */
  update?(dt: number, player: Vector3): void;
  /** A short melody of the world's own, played as the train pulls out. */
  departure(): void;
}

export interface WorldInstance {
  track: WorldTrack;
  /** At least 5 stops, in 3 or more regions; at least 3 reached by walking. */
  tour: TourStop[];
  /** Every frame while the world is alive (also while the train rides through it). */
  update(dt: number, time: number): void;
  music?: WorldMusic;
  /** The train has stopped and the doors are opening. */
  onArrive?(): void;
  /** The doors have closed and the train is leaving. */
  onDepart?(): void;
  /** Only for things ctx cannot see (timers, window listeners). Scene, audio and colliders are freed for you. */
  dispose?(): void;
}

/** worlds/<id>/index.ts must `export default` one of these. */
export interface WorldModule {
  /** Build the world. Await ctx.breathe() often so it can load during a journey. */
  create(ctx: WorldContext): Promise<WorldInstance> | WorldInstance;
}
export function defineWorld(w: WorldModule): WorldModule { return w; }
export function defineMeta(m: WorldMeta): WorldMeta { return m; }

/** Anything the train can follow: a RailPath, or travel's composite across a seam. */
export interface RailSampler { pose(s: number, out?: Matrix4): Matrix4 }

export interface TrainMotion {
  speed: number;
  accel: number;
  /** Lean and climb of the train's middle, radians. */
  pitch: number; roll: number;
  medium: Medium;
  /** Environment outside: light, rain, snow, sky colours. */
  env: Env;
  docked: boolean;
}

/** src/train/index.ts exports createTrain(game): TrainSystem. Owned by the train team. */
export interface TrainSystem {
  root: Object3D;
  /** cars[0] leads. Origin = floor centre, -Z forward. Set by placeTrain(). */
  cars: Object3D[];
  /** Colliders in straight train space: nose at z=0, car i centred at z = 10.5 + 21 i, floor y=0. */
  physics: Physics;
  /** Things to use inside, positioned in straight train space. */
  interactables?: Iterable<Interactable>;
  /** 0 shut … 1 open. */
  setDoors(side: 'left' | 'right', open: number): void;
  update(dt: number, motion: TrainMotion): void;
}

/** src/travel/index.ts exports createTravel(game): TravelSystem. Owned by the travel team. */
export interface TravelSystem {
  readonly state: 'docked' | 'departing' | 'between' | 'arriving';
  /** The space the camera is in now. */
  readonly space: Space;
  readonly destination: string | null;
  /** Put the train at a world's platform at once (new game, check script). */
  dockAt(world: WorldSpace): void;
  /** Start the game riding in towards a world. */
  arriveAt(world: WorldSpace): void;
  depart(id: string): void;
  readonly canSkip: boolean;
  skip(): void;
  /** Move the train, call train.update, and call space.update(dt, focus) on every live space. */
  update(dt: number): void;
  /** What the final picture is graded by, when it is not simply the space's own Env. */
  readonly grade?: Grade;
  /** Draw into the target already bound (use game.renderSpace). */
  render(renderer: WebGLRenderer, camera: PerspectiveCamera): void;
}

export type Quality = 'low' | 'high';
export interface Pose { position: Vector3; quaternion: Quaternion }
export type { Game };

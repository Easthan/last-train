// The contract between the journeys (src/journeys) and the travel system (src/travel).
import type { Camera, Color, Mesh, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';

/** What surrounds the train at a seam between two places. */
export type Medium = 'land' | 'sky' | 'sea' | 'deep' | 'space' | 'under' | 'void';

export type GateKind = 'ring' | 'tunnel' | 'water' | 'cloud' | 'mirror' | 'iris' | 'none';
export interface GateStyle { kind: GateKind; radius: number; color: string }

export type RailKind = 'rails' | 'none' | 'water' | 'light';
export interface RailNode { p: [number, number, number]; up?: [number, number, number]; roll?: number; speed?: number; rail?: RailKind }

/** Where the train is, in the scene's own coordinates. */
export interface TravelTime { s: number; length: number; u: number; speed: number; seconds: number; trainPos: Vector3; trainQuat: Quaternion }

/** A live description of the light outside, for carriage interiors and window weather. */
export interface OutsideLight {
  sky: Color; ground: Color; sun: Color; sunDir: Vector3; sunIntensity: number; ambient: number;
  weather: { rain: number; snow: number; spray: number; frost: number; bubbles: number; heat: number };
}

export interface SpaceCtx {
  seed: number;
  quality: 'low' | 'high';
  from?: WorldLike;
  to?: WorldLike;
  renderer?: WebGLRenderer;
  /** Await between slices of building so that a frame never stalls. */
  breathe(): Promise<void>;
  audio?: { ctx: AudioContext; out: AudioNode } | null;
  /** Draws the next world, once it is loaded, into any mesh passed in. */
  nextWorldView?(mesh: Mesh): void;
}

export interface JourneySpace {
  scene: Scene;
  path: RailNode[];
  gate?: GateStyle;
  light: OutsideLight;
  update(dt: number, t: TravelTime, camera: Camera): void;
  /** A stretch in metres that can repeat while the next world loads. */
  loop?: [number, number];
  dispose(): void;
}

export interface SpaceDef { id: string; title: string; seconds: number; create(ctx: SpaceCtx): Promise<JourneySpace> }
export interface JourneyPlan { id: string; title: string; spaces: SpaceDef[] }
export interface WorldLike { id: string; palette?: unknown; travel?: { leaves?: Medium; enters?: Medium }; [k: string]: unknown }

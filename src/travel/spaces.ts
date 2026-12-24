/** Wraps an in-between place from src/journeys as something the ride can run. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Camera, Scene } from 'three';
import type { GateStyle } from './gates';
import { RailPath } from './path';
import type { RailNode } from './path';
import type { RideSpace, SpaceSource } from './ride';
import type { TrackStyle } from './track';

export interface TravelTimeLike {
  s: number;
  length: number;
  u: number;
  speed: number;
  seconds: number;
  trainPos: Vector3;
  trainQuat: Quaternion;
}

interface PlaceLike {
  scene: Scene;
  path: RailNode[];
  gate?: GateStyle;
  track?: TrackStyle | false;
  loop?: [number, number];
  light?: unknown;
  update(dt: number, t: TravelTimeLike, camera: Camera): void;
  dispose(): void;
}

export interface PlaceSpace extends RideSpace {
  place: PlaceLike;
}

export function placeSource<C>(
  def: { id: string; create(ctx: C): Promise<PlaceLike> },
  context: (breathe: () => Promise<void>) => C,
  free: (scene: Scene) => Promise<void>,
): SpaceSource {
  return {
    id: def.id,
    isWorld: false,
    async create(breathe) {
      const place = await def.create(context(breathe));
      const path = new RailPath(place.path, 45);
      const m = new Matrix4();
      const one = new Vector3();
      const t: TravelTimeLike = {
        s: 0,
        length: path.length,
        u: 0,
        speed: 0,
        seconds: 0,
        trainPos: new Vector3(),
        trainQuat: new Quaternion(),
      };
      const space: PlaceSpace = {
        id: def.id,
        isWorld: false,
        scene: place.scene,
        path,
        gate: place.gate,
        trackStyle: place.track,
        loop: place.loop,
        place,
        update(dt, nose, speed, camera, seconds) {
          t.s = nose;
          t.u = Math.min(1, Math.max(0, nose / path.length));
          t.speed = speed;
          t.seconds = seconds;
          path.pose(nose, m).decompose(t.trainPos, t.trainQuat, one);
          place.update(dt, t, camera);
        },
        async free() {
          await free(place.scene);
          place.dispose();
        },
      };
      return space;
    },
  };
}

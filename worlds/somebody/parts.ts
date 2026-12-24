/** What the pieces of this world hand to each other. */
import type { Object3D, Vector3 } from 'three';
import type { TourStop, WorldContext } from '../../src/core/types';
import type { P3 } from './layout';

/** Things that are true about the story so far. Saved between visits. */
export interface Story {
  eyes: boolean; voice: boolean; seated: boolean;
  /** The eyes or voice have been posted and have reached Somebody. */
  deliver(part: 'eyes' | 'voice' | 'seated'): void;
  /** Called at once with the current state, and again on every change. */
  watch(fn: (s: Story) => void): void;
}
export type Node = 'station' | 'stacks' | 'attempts' | 'pit' | 'orchard' | 'body';
export interface Post {
  /** Pass a thing (any object, about 2 to 4 m, origin at its base) hand to hand to Somebody. It is added to the scene for you. */
  send(thing: Object3D, from: Node, done: () => void): void;
  /** Pass the player. */
  sendPlayer(from: Node, to: Node): void;
  riding(): boolean;
}
/** Each region file exports `build(w: World): Promise<Built>`. */
export interface World { ctx: WorldContext; story: Story; post: Post; /** 0 to 1, how near the player is to each region, refreshed 10 times a second. */ near: Record<Node, number> }
export interface Built { update?(dt: number, t: number, player: Vector3): void; tour?: TourStop[] }
export type At = P3;

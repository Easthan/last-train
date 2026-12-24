/** What the rest of the world may know about how far things have come. One object, read by everyone, written by mech.ts and index.ts. */
import { Vector3 } from 'three';
export interface Pool { /** Centre; y is the water level. */ p: Vector3; r: number; /** Moving right now? */ moving: boolean; vel: Vector3 }
export interface State {
  /** Ships set free so far, 0..4, and which. */
  freed: number; ships: Record<'tern' | 'halcyon' | 'letter' | 'drowned', boolean>;
  /** 0 asleep … 1 hanging over the Crown. */
  star: number; starAt: Vector3;
  /** 0 when the camera is above the glass, 1 when it is in the Under. */
  under: number;
  /** How far the stopped sun has gone down: 0 gold afternoon … 1 night. */
  dusk: number;
  pools: Pool[];
  /** Places inside a pillar of water where one stands in air: the deck of the ship that is coming up. */
  dry?: (p: Vector3) => boolean;
}
export const newState = (): State => ({ freed: 0, ships: { tern: false, halcyon: false, letter: false, drowned: false }, star: 0, starAt: new Vector3(-60, -76, -430), under: 0, dusk: 0, pools: [] });

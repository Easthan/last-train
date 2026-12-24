/** What the makers of separate parts hand back to index.ts. */
import type { V3, TourStop, WorldContext } from '../../src/core';
import type { Mats } from './glass';
import type { State } from './state';
export interface Kit { ctx: WorldContext; mats: Mats; state: State; /** Parts built before this one, by name. */ parts: Record<string, Part> }
export interface Part {
  /** Named places other parts need, e.g. where a lens stands (level, 3 m clear all round). */
  spots: Record<string, V3>;
  tour?: TourStop[];
  update?(dt: number, t: number): void;
}

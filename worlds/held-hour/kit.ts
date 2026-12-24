/** What every part of this world is handed. */
import type { Vector3 } from 'three';
import type { WorldContext } from '../../src/core';
import type { Bars, Hours } from './hours';
export type StayId = 'sand' | 'hand' | 'beam';
export interface HH {
  ctx: WorldContext; H: Hours; bars: Bars;
  /** The sun has been let go: the pendulum swings and the day runs by itself. */
  released: () => boolean;
  loosened: (id: StayId) => boolean;
  /** Loosen one of the three stays that hold the pendulum. */
  loosen: (id: StayId) => void;
  /** Called when all three are loose and the pendulum is let go. */
  onRelease: (fn: (instant: boolean) => void) => void;
  /** Swing of the pendulum now, radians, positive towards the east; and the middle of the bob. */
  swing: () => number; bob: (out: Vector3) => Vector3;
}
/** While building: ?part=town,folk builds only those parts, and the tour visits only them. */
export const SOLO = new URLSearchParams(location.search).get('part')?.split(',') ?? null;

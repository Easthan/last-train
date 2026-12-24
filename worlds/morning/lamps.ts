/** Where the six dead lamps stand, and where their light can be thrown. Imported by whoever stands beside them. */
import type { V3 } from '../../src/core/types';
export type LampId = 'guard' | 'knitter' | 'child' | 'cartographer' | 'diver' | 'cellist';
export interface LampSpot { id: LampId; /** Feet of whoever waits here. */ at: V3; yaw: number }
export const LAMPS: LampSpot[] = [
  { id: 'guard', at: [-10, 1.2, -17.2], yaw: -2.6 },
  { id: 'knitter', at: [-99.5, 15.2, 82], yaw: -1.9 },
  { id: 'child', at: [6, -0.6, -380.8], yaw: 0 },
  { id: 'cartographer', at: [-139.2, 64, 211.6], yaw: -0.7 },
  { id: 'diver', at: [-217, -0.6, 289.5], yaw: 2.4 },
  { id: 'cellist', at: [-3.8, 8, -25.5], yaw: 3.1 },
];
export const DRIVER: { at: V3; yaw: number } = { at: [-3, 1.2, 1.5], yaw: 2.2 };
/** The floor point each lamp turns on. Its light leaves at floor height, so you can step straight onto it. */
export const PIVOTS: V3[] = [[-8, 1.2, -14], [-94.5, 15.2, 84], [9, -0.6, -379], [-140, 64, 207], [-213, -0.6, 291], [0, 8, -28]];
/** What the lever offers, in order. */
export const TARGETS: { to: V3; name: string }[][] = [
  [{ to: [-91, 15.2, 30], name: 'the west gallery' }, { to: [-28, 52.2, 93.5], name: 'the great crane' }, { to: [91, 15.2, 30], name: 'the east gallery' }],
  [{ to: [-14, 52.2, 92.9], name: 'the great crane' }, { to: [-23, 39.5, -65], name: 'the clock' }, { to: [91, 15.2, 84], name: 'the east gallery' }],
  [{ to: [78, 9, -468], name: 'something past the edge' }, { to: [-26, 62, -88.5], name: 'the back of the clock' }],
  [{ to: [-1.2, 84.6, 168], name: 'the ridge of the roof' }, { to: [-251, 27, 322], name: 'the water tower' }],
  [{ to: [-140.6, 40, 222], name: 'the signal tower' }, { to: [-251.2, 27, 319.5], name: 'the water tower' }, { to: [-157.4, -0.4, 263], name: 'the mail siding' }],
  [{ to: [23, 39.5, -65], name: 'the clock' }, { to: [14, 52.2, 93.5], name: 'the great crane' }],
];

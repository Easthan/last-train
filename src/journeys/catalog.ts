import type { PassageDef } from './kit/space';
import type { Medium } from './types';

export interface Entry { id: string; title: string; from: Medium[]; to: Medium[]; seconds: number; load(): Promise<{ default: PassageDef }> }

/** What the planner knows about each place without loading it. Keep in step with the files in ./places. */
export const CATALOG: Entry[] = [
  { id: 'falling-star', title: 'Falling Star', from: ['space'], to: ['sky', 'land', 'sea'], seconds: 66, load: () => import('./places/falling-star') },
  { id: 'house-of-doors', title: 'The House of Doors', from: ['void', 'under', 'land', 'sky', 'sea', 'space', 'deep'], to: ['land', 'sky', 'sea', 'deep', 'space', 'under', 'void'], seconds: 62, load: () => import('./places/house-of-doors') },
  { id: 'lantern-trench', title: 'Lantern Trench', from: ['deep', 'under'], to: ['deep'], seconds: 64, load: () => import('./places/lantern-trench') },
  { id: 'long-ladder', title: 'The Long Ladder', from: ['land', 'sky', 'sea'], to: ['space'], seconds: 70, load: () => import('./places/long-ladder') },
  { id: 'mirror-fold', title: 'The Mirror Fold', from: ['land', 'sea', 'sky', 'space', 'void', 'deep', 'under'], to: ['void'], seconds: 62, load: () => import('./places/mirror-fold') },
  { id: 'paper-theatre', title: 'The Paper Theatre', from: ['land', 'void', 'sea', 'sky'], to: ['land', 'sky', 'sea'], seconds: 62, load: () => import('./places/paper-theatre') },
  { id: 'ring-crossing', title: 'The Ring Crossing', from: ['space'], to: ['space', 'void'], seconds: 68, load: () => import('./places/ring-crossing') },
  { id: 'root-road', title: 'The Root Road', from: ['under', 'deep'], to: ['land', 'sky'], seconds: 64, load: () => import('./places/root-road') },
  { id: 'the-breach', title: 'The Breach', from: ['deep'], to: ['sky', 'land', 'sea'], seconds: 68, load: () => import('./places/the-breach') },
  { id: 'the-dive', title: 'The Long Dive', from: ['sea', 'land', 'sky'], to: ['deep'], seconds: 66, load: () => import('./places/the-dive') },
  { id: 'the-geode', title: 'The Geode', from: ['under'], to: ['under', 'void', 'deep'], seconds: 58, load: () => import('./places/the-geode') },
  { id: 'the-waterspout', title: 'The Waterspout', from: ['sky', 'sea', 'land'], to: ['sky', 'deep', 'under', 'sea', 'land'], seconds: 76, load: () => import('./places/the-waterspout') },
  { id: 'thousand-trains', title: 'The Thousand Trains', from: ['land', 'under', 'void', 'sky', 'sea'], to: ['land', 'sky', 'sea'], seconds: 64, load: () => import('./places/thousand-trains') },
  { id: 'unfinished-bridge', title: 'The Unfinished Bridge', from: ['land', 'sea', 'under', 'void', 'sky'], to: ['sky', 'land', 'sea'], seconds: 62, load: () => import('./places/unfinished-bridge') },
  { id: 'volcano-throat', title: 'Down the Throat', from: ['land', 'sky', 'sea'], to: ['under'], seconds: 66, load: () => import('./places/volcano-throat') },
  { id: 'the-tilt', title: 'The Tilt', from: ['land', 'sky'], to: ['land', 'sky', 'sea'], seconds: 69, load: () => import('./places/the-tilt') },
  { id: 'year-in-a-minute', title: 'A Year in a Minute', from: ['land', 'sea', 'void', 'sky'], to: ['land', 'sea', 'sky'], seconds: 69, load: () => import('./places/year-in-a-minute') },
];

/** What every part of Vespertide is given, and what it hands back. */
import type { TourStop, WorldContext } from '../../src/core';
import type { Bells } from './bells';
import type { Mats } from './sea';
export interface Kit { ctx: WorldContext; M: Mats; bells: Bells }
export interface Part { /** every frame */ update?(dt: number, t: number): void; tour?: TourStop[]; /** the Long Breath has opened (true) or closed */ breath?(on: boolean): void }

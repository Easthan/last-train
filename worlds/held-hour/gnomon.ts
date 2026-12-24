import type { TourStop } from '../../src/core';
import type { HH } from './kit';
export interface Part { update?(dt: number, time: number): void; tour?: TourStop[] }
export async function buildGnomon(w: HH): Promise<Part> { void w; return {}; }

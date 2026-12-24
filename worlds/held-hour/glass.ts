/** The Upper Glass: the drowned canyon, the tower in it, and the Wheel Bridge over the Waist. */
import type { TourStop } from '../../src/core';
import type { HH } from './kit';
import { fallMaterial } from './glass-kit';
import { buildTower } from './glass-tower';
import { buildDunes } from './glass-dunes';
import { buildBridge } from './glass-bridge';
export interface Part { update?(dt: number, time: number): void; tour?: TourStop[] }
export async function buildGlass(w: HH): Promise<Part> {
  const fall = fallMaterial(w), tower = await buildTower(w, fall); await w.ctx.breathe(); const dunes = await buildDunes(w); await w.ctx.breathe(); const bridge = await buildBridge(w);
  return { update(dt, t) { fall.tick(dt); tower.tick(dt); dunes.tick(dt, t); bridge.tick(dt); }, tour: [...dunes.tour, ...tower.tour, ...bridge.tour] };
}
